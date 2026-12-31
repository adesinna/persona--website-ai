import { SYSTEM_PROMPT } from "@/lib/knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ── Providers and models ─────────────────────────────────
// Google AI Studio is called directly with your own key (large free quota) and tried first.
// OpenRouter's free models are the backup. Each list can be overridden with a comma-separated env var.
const GOOGLE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

// Flash-Lite answers in ~1s; the Gemma models are slower (often 20s+) when Google's free tier is busy.
const DEFAULT_GOOGLE_MODELS = ["gemini-3.5-flash-lite", "gemma-4-26b-a4b-it", "gemma-4-31b-it"];
const DEFAULT_OPENROUTER_MODELS = [
  "google/gemma-4-26b-a4b-it:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free", // OpenRouter's router: picks any available free model
];

const list = (value: string | undefined, fallback: string[]) => {
  const items = (value || "").split(",").map((m) => m.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

type Provider = "google" | "openrouter";
type Target = { provider: Provider; model: string; id: string };

const GOOGLE_KEY = process.env.GOOGLE_AI_API_KEY;
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;

const CHAIN: Target[] = [
  ...(GOOGLE_KEY ? list(process.env.GOOGLE_MODELS, DEFAULT_GOOGLE_MODELS) : []).map((model) => ({
    provider: "google" as const,
    model,
    id: `google:${model}`,
  })),
  ...(OPENROUTER_KEY ? list(process.env.OPENROUTER_MODELS, DEFAULT_OPENROUTER_MODELS) : []).map((model) => ({
    provider: "openrouter" as const,
    model,
    id: `openrouter:${model}`,
  })),
];

const MAX_MESSAGES = 12; // conversation turns sent to the model
const MAX_CHARS = 1000; // per message
const REQUEST_TIMEOUT_MS = 45_000;

// ── Cooldowns ────────────────────────────────────────────
// Soft: a model that was just rate-limited or answered with nothing is skipped for a while,
// but the retry pass may still try it. Hard: a provider whose daily quota is used up is
// skipped by everything, so failed questions don't keep spending requests.
const COOLDOWN_MS = 60_000;
const EMPTY_COOLDOWN_MS = 5 * 60_000;
const QUOTA_BLOCK_MS = 60 * 60_000;
const RETRY_DELAY_MS = 2_000; // pause before a second pass when every model failed
const coolingUntil = new Map<string, number>();
const blockedUntil = new Map<Provider, number>();
const isCooling = (t: Target) => (coolingUntil.get(t.id) ?? 0) > Date.now();
const isBlocked = (t: Target) => (blockedUntil.get(t.provider) ?? 0) > Date.now();

// ── Who is asking ────────────────────────────────────────
// Next.js sets X-Forwarded-For to the connecting address when a request arrives without one, so a
// direct visitor is identified by their own IP. Any client can send the header itself, though, and
// each proxy appends the address it saw, so only the rightmost entries were written by someone we
// trust. TRUSTED_PROXY_HOPS is how many proxies in front of the app append to it (default 1, which
// also covers no proxy and platforms like Vercel that overwrite the header).
const TRUSTED_HOPS = Math.max(1, parseInt(process.env.TRUSTED_PROXY_HOPS ?? "", 10) || 1);

function clientIp(req: Request): string {
  const chain = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return chain[Math.max(0, chain.length - TRUSTED_HOPS)] ?? "unknown";
}

// ── Rate limits ──────────────────────────────────────────
// Per visitor, plus a ceiling for everyone together. The ceiling protects the API quota even from a
// client that spoofs X-Forwarded-For on a server exposed without a proxy.
// State is in memory: it resets when the server restarts and isn't shared between replicas.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;
const MAX_TRACKED_IPS = 5000;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const GLOBAL_MAX_REQUESTS = Math.max(1, parseInt(process.env.CHAT_HOURLY_LIMIT ?? "", 10) || 300);
const hits = new Map<string, number[]>(); // oldest activity first
let globalHits: number[] = [];

/** Bounds memory by forgetting idle visitors first, then the least recently active. */
function pruneHits(now: number) {
  for (const [ip, times] of hits) if (now - times[times.length - 1] >= WINDOW_MS) hits.delete(ip);
  for (const ip of hits.keys()) {
    if (hits.size <= MAX_TRACKED_IPS) break;
    hits.delete(ip);
  }
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.delete(ip); // re-insert so the map stays ordered by last activity
  hits.set(ip, recent);
  if (hits.size > MAX_TRACKED_IPS) pruneHits(now);
  return recent.length > MAX_REQUESTS;
}

/** Counts a valid question against the shared hourly ceiling. */
function overHourlyLimit(): boolean {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < GLOBAL_WINDOW_MS);
  if (globalHits.length >= GLOBAL_MAX_REQUESTS) return true;
  globalHits.push(now);
  return false;
}

type ChatMessage = { role: "user" | "assistant"; content: string };

function parseMessages(body: unknown): ChatMessage[] | null {
  if (!body || typeof body !== "object" || !Array.isArray((body as { messages?: unknown }).messages)) return null;
  const raw = (body as { messages: unknown[] }).messages;
  const msgs: ChatMessage[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object") return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim().slice(0, MAX_CHARS);
    if (text) msgs.push({ role, content: text });
  }
  const recent = msgs.slice(-MAX_MESSAGES);
  if (!recent.length || recent[recent.length - 1].role !== "user") return null;
  return recent;
}

const jsonError = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

function buildRequest(t: Target, messages: ChatMessage[]): { url: string; headers: Record<string, string>; body: unknown } {
  if (t.provider === "google") {
    return {
      url: `${GOOGLE_URL}/${encodeURIComponent(t.model)}:streamGenerateContent?alt=sse`,
      headers: { "x-goog-api-key": GOOGLE_KEY!, "Content-Type": "application/json" },
      body: {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1500,
          thinkingConfig: { thinkingLevel: "minimal" }, // answer straight away instead of thinking for ~30s
        },
      },
    };
  }
  return {
    url: OPENROUTER_URL,
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.SITE_URL || "http://localhost:3000",
      "X-Title": "Emmanuel Adesina - Personal Website",
    },
    body: {
      model: t.model,
      stream: true,
      temperature: 0.4,
      max_tokens: 1500,
      reasoning: { exclude: true }, // reasoning models: only stream the final answer
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
    },
  };
}

