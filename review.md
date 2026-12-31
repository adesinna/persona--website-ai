# Code Review — Personal Website (Next.js + Docker + Rick Sanchez chat)

Reviewed at commit `5e7c396` ("Add Rick Sanchez AI career chat and link certifications to Credly").
No code was changed as part of this review; every finding below is read-only analysis with
file/line references so it can be fixed selectively.

## Resolution (branch `fix-review-findings`)

Every finding below has been addressed. Tests that pin each fix are named in brackets.

| # | Status | What changed |
|---|---|---|
| H1 | Fixed | Visitors are identified by the **rightmost** `X-Forwarded-For` entries (written by your own proxy), not the client-controlled leftmost one; `X-Real-IP` is no longer trusted; `TRUSTED_PROXY_HOPS` sets how many proxies append to the header. A new hourly cap for all visitors (`CHAT_HOURLY_LIMIT`, default 300) protects the quota even if a directly exposed server is sent fake headers. [chat-route: "can't be bypassed…", "TRUSTED_PROXY_HOPS", "caps questions…"] |
| H2 | Fixed | Next.js 16 fills `X-Forwarded-For` from the socket when a request has none (`base-server.js`), so direct visitors already got their own bucket *if* the route read that header correctly; it now does, and no longer falls back to a shared `"local"` bucket. README explains running behind a proxy. |
| M1 | Fixed | The stream tracks the model's finish reason (`STOP` / `stop`). If an answer stops early (dropped connection, mid-stream error, length limit, no finish reason) the visitor keeps the text and gets "(Rick's answer was cut off. Please ask again.)". Fallback to another model only happens while nothing has been sent, tracked at the stream level, so answers can't be mixed. Checked against the live Google API. [chat-route: "cut off…" tests] |
| M2 | Fixed | `Content-Security-Policy` (own origin only; `'unsafe-inline'` scripts because Next.js inlines page data, and a nonce would force per-request rendering) and `Strict-Transport-Security`. Verified in headless Chrome: no violations, page hydrates, photo, reveals, counters and chat all work. [next-config] |
| M3 | Fixed | `docker run` example passes `--env-file .env`. |
| M4 | Fixed | Summary prose moved to `profile.summary` in `lib/data.ts`; current role, employer, start date, years (`profile.yearsExperience`) and the certification list are generated from the data. The page and metadata use the same years value. [knowledge: "summary and profile come from lib/data.ts"] |
| L1 | Fixed | Cooling models are skipped on the first pass even when they are last in the chain. If every model is cooling down, the request fails fast with "busy" instead of re-hitting a model that just refused; the 2s retry only follows real failures. [chat-route: "fails fast…"] |
| L2 | Documented | Comment in the route and a README note: in-memory state resets on restart and isn't shared across replicas. |
| L3 | Fixed | Overflow evicts idle visitors first, then the least recently active, instead of clearing everyone. [chat-route: "does not reset other visitors' limits…"] |
| L4 | Fixed | The conversation is read from a ref that updates immediately, the in-flight check uses the request itself rather than stale `loading` state, and a cancelled request can no longer write into a new chat. [ChatWidget: "L4" tests] |
| A1 | Fixed | Launcher is `inert` while the chat is open; the closed dialog is `inert` too. |
| A2 | Fixed | `aria-modal="true"`, Tab / Shift+Tab stay inside the dialog, and focus returns to the launcher on close. |
| A3 | Fixed | The message list is no longer a live region; a hidden `<output>` announces each reply once it is complete. |
| N1 | Fixed | `next lint` no longer exists in Next.js 16, and `eslint-config-next` doesn't support TypeScript 7 yet, so `npm run lint` now runs **oxlint** (React, hooks, Next.js, jsx-a11y, Vitest rules) and passes cleanly; `npm run typecheck` added. |
| N2 | Fixed | One parser, `lib/rich-text.ts`, used by the page (`parseBold`) and Rick's prompt (`stripBold`). [rich-text] |
| N3 | Fixed | EXIF, Photoshop and XMP metadata stripped losslessly with `jpegtran` (colour profile kept, pixels identical, 221 KB → 166 KB). |
| N4 | Fixed | The avatar is now an inline SVG (no download at all). |
| N5 | Fixed | The Rick Sanchez character image was replaced with an original atom mark in the site's colours. The assistant's *name* is unchanged; that is a branding decision for the site owner. |
| N6 | Fixed | `export const dynamic = "force-static"` on the page makes the "checked at build time" comment true by construction. |

