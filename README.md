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

**Fallbacks:** each request tries the Google models first, then the OpenRouter ones. A model that is
rate-limited, errors, times out or returns an empty answer is skipped and the next one is used. If every
model fails, the chain is retried once after 2 seconds. When a provider's daily quota is used up (OpenRouter
allows 50 free requests a day without credits), it is skipped for an hour so failed questions don't keep
spending requests. Container logs show which model answered (`docker logs personal-website`).

Safeguards: input length and history limits, per-IP rate limiting (20 requests / 10 min), automatic model fallbacks
when a free model is rate-limited, and a system prompt that keeps answers to career facts.

## Run in Docker

```bash
docker compose up -d --build
```

Open http://localhost:3000 · Health check: http://localhost:3000/healthz · Stop: `docker compose down`

Without Compose:

```bash
docker build -t emmanuel-adesina-website .
docker run -d -p 3000:3000 --name personal-website emmanuel-adesina-website
```

## Local development

```bash
npm install
npm run dev
```

## Editing content

All resume content (roles, metrics, skills, certifications, links) lives in
[`lib/data.ts`](lib/data.ts). Edit it and rebuild; the page renders from that data.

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
app/api/chat/       # OpenRouter proxy (streams answers)
components/         # Nav, MotionEffects, ChatWidget (client), Icons
lib/knowledge.ts    # Rick's system prompt, built from lib/data.ts
lib/data.ts         # resume content
Dockerfile          # multi-stage: deps → build → minimal runtime (non-root)
docker-compose.yml  # read-only FS, no-new-privileges, healthcheck
```
