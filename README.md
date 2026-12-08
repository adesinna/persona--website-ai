# Emmanuel Adesina — Personal Website

Personal site built with **Next.js (App Router, TypeScript)** and shipped as a small,
non-root Docker container using Next's `standalone` output.

## AI chat: "Rick Sanchez"

A chat assistant (bottom-right, or any link to `#ask-rick`) answers visitors' questions about the career.
It calls [OpenRouter](https://openrouter.ai) from the server route `app/api/chat/route.ts`, so the API key
never reaches the browser. Rick's knowledge is generated from `lib/data.ts` (see `lib/knowledge.ts`), so
updating your data updates the site and the assistant together.

Setup: copy `.env.example` to `.env` and set `OPENROUTER_API_KEY`. Docker Compose passes it in at runtime;
it is never baked into the image.

| Variable | Default | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | (required) | OpenRouter key |
| `OPENROUTER_MODELS` | `google/gemma-4-26b-a4b-it:free,google/gemma-4-31b-it:free,nvidia/nemotron-3.5-lightning:free,openrouter/free` | Models tried in order |
| `SITE_URL` | `http://localhost:3000` | Sent to OpenRouter as the referrer |

**Fallbacks:** each request tries the models in order. A model that is rate-limited, errors, times out
or returns an empty answer is skipped and the next one is used. `openrouter/free` is last because it
picks any available free model. Container logs show which model answered (`docker logs personal-website`).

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
