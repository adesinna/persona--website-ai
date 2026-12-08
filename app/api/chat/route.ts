import { SYSTEM_PROMPT } from "@/lib/knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Models tried in order. If one is rate-limited, down, or returns an empty answer,
 * the next one is used. Override with OPENROUTER_MODELS="model-a,model-b,...".
 */
const DEFAULT_MODELS = [
  "google/gemma-4-26b-a4b-it:free",
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free", // OpenRouter's router: picks any available free model
];
const MODELS = (process.env.OPENROUTER_MODELS || "")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const MODEL_CHAIN = MODELS.length ? MODELS : DEFAULT_MODELS;

const MAX_MESSAGES = 12; // conversation turns sent to the model
const MAX_CHARS = 1000; // per message
const REQUEST_TIMEOUT_MS = 45_000;

// Models that just returned 429 are skipped for a minute, so visitors don't wait on them.
const COOLDOWN_MS = 60_000;
const EMPTY_COOLDOWN_MS = 5 * 60_000; // models that answered with nothing are skipped longer
const coolingUntil = new Map<string, number>();
const isCooling = (model: string) => (coolingUntil.get(model) ?? 0) > Date.now();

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

/** Calls one model. Returns the streaming response, or null if that model can't serve right now. */
async function callModel(model: string, apiKey: string, messages: ChatMessage[]): Promise<Response | null> {
  // Skip a cooling model, unless it's the last option left.
  if (isCooling(model) && model !== MODEL_CHAIN[MODEL_CHAIN.length - 1]) return null;
  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.SITE_URL || "http://localhost:3000",
        "X-Title": "Emmanuel Adesina - Personal Website",
      },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.4,
        max_tokens: 1500,
        reasoning: { exclude: true }, // reasoning models: only stream the final answer
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.ok && res.body) return res;
    if (res.status === 429) coolingUntil.set(model, Date.now() + COOLDOWN_MS);
    const detail = await res.text().catch(() => "");
    console.warn(`[chat] ${model} → ${res.status}, trying next model. ${detail.slice(0, 160)}`);
    return null;
  } catch (err) {
    console.warn(`[chat] ${model} → ${(err as Error).name}, trying next model.`);
    return null;
  }
}

/** Streams content tokens from an OpenRouter SSE response. Returns how many characters were written. */
async function pipeTokens(
  res: Response,
  write: (text: string) => void
): Promise<number> {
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
          const token: unknown = json.choices?.[0]?.delta?.content;
          if (typeof token === "string" && token) {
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

export async function POST(req: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return jsonError("Rick is offline right now. Please try again later.", 503);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return jsonError("You're asking faster than Rick can think. Try again in a few minutes.", 429);

  let messages: ChatMessage[] | null;
  try {
    messages = parseMessages(await req.json());
  } catch {
    messages = null;
  }
  if (!messages) return jsonError("Invalid request.", 400);
  const convo = messages;

  // Find the first model that accepts the request before we commit to a streaming response.
  let index = 0;
  let first: Response | null = null;
  for (; index < MODEL_CHAIN.length && !first; index++) {
    first = await callModel(MODEL_CHAIN[index], apiKey, convo);
  }
  if (!first) return jsonError("Rick is a little busy right now. Please try again in a minute.", 503);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (t: string) => controller.enqueue(encoder.encode(t));
      let current: Response | null = first;
      let model = MODEL_CHAIN[index - 1];

      // If a model ends without producing any text, quietly move on to the next one.
      while (current) {
        const written = await pipeTokens(current, write);
        if (written > 0) {
          console.info(`[chat] answered by ${model}`);
          break;
        }
        console.warn(`[chat] ${model} returned an empty answer, trying next model.`);
        coolingUntil.set(model, Date.now() + EMPTY_COOLDOWN_MS);
        current = null;
        while (index < MODEL_CHAIN.length && !current) {
          model = MODEL_CHAIN[index++];
          current = await callModel(model, apiKey, convo);
        }
        if (!current) write("Sorry, I couldn't come up with an answer just now. Please try again in a moment.");
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
