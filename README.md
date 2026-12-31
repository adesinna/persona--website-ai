# Emmanuel Adesina — Personal Website

Personal site built with **Next.js (App Router, TypeScript)** and shipped as a small,
non-root Docker container using Next's `standalone` output.

## AI chat: "Rick Sanchez"

A chat assistant (bottom-right, or any link to `#ask-rick`) answers visitors' questions about the career.
It calls [Google AI Studio](https://aistudio.google.com) and [OpenRouter](https://openrouter.ai) from the
server route `app/api/chat/route.ts`, so API keys never reach the browser. Rick's knowledge is generated
from `lib/data.ts` (see `lib/knowledge.ts`), so updating your data updates the site and the assistant together.

Setup: copy `.env.example` to `.env` and set at least one key. Docker Compose passes them in at runtime;
they are never baked into the image. On Vercel, add them under Project → Settings → Environment Variables.

| Variable | Default | Purpose |
|---|---|---|
| `GOOGLE_AI_API_KEY` | (recommended) | Google AI Studio key: calls Gemini and Gemma directly with a large free quota |
| `GOOGLE_MODELS` | `gemini-3.5-flash-lite,gemma-4-26b-a4b-it,gemma-4-31b-it` | Google models tried first, in order |
| `OPENROUTER_API_KEY` | (backup) | OpenRouter key |
| `OPENROUTER_MODELS` | `google/gemma-4-26b-a4b-it:free,google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free` | OpenRouter models tried next, in order |
| `SITE_URL` | `http://localhost:3000` | Sent to OpenRouter as the referrer |
| `CHAT_HOURLY_LIMIT` | `300` | Questions per hour for all visitors together, to protect your API quota |
| `TRUSTED_PROXY_HOPS` | `1` | Proxies in front of the app that append to `X-Forwarded-For` (see below) |

**Fallbacks:** each request tries the Google models first, then the OpenRouter ones. A model that is
rate-limited, errors, times out or returns an empty answer is skipped and the next one is used. If every
model fails, the chain is retried once after 2 seconds. When a provider's daily quota is used up (OpenRouter
allows 50 free requests a day without credits), it is skipped for an hour so failed questions don't keep
spending requests. Container logs show which model answered (`docker logs personal-website`).

If an answer stops early (a dropped connection, an error or the length limit), Rick keeps what was written and
adds a note that it was cut off. Answers are never stitched together from two models.

Safeguards: input length and history limits, per-visitor rate limiting (20 requests / 10 min), an hourly cap
for all visitors together, automatic model fallbacks, and a system prompt that keeps answers to career facts.

**Rate limits and proxies.** Visitors are told apart by IP address, read from the *rightmost* entries of
`X-Forwarded-For`, which are the ones your own proxy wrote; anything to the left could have been sent by the
visitor. With no proxy, Next.js fills the header in from the connection itself. Set `TRUSTED_PROXY_HOPS` to
the number of proxies that append to the header: `1` (default) for none, one (nginx, Caddy) or a platform that
overwrites it (Vercel); `2` for a CDN in front of nginx, and so on. A visitor who reaches the app directly can
still send a fake header, so for a public deployment put the container behind a proxy or platform that sets it.
The hourly cap protects your quota either way.

Limits and cooldowns are kept in memory: they reset when the server restarts and aren't shared between
replicas. That's fine for one container; use a shared store such as Redis if you run several.

## Run in Docker

```bash
docker compose up -d --build
```

Open http://localhost:3000 · Health check: http://localhost:3000/healthz · Stop: `docker compose down`

Without Compose:

```bash
docker build -t emmanuel-adesina-website .
docker run -d -p 3000:3000 --env-file .env --name personal-website emmanuel-adesina-website
```

The API keys are passed in at runtime with `--env-file`; without them Rick says he's offline.

## Local development

```bash
npm install
npm run dev
npm run lint       # oxlint: React, hooks, Next.js and accessibility rules
npm run typecheck  # TypeScript
```

## Tests

```bash
npm test               # run everything once (~2s, no API keys or network needed)
npm run test:watch     # re-run on save
npm run test:coverage  # coverage report in the terminal and coverage/index.html
```

[Vitest](https://vitest.dev) with Testing Library. Every network call is faked, so tests never reach Google
AI Studio or OpenRouter and spend no quota.

| File | What it checks |
|---|---|
| `tests/lib/data.test.ts` | Resume data is well formed: valid links, unique keys, one current role, balanced `**bold**` |
| `tests/lib/knowledge.test.ts` | Rick's prompt contains every fact from `lib/data.ts`, and its hand-written lines still match the data |
| `tests/api/chat-route.test.ts` | Chat API: validation, both providers' request formats, streaming, model fallbacks, cooldowns, quota blocks, retry, rate limiting, and that it only ever calls the two AI providers |
| `tests/api/healthz.test.ts`, `tests/app/next-config.test.ts` | Health check and security headers |
| `tests/components/*.test.tsx` | Chat widget (open/close, `#ask-rick`, streaming, markdown, errors, new chat), Nav, scroll effects, icons |
| `tests/app/page.test.tsx`, `tests/app/layout.test.tsx` | The full page renders every item in `lib/data.ts`, links are safe, metadata is set |

## Editing content

All resume content (roles, metrics, skills, certifications, links, years of experience and Rick's summary)
lives in [`lib/data.ts`](lib/data.ts). Edit it and rebuild; the page and Rick both update from it.

## Profile photo

Put your photo at `public/profile.jpg` (`.jpeg`, `.png` or `.webp` also work) and rebuild.
A portrait (4:5) photo looks best. Without a photo, the hero shows your initials.

## Structure

```
app/
  layout.tsx        # fonts (self-hosted via next/font), metadata
  page.tsx          # all sections
  globals.css       # design system & styles
  icon.svg          # favicon
  healthz/route.ts  # container health endpoint
app/api/chat/       # chat API: Google AI Studio + OpenRouter, streams answers
components/         # Nav, MotionEffects, ChatWidget (client), Icons
lib/knowledge.ts    # Rick's system prompt, built from lib/data.ts
lib/data.ts         # resume content (also Rick's summary and years of experience)
lib/rich-text.ts    # the **bold** convention used in lib/data.ts
tests/              # Vitest suite (see Tests above)
Dockerfile          # multi-stage: deps → build → minimal runtime (non-root)
docker-compose.yml  # read-only FS, no-new-privileges, healthcheck
```