## How to read this

Each finding has a **severity**:
- **High** — defeats a control the app relies on, or breaks a feature for a documented use case.
- **Medium** — a real bug or gap, but limited blast radius or only on error paths.
- **Low** — edge cases, rare races, or hardening you'd want before wider traffic.
- **Nit** — code quality, consistency, or small polish items.

## Summary table

| # | Area | Severity | One-line |
|---|---|---|---|
| H1 | `app/api/chat/route.ts` | High | Per-IP rate limit is based on a client-controlled header and is trivially bypassed |
| H2 | `app/api/chat/route.ts` | High | Without a reverse proxy in front (the shipped `docker-compose.yml` has none), every visitor shares **one** rate-limit bucket |
| M1 | `app/api/chat/route.ts` | Medium | A model that streams a partial answer and then dies is treated as "succeeded"; a model that streams nothing is retried and its reply is appended to the same bubble with no separator |
| M2 | `next.config.ts` | Medium | No Content-Security-Policy or HSTS header (the prior static/nginx version had a CSP; it wasn't carried over) |
| M3 | `README.md` | Medium | The "Without Compose" `docker run` example omits the API key, so following it literally ships a container where Rick always says he's offline |
| M4 | `lib/knowledge.ts` | Medium | Rick's "Summary" paragraph is hand-written prose that duplicates facts already in `lib/data.ts`, contradicting the documented single-source-of-truth design |
| L1 | `app/api/chat/route.ts` | Low | A single-model `OPENROUTER_MODELS` override silently disables the cooldown/backoff logic |
| L2 | `app/api/chat/route.ts` | Low | Rate-limit/cooldown state is in-memory and per-process (resets on every redeploy; not shared across replicas) |
| L3 | `app/api/chat/route.ts` | Low | The rate-limit map's overflow guard clears *all* visitors' counters at once instead of evicting stale ones |
| L4 | `components/ChatWidget.tsx` | Low | Rapid "New conversation" + immediate re-send can clobber the abort controller and may read stale state |
| A1 | `components/ChatWidget.tsx` | Low/A11y | The launcher button stays focusable while invisible when the panel is open |
| A2 | `components/ChatWidget.tsx` | Low/A11y | The chat dialog has no focus trap, no `aria-modal`, and doesn't return focus on close |
| A3 | `components/ChatWidget.tsx` | Low/A11y | `aria-live="polite"` wraps a per-token streaming bubble, which can cause excessive screen-reader chatter |
| N1 | `package.json` | Nit | `lint` script calls `next lint` but no ESLint config/dependency is installed |
| N2 | `app/page.tsx`, `lib/knowledge.ts` | Nit | The `**bold**` convention is parsed twice, independently, with no shared helper |
| N3 | `public/profile.jpg` | Nit | Shipped photo still carries EXIF metadata (software tag, resolution) |
| N4 | `public/rick.png`, `components/ChatWidget.tsx` | Nit | 80 KB, 300×400 image is always displayed at 26–34 px; a resized asset would be far smaller |
| N5 | `public/rick.png` | Nit/Policy | Third-party copyrighted character art shipped as a site asset (flagged to the user already; noted here for completeness) |
| N6 | `app/page.tsx` | Nit | Comment says the photo is "resolved at build time," which is only true while the page stays statically rendered |

---

## High severity

### H1 — Rate limiting trusts a client-controlled header
**File:** `app/api/chat/route.ts:150`

```ts
const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
```

`X-Forwarded-For` and `X-Real-IP` are ordinary request headers — any HTTP client can set them to
whatever it likes. There is no reverse proxy in this stack (see H2) configured to strip or overwrite
client-supplied values before they reach Next.js. As shipped, an abusive client can send a different
`X-Forwarded-For` value on every request and get a fresh 20-request budget each time, making the
limiter a no-op against anyone who reads the source (or just tries sending that header).

**Why it matters:** this is the only defense between the public chat endpoint and your OpenRouter
spend/quota. A trivially-bypassed limiter provides a false sense of protection.

**Fix direction:** either (a) only trust these headers when the request genuinely comes through a
proxy you control (e.g., run behind nginx/Caddy/Cloudflare that overwrites the header, and have the
app trust only the proxy's own connecting IP), or (b) rate-limit on something clients can't spoof
(the underlying socket address — not directly available from the `Request` object in the Next.js
Node runtime without extra plumbing, but available via a custom server or a platform-provided
header like Vercel's `x-real-ip` equivalent that the platform itself sets, not the client).

### H2 — No reverse proxy means every direct visitor shares one bucket
**File:** `app/api/chat/route.ts:150`, `docker-compose.yml:1-16`

The flip side of H1: if a client sends *no* forwarding headers at all (the normal case for a direct
`curl` or browser request straight to the container's exposed port, which is exactly how
`docker-compose.yml` publishes it — `"3000:3000"` with no proxy in front), `ip` resolves to the
literal string `"local"` for every visitor. That means the 20-requests-per-10-minutes limit is
shared across *all* visitors combined, not per-visitor. A handful of legitimate visitors browsing at
the same time could lock each other out of the chat.

**Fix direction:** document (or enforce) that this app is meant to sit behind a reverse proxy that
sets a trustworthy client-IP header, or switch to a scheme that doesn't depend on being told the IP
(see H1's fix direction).

---

## Medium severity

### M1 — Partial/failed streams aren't detected; retried answers can be concatenated
**File:** `app/api/chat/route.ts:103-144` (`pipeTokens`), `:177-192` (retry loop)

A model is only considered to have "failed" if it streamed **zero** characters:

```ts
const written = await pipeTokens(current, write);
if (written > 0) {
  console.info(`[chat] answered by ${model}`);
  break;
}
```

Two related gaps:

1. There's no check of the completion's `finish_reason` (e.g. `"length"`, `"content_filter"`, or a
   connection drop mid-stream). If a model writes part of a sentence and then the connection dies or
   OpenRouter sends a mid-stream error, `written > 0` is still true, so the loop treats it as a
   complete, successful answer. The visitor just sees a sentence that stops mid-word with no
   indication anything went wrong.
2. If a model *does* write nothing (the only detected failure mode) and a fallback model is tried,
   the fallback's tokens are written via the same `write()` callback into the **same** message bubble
   that may already contain characters from the first attempt (e.g., a whitespace-only or
   partially-flushed chunk that didn't count as "written" in a later check, or future code paths that
   write before the empty-check fires). There is no separator or reset between attempts at the
   stream level — correctness here currently depends on the first model having written exactly zero
   characters, which is fragile.

**Fix direction:** track `finish_reason` from the final SSE chunk and treat anything other than
`"stop"` (or absence of a finish reason after the stream closes) as a failure worth falling back on;
when falling back mid-response, either discard what was already written (restart the assistant
bubble) or stop retrying once any content has been sent to the client.

### M2 — Missing Content-Security-Policy / HSTS
**File:** `next.config.ts:1-18`

The current headers are solid (`X-Content-Type-Options`, `X-Frame-Options: DENY`,
`Referrer-Policy`, `Permissions-Policy`) but there is no `Content-Security-Policy` and no
`Strict-Transport-Security`. The project's earlier static/nginx version (before the Next.js
migration) *did* ship a CSP. Since fonts are now self-hosted via `next/font` and the only
browser-side network call the site makes is a same-origin `fetch("/api/chat")`, a strict CSP
(`default-src 'self'`, no external script/style/font origins needed) would be easy to add here and
is a meaningful defense-in-depth layer against XSS, especially given the page renders user-adjacent
AI output (even though it's currently sanitized by the custom `Markdown`/`inline` renderer rather
than `dangerouslySetInnerHTML`).

**Fix direction:** add a `Content-Security-Policy` header in `next.config.ts`'s `headers()` and, once
TLS termination is in place in front of the container, an HSTS header.

### M3 — README's no-Compose instructions omit the API key
**File:** `README.md:39-42`

```bash
docker build -t emmanuel-adesina-website .
docker run -d -p 3000:3000 --name personal-website emmanuel-adesina-website
```

This predates the chat feature. Anyone following it literally gets a container with no
`OPENROUTER_API_KEY`, so `app/api/chat/route.ts:148` immediately returns "Rick is offline right now."
There's no `--env-file .env` or `-e OPENROUTER_API_KEY=...` in the example, even though the
Compose-based instructions right above it do pass the env file.

**Fix direction:** add `--env-file .env` (or the explicit `-e` flags) to the `docker run` example.

### M4 — Rick's "Summary" is hand-written prose, duplicating `lib/data.ts`
**File:** `lib/knowledge.ts:29-34` (and the hardcoded `"(Google Canada), since February 2026"` at line 22)

The README states plainly: *"Rick's knowledge is generated from `lib/data.ts` ... so updating your
data updates the site and the assistant together."* Most of `careerFacts()` lives up to that —
`roles`, `metrics`, `skills`, and `certifications` are all mapped directly from the `data.ts` arrays.
But the `## Summary` block is a separate, independently-written paragraph that re-states facts
("5 years", the list of certifications, "TD Bank", "GKE") as free text, not derived from the data
arrays above or below it. Likewise, `"(Google Canada), since February 2026"` on line 22 duplicates
information already present in `journey[0].org` and `journey[0].period` in `data.ts`.

**Why it matters:** if someone updates `lib/data.ts` per the README's own instructions (e.g., adds a
new certification, changes "5 years" to "6 years" after an anniversary, or changes the start date of
the current role), this hardcoded paragraph won't update, and Rick's answers can start to contradict
the structured facts sitting right below them in the very same prompt — a visitor asking "how many
certifications does he have" vs. reading the auto-generated certifications list could get
inconsistent-sounding answers.

**Fix direction:** either derive the summary paragraph from the same data (e.g., compute "N years",
list certification count/names from the array, and current employer from `journey[0]`), or move it
into `lib/data.ts` as an explicit `profile.summary` field so there is exactly one place to edit it.

---

## Low severity

### L1 — Cooldown logic is a no-op with a single-model override
**File:** `app/api/chat/route.ts:72`

```ts
if (isCooling(model) && model !== MODEL_CHAIN[MODEL_CHAIN.length - 1]) return null;
```

The last model in the chain is always attempted even while "cooling," so that there's always a final
attempt rather than a dead end. That's reasonable with the 4-model default chain, but if someone sets
`OPENROUTER_MODELS` to a single model (a plausible thing to do when switching to one paid model), that
one model is *always* "the last model," so it is **never** skipped for cooldown — every request will
immediately re-hit a model that just 429'd, rather than fast-failing with the friendly "Rick is a
little busy" message. Not a bug in the default configuration, but an undocumented behavior change for
a one-model override.

### L2 — Rate-limit/cooldown state is in-memory and per-process
**File:** `app/api/chat/route.ts:31`, `:37`

`coolingUntil` and `hits` are plain module-level `Map`s. They're reset on every container restart
(including redeploys) and aren't shared if the app is ever run with more than one replica behind a
load balancer. Fine for a single-container personal site today; worth a one-line note if this ever
scales horizontally or runs under a process manager that restarts frequently.

### L3 — Overflow guard clears the whole rate-limit map at once
**File:** `app/api/chat/route.ts:44`

```ts
if (hits.size > 5000) hits.clear();
```

This bounds memory, but it resets *every* tracked visitor's quota simultaneously rather than evicting
only stale entries. In practice this means a burst of unique IPs (spoofed or not, see H1) can reset
everyone's counters, including any visitor who was legitimately close to their limit.

### L4 — Reset + immediate re-send race in the chat widget
**File:** `components/ChatWidget.tsx:107` (history capture), `:149-152` (`finally`), `:165-169` (`reset`)

Sequence: user clicks **New conversation** while a reply is streaming → `reset()` aborts the in-flight
controller and calls `setMessages([GREETING])` → if the user immediately sends another message (fast
click on a suggestion, or fast typing) before React has flushed the reset's state update, the new
`send()` call captures `history` from the **stale** pre-reset `messages` array (React state updates
are asynchronous), so the new request could be seeded with the just-cleared conversation. Separately,
once the aborted request's promise settles, its `finally` block unconditionally does
`abortRef.current = null;` — if the new `send()` has already assigned its own controller to
`abortRef.current` by then, this clobbers it, so the new (genuinely in-flight) request can no longer
be aborted via the reset button. Low impact (no data loss, no security issue), but a real
correctness gap under fast double-interaction.

---

## Accessibility (Low, grouped)

**File:** `components/ChatWidget.tsx`

- **A1 — Invisible launcher stays focusable** (`:176-188`). When the chat panel is open, the
  `.chat-launcher` button is given `.is-hidden` (CSS: `opacity: 0; pointer-events: none;`), but
  nothing changes its `aria-hidden`/`tabIndex`/`disabled` state. A keyboard user tabbing through the
  page can still land on an invisible, inert button.
- **A2 — No focus trap or focus return** (`:190-196`). The chat `<section>` has `role="dialog"` but no
  `aria-modal="true"`, no focus trap (Tab can move focus out to the page behind it while the dialog is
  open), and closing the dialog (Escape or the close button) doesn't return focus to the launcher that
  opened it.
- **A3 — `aria-live="polite"` on a per-token stream** (`:211`). The whole scrolling message list is
  `aria-live="polite"`, including the assistant bubble whose text content is replaced on every
  streamed token (`setReply` is called once per chunk). Screen readers can end up announcing many
  rapid partial fragments of a single answer rather than the finished sentence.

---

## Nits / polish

- **N1 — `npm run lint` is wired to nothing.** `package.json:9` defines
  `"lint": "next lint"`, but there is no ESLint config file and no `eslint`/`eslint-config-next` in
  `devDependencies`. Running it as shipped will trigger Next's interactive "install ESLint?" prompt,
  which hangs or fails in CI/non-interactive shells.
- **N2 — The `**bold**` convention is implemented twice.** `app/page.tsx:11-19` (`Rich`, for JSX) and
  `lib/knowledge.ts:5` (`strip`, for the AI prompt) both independently parse the same
  `Role.points`/`Role.summary` strings for the same `**...**` marker, with no shared parser or type-level
  link between them. A future change to the emphasis syntax has to be made in two unrelated files.
- **N3 — EXIF metadata retained in the shipped photo.** `public/profile.jpg` still carries an Adobe
  Photoshop software tag and resolution metadata (no GPS data was found). Harmless here, but stripping
  metadata from published photos is good general hygiene.
- **N4 — Oversized avatar asset.** `public/rick.png` is 80 KB at 300×400px; `components/ChatWidget.tsx:61-66`
  always renders it at 26–34px (it deliberately opts out of `next/image` optimization via an eslint
  disable comment). A pre-resized ~64–80px asset would cut this one-time download substantially with
  no visible difference.
- **N5 — Third-party character art as a site asset.** `public/rick.png` depicts a copyrighted character
  (Rick Sanchez). This was already raised with the user in conversation as a product/legal
  consideration rather than a code defect; noting it here only so it's visible to anyone reading this
  review in isolation.
- **N6 — Comment slightly overstates when the photo check runs.** `app/page.tsx:31-34`: the comment
  "resolved at build time" is only accurate because `Home` is currently statically prerendered (no
  `dynamic` export forcing per-request rendering). If that ever changes, `fs.existsSync` would instead
  run per cold start rather than at `next build`, silently changing when a newly-added photo takes
  effect.

---

## What looks solid (not exhaustive)

- Server-side-only handling of `OPENROUTER_API_KEY`; confirmed via `.dockerignore`/`.gitignore` that
  `.env` never reaches the image or the repo.
- Multi-stage Dockerfile: separate deps/build/runtime stages, non-root `nextjs` user, `HEALTHCHECK`
  against the dedicated `/healthz` route, `output: "standalone"` keeping the runtime image lean.
- `docker-compose.yml` hardening: `read_only: true` with explicit `tmpfs` mounts for the two paths
  that need writes, `no-new-privileges`.
- Thoughtful input handling on `/api/chat`: per-message character cap, history length cap, strict
  shape validation (`parseMessages`) before anything is forwarded upstream, and a system prompt that
  explicitly instructs the model to stay in-scope and not fabricate facts.
- Streaming UX in `ChatWidget.tsx` is well put together: `AbortController` wired to unmount/close,
  Escape-to-close, `#ask-rick` deep link, a lightweight custom Markdown renderer instead of
  `dangerouslySetInnerHTML`, and `prefers-reduced-motion` respected throughout `globals.css`.
- `lib/data.ts` is a clean single source for the page's own rendering (the gap is specifically that
  `lib/knowledge.ts`'s prose summary doesn't fully follow the same discipline — see M4).