/** Calls one model. Returns the streaming response, or null if that model can't serve right now. */
async function callModel(t: Target, messages: ChatMessage[]): Promise<Response | null> {
  try {
    const { url, headers, body } = buildRequest(t, messages);
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.ok && res.body) return res;
    const detail = await res.text().catch(() => "");
    if (res.status === 429 && /per-day|PerDay|quota/i.test(detail)) {
      blockedUntil.set(t.provider, Date.now() + QUOTA_BLOCK_MS);
      console.warn(`[chat] ${t.provider} daily quota used up, skipping it for an hour.`);
      return null;
    }
    if (res.status === 429 || res.status === 503) coolingUntil.set(t.id, Date.now() + COOLDOWN_MS);
    console.warn(`[chat] ${t.id} → ${res.status}, trying next model. ${detail.replace(/\s+/g, " ").slice(0, 160)}`);
    return null;
  } catch (err) {
    console.warn(`[chat] ${t.id} → ${(err as Error).name}, trying next model.`);
    return null;
  }
}

/** Pulls the answer text out of one streamed JSON event, ignoring "thinking" parts. */
function extractToken(provider: Provider, json: Record<string, unknown>): string {
  if (provider === "google") {
    type Part = { text?: string; thought?: boolean };
    const parts = (json as { candidates?: { content?: { parts?: Part[] } }[] }).candidates?.[0]?.content?.parts ?? [];
    return parts
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
  }
  const token = (json as { choices?: { delta?: { content?: unknown } }[] }).choices?.[0]?.delta?.content;
  return typeof token === "string" ? token : "";
}

/** The reason the model gave for ending its answer, if this event carries one. */
function extractFinish(provider: Provider, json: Record<string, unknown>): string | null {
  const reason =
    provider === "google"
      ? (json as { candidates?: { finishReason?: unknown }[] }).candidates?.[0]?.finishReason
      : (json as { choices?: { finish_reason?: unknown }[] }).choices?.[0]?.finish_reason;
  return typeof reason === "string" && reason ? reason : null;
}

/** Google ends a finished answer with STOP, OpenRouter with "stop". Anything else means it was cut short. */
const FINISHED = new Set(["STOP", "stop"]);

