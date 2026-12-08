# Emmanuel Adesina — Personal Website

Personal site built with **Next.js (App Router, TypeScript)** and shipped as a small,
non-root Docker container using Next's `standalone` output.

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
components/         # Nav (client), MotionEffects (client), Icons
lib/data.ts         # resume content
Dockerfile          # multi-stage: deps → build → minimal runtime (non-root)
docker-compose.yml  # read-only FS, no-new-privileges, healthcheck
```
