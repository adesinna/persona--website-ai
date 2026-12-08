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

// ── Simple in-memory rate limit (per IP) ─────────────────
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear(); // bound memory
  return recent.length > MAX_REQUESTS;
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
async function callModel(t: Target, messages: ChatMessage[], force: boolean): Promise<Response | null> {
  if (isBlocked(t)) return null;
  // Skip a cooling model, unless it's the last option left or this is the retry pass.
  if (!force && isCooling(t) && t !== CHAIN[CHAIN.length - 1]) return null;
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

/** Streams answer tokens from an SSE response. Returns how many characters were written. */
async function pipeTokens(res: Response, provider: Provider, write: (text: string) => void): Promise<number> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let written = 0;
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
            console.warn("[chat] mid-stream error:", json.error?.message ?? json.error);
            continue;
          }
          const token = extractToken(provider, json);
          if (token) {
            write(token);
            written += token.length;
          }
        } catch {
          /* ignore partial / non-JSON lines */
        }
      }
    }
  } catch (err) {
    console.warn("[chat] stream interrupted:", (err as Error).message);
  }
  return written;
}

/**
 * Walks the model chain and returns the next model that accepts the request.
 * When every model has failed, it pauses once and runs the chain again, ignoring soft cooldowns.
 */
function modelCursor(messages: ChatMessage[]) {
  let index = 0;
  let retried = false;
  return async function next(): Promise<{ res: Response; target: Target } | null> {
    while (true) {
      while (index < CHAIN.length) {
        const target = CHAIN[index++];
        const res = await callModel(target, messages, retried);
        if (res) return { res, target };
      }
      if (retried || CHAIN.every(isBlocked)) return null;
      retried = true;
      index = 0;
      console.warn(`[chat] no model answered, retrying the chain in ${RETRY_DELAY_MS}ms`);
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  };
}

export async function POST(req: Request) {
  if (!CHAIN.length) return jsonError("Rick is offline right now. Please try again later.", 503);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return jsonError("You're asking faster than Rick can think. Try again in a few minutes.", 429);

  let messages: ChatMessage[] | null;
  try {
    messages = parseMessages(await req.json());
  } catch {
    messages = null;
  }
  if (!messages) return jsonError("Invalid request.", 400);

  // Find the first model that accepts the request before we commit to a streaming response.
  const next = modelCursor(messages);
  const first = await next();
  if (!first) return jsonError("Rick is a little busy right now. Please try again in a minute.", 503);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (t: string) => controller.enqueue(encoder.encode(t));
      let current: { res: Response; target: Target } | null = first;

      // If a model ends without producing any text, quietly move on to the next one.
      while (current) {
        const { res, target } = current;
        const written = await pipeTokens(res, target.provider, write);
        if (written > 0) {
          console.info(`[chat] answered by ${target.id}`);
          break;
        }
        console.warn(`[chat] ${target.id} returned an empty answer, trying next model.`);
        coolingUntil.set(target.id, Date.now() + EMPTY_COOLDOWN_MS);
        current = await next();
        if (!current) write("Sorry, I couldn't come up with an answer just now. Please try again in a moment.");
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