type StreamResult = {
  /** Characters of answer text written to the visitor. */
  written: number;
  /** True only if the model said it finished normally and the connection stayed up. */
  complete: boolean;
  reason: string;
};

/** Streams answer tokens from an SSE response to the visitor. */
async function pipeTokens(res: Response, provider: Provider, write: (text: string) => void): Promise<StreamResult> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let written = 0;
  let finish: string | null = null;
  let failure: string | null = null;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const data = line.trim();
        if (!data.startsWith("data:")) continue; // skips ": OPENROUTER PROCESSING" keep-alives
        const payload = data.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload);
          if (json.error) {
            failure = `error: ${json.error?.message ?? json.error}`;
            console.warn("[chat] mid-stream error:", json.error?.message ?? json.error);
            continue;
          }
          const token = extractToken(provider, json);
          if (token) {
            write(token);
            written += token.length;
          }
          finish = extractFinish(provider, json) ?? finish;
        } catch {
          /* ignore partial / non-JSON lines */
        }
      }
    }
  } catch (err) {
    failure = `interrupted: ${(err as Error).message}`;
    console.warn("[chat] stream interrupted:", (err as Error).message);
  }
  const complete = !failure && finish !== null && FINISHED.has(finish);
  return { written, complete, reason: failure ?? finish ?? "no finish reason" };
}

/**
 * Walks the model chain and returns the next model that accepts the request, skipping models that
 * are cooling down or out of quota. If every model it tried failed, it pauses once and runs the chain
 * again, this time including cooling models. If it couldn't try any model at all because they are
 * all cooling down, it gives up straight away rather than hitting a model that just refused.
 */
function modelCursor(messages: ChatMessage[]) {
  let index = 0;
  let retried = false;
  let attempted = false;
  return async function next(): Promise<{ res: Response; target: Target } | null> {
    while (true) {
      while (index < CHAIN.length) {
        const target = CHAIN[index++];
        if (isBlocked(target) || (!retried && isCooling(target))) continue;
        attempted = true;
        const res = await callModel(target, messages);
        if (res) return { res, target };
      }
      if (retried || !attempted || CHAIN.every(isBlocked)) return null;
      retried = true;
      index = 0;
      console.warn(`[chat] no model answered, retrying the chain in ${RETRY_DELAY_MS}ms`);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  };
}

const CUT_OFF_NOTE = "\n\n(Rick's answer was cut off. Please ask again.)";
const NO_ANSWER = "Sorry, I couldn't come up with an answer just now. Please try again in a moment.";

export async function POST(req: Request) {
  if (!CHAIN.length) return jsonError("Rick is offline right now. Please try again later.", 503);

  if (rateLimited(clientIp(req))) {
    return jsonError("You're asking faster than Rick can think. Try again in a few minutes.", 429);
  }

  let messages: ChatMessage[] | null;
  try {
    messages = parseMessages(await req.json());
  } catch {
    messages = null;
  }
  if (!messages) return jsonError("Invalid request.", 400);

  if (overHourlyLimit()) return jsonError("Rick has answered a lot of questions this hour. Please try again later.", 429);

  // Find the first model that accepts the request before we commit to a streaming response.
  const next = modelCursor(messages);
  const first = await next();
  if (!first) return jsonError("Rick is a little busy right now. Please try again in a minute.", 503);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Everything sent to the visitor goes through here, so we always know whether they've seen text.
      let sent = 0;
      const write = (t: string) => {
        sent += t.length;
        controller.enqueue(encoder.encode(t));
      };
      let current: { res: Response; target: Target } | null = first;

      while (current) {
        const { res, target } = current;
        const result = await pipeTokens(res, target.provider, write);
        if (sent > 0) {
          // Text the visitor has already seen can't be taken back, so never switch models now.
          // If the answer stopped early, say so instead of leaving a sentence hanging.
          if (result.complete) console.info(`[chat] answered by ${target.id}`);
          else {
            console.warn(`[chat] ${target.id} stopped early (${result.reason}).`);
            write(CUT_OFF_NOTE);
          }
          break;
        }
        // Nothing reached the visitor yet, so it's safe to quietly try the next model.
        console.warn(`[chat] ${target.id} returned an empty answer (${result.reason}), trying next model.`);
        coolingUntil.set(target.id, Date.now() + EMPTY_COOLDOWN_MS);
        current = await next();
        if (!current) write(NO_ANSWER);
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
