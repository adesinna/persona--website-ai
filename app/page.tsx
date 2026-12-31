import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Nav from "@/components/Nav";
import MotionEffects from "@/components/MotionEffects";
import ChatWidget from "@/components/ChatWidget";
import { ArrowIcon, FocusIcon, GitHubIcon, LinkedInIcon, MailIcon, PinIcon } from "@/components/Icons";
import { certifications, focusAreas, journey, metrics, personal, profile, skills } from "@/lib/data";
import { parseBold } from "@/lib/rich-text";

/** Renders text with **bold** segments. */
function Rich({ text }: { text: string }) {
  return <>{parseBold(text).map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : s.text))}</>;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const years = profile.yearsExperience;

function Chips({ items }: { items: string[] }) {
  return (
    <div className="chips">
      {items.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}

// Always prerendered at build time, so the photo check below runs once, during `next build`.
export const dynamic = "force-static";

/** First portrait found in /public. Add or change the photo, then rebuild. */
const photo = ["profile.jpg", "profile.jpeg", "profile.png", "profile.webp"]
  .map((f) => `/${f}`)
  .find((f) => fs.existsSync(path.join(process.cwd(), "public", f)));

export default function Home() {
  return (
    <>
      <Nav />
      <MotionEffects />
      <ChatWidget />

      <main id="top">
        {/* ───────── Hero ───────── */}
        <section className="hero">
          <div className="container">
            <div className="hero__top">
              <div className="hero__text">
                <div className="hero__status rise">
                  <span className="pulse" />
                  <span>
                    {profile.role} at <strong>{profile.company}</strong> · Toronto, Canada
                  </span>
                </div>

                <h1 className="hero__title rise d1">
                  I keep production
                  <br />
                  <em>reliable</em>, secure &amp; fast
                  <br />
                  at Google scale.
                </h1>

                <p className="hero__lead rise d2">
                  I&apos;m Emmanuel — an SRE with {NUMBER_WORDS[years] ?? years} years across DevOps, cloud and reliability engineering on GCP,
                  AWS and Azure. I build the platforms, pipelines and AI-driven automation that let teams ship with
                  confidence and sleep through the night.
                </p>

                <div className="hero__cta rise d3">
                  <a href="#journey" className="btn btn--primary">
                    View my journey <ArrowIcon />
                  </a>
                  <a href={profile.github} target="_blank" rel="noopener noreferrer" className="btn btn--ghost">
                    <GitHubIcon /> GitHub
                  </a>
                  <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="btn btn--ghost">
                    <LinkedInIcon /> LinkedIn
                  </a>
                </div>
              </div>

              <div className="portrait rise d2">
                <div className="portrait__frame">
                  <div className="portrait__img">
                    {photo ? (
                      <Image src={photo} alt={`Portrait of ${profile.name}`} fill priority sizes="(max-width: 760px) 260px, 400px" />
                    ) : (
                      <span className="portrait__initials" aria-hidden="true">EA</span>
                    )}
                  </div>
                </div>
                <div className="badge badge--tr">
                  <span className="badge__dot">✓</span>
                  <span>
                    <strong>4× certified</strong>
                    <small>CKA · CKAD · GCP · AWS</small>
                  </span>
                </div>
                <div className="badge badge--bl">
                  <span className="badge__dot">{years}y</span>
                  <span>
                    <strong>SRE · DevOps · Cloud</strong>
                    <small>GCP · AWS · Azure</small>
                  </span>
                </div>
              </div>
            </div>

            <div className="terminal rise d4" aria-label="Service status terminal">
              <div className="terminal__bar">
                <span />
                <span />
                <span />
                <p>emmanuel@prod: ~</p>
              </div>
              <pre className="terminal__body">
                <code>
                  <span className="t-dim">$</span> kubectl get engineer emmanuel -o wide{"\n"}
                  <span className="t-head">NAME       ROLE   CLOUDS            CERTS             UPTIME   STATUS</span>{"\n"}
                  emmanuel   SRE    gcp,aws,azure     cka,ckad,ace,saa  {`${years}y`.padEnd(9)}<span className="t-ok">● Running</span>{"\n\n"}
                  <span className="t-dim">$</span> slo report --service=everything{"\n"}
                  <span className="t-ok">✔</span> availability   99.9%   <span className="t-dim">target met</span>{"\n"}
                  <span className="t-ok">✔</span> triage_time    -60%    <span className="t-dim">ai agent skills</span>{"\n"}
                  <span className="t-ok">✔</span> deploy_time    -40%    <span className="t-dim">ci/cd pipelines</span>{"\n"}
                  <span className="t-ok">✔</span> cloud_cost     -15%    <span className="t-dim">cluster autoscaling</span>
                  <span className="caret" />
                </code>
              </pre>
            </div>
          </div>
        </section>

        {/* ───────── Metrics ───────── */}
        <section className="metrics" aria-label="Impact">
          <div className="container metrics__grid">
            {metrics.map((m) => (
              <div className="metric reveal" key={m.label}>
                <p className="metric__value">
                  <span data-count={m.value} data-decimals={m.decimals}>
                    {m.value.toFixed(m.decimals)}
                  </span>
                  {m.suffix}
                </p>
                <p className="metric__label">{m.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ───────── About ───────── */}
        <section className="section" id="about">
          <div className="container">
            <div className="section__head reveal">
              <p className="eyebrow">01 — About me</p>
              <h2 className="section__title">
                Reliability is a <em>feature</em>.<br />I build it in.
              </h2>
            </div>

            <div className="about__grid">
              <div className="about__text reveal">
                <p>
                  I&apos;m a <strong>Site Reliability Engineer at Google</strong>, where I keep production systems
                  reliable and secure through on-call, incident response, capacity planning and large service
                  migrations. My work sits where infrastructure, security and automation meet.
                </p>
                <p>
                  Lately, I&apos;ve been focused on <strong>AI agent skills and agentic workflows</strong> — tools that
                  triage on-call tickets and incidents automatically, cutting triage time by 60% and freeing engineers
                  to focus on root causes rather than routine.
                </p>
                <p>
                  Before Google, I built and deployed a payment service on GKE at <strong>TD Bank</strong>, and spent
                  four years designing multi-cloud Kubernetes platforms, CI/CD pipelines and observability stacks. My
                  background is in <strong>mathematics</strong> (M.Sc.), which still shapes how I approach systems:
                  model it, measure it, then make it better.
                </p>
              </div>

              <div className="about__cards">
                {focusAreas.map((f) => (
                  <article className="card reveal" key={f.title}>
                    <div className="card__icon">
                      <FocusIcon name={f.icon} />
                    </div>
                    <h3>{f.title}</h3>
                    <p>{f.text}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className="life reveal">
              <div className="life__intro">
                <p className="life__eyebrow">Beyond the terminal</p>
                <h3 className="life__title">
                  From <em>Nigeria</em> to <em>Canada</em>,
                  <br />
                  curious all the way.
                </h3>
                <p className="life__story">{personal.story}</p>
              </div>
              <ul className="life__grid">
                {personal.interests.map((i) => (
                  <li className="interest" key={i.title}>
                    <span className="interest__symbol" aria-hidden="true">
                      {i.symbol}
                    </span>
                    <h4>{i.title}</h4>
                    <p>{i.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ───────── Journey ───────── */}
        <section className="section" id="journey">
          <div className="container">
            <div className="section__head reveal">
              <p className="eyebrow">02 — Career journey</p>
              <h2 className="section__title">
                From maths to <em>Google-scale</em> production.
              </h2>
            </div>

            <ol className="timeline">
              {journey.map((r) => (
                <li className="tl reveal" key={r.title + r.org}>
                  <div
                    className={`tl__marker${r.current ? " tl__marker--live" : ""}${r.education ? " tl__marker--edu" : ""}`}
                  />
                  <div className="tl__meta">
                    <span className="tl__date">{r.period}</span>
                    {r.current && <span className="tag tag--live">Current</span>}
                  </div>
                  <div className={`tl__card${r.education ? " tl__card--edu" : ""}`}>
                    <header>
                      <h3>{r.title}</h3>
                      <p className="tl__org">{r.org}</p>
                    </header>
                    {r.points && (
                      <ul>
                        {r.points.map((p) => (
                          <li key={p}>
                            <Rich text={p} />
                          </li>
                        ))}
                      </ul>
                    )}
                    {r.summary && <p>{r.summary}</p>}
                    {r.tags && <Chips items={r.tags} />}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ───────── Skills ───────── */}
        <section className="section" id="skills">
          <div className="container">
            <div className="section__head reveal">
              <p className="eyebrow">03 — Toolkit</p>
              <h2 className="section__title">
                The stack I <em>operate</em>.
              </h2>
            </div>
            <div className="skills">
              {skills.map((s) => (
                <div className="skill reveal" key={s.group}>
                  <h3>{s.group}</h3>
                  <Chips items={s.items} />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───────── Credentials ───────── */}
        <section className="section" id="credentials">
          <div className="container">
            <div className="section__head reveal">
              <p className="eyebrow">04 — Certifications</p>
              <h2 className="section__title">
                Verified by the <em>industry</em>.
              </h2>
            </div>
            <div className="certs">
              {certifications.map((c) => (
                <a
                  className="cert reveal"
                  key={c.badge}
                  href={c.url ?? profile.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${c.name}: view credential (opens in a new tab)`}
                >
                  <div className={`cert__badge cert__badge--${c.kind}`}>{c.badge}</div>
                  <div className="cert__info">
                    <h3>{c.name}</h3>
                    <p>{c.issuer}</p>
                  </div>
                  <span className="cert__link" aria-hidden="true">
                    View
                    <svg viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9" /></svg>
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* ───────── Contact ───────── */}
        <section className="section" id="contact">
          <div className="container">
            <div className="contact reveal">
              <p className="eyebrow">05 — Contact</p>
              <h2 className="contact__title">
                Let&apos;s build something <em>that stays up</em>.
              </h2>
              <p className="contact__lead">
                Open to conversations about reliability, platform engineering, AI-driven operations, or just a good
                postmortem story.
              </p>
              <div className="contact__actions">
                <a href={`mailto:${profile.email}`} className="btn btn--primary">
                  <MailIcon /> {profile.email}
                </a>
                <a href="#ask-rick" className="btn btn--ghost">
                  Ask Rick, my AI assistant
                </a>
              </div>
              <div className="socials">
                <a href={profile.github} target="_blank" rel="noopener noreferrer" className="social">
                  <GitHubIcon />
                  <span>
                    <strong>GitHub</strong>
                    <small>github.com/adesinna</small>
                  </span>
                </a>
                <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="social">
                  <LinkedInIcon />
                  <span>
                    <strong>LinkedIn</strong>
                    <small>in/emmanuel-sina</small>
                  </span>
                </a>
                <div className="social">
                  <PinIcon />
                  <span>
                    <strong>Location</strong>
                    <small>{profile.location}</small>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer__inner">
          {/* oxlint-disable-next-line react/purity -- prerendered, so this is the year of the last build */}
          <p>© {new Date().getFullYear()} {profile.name}</p>
          <p className="footer__mono">
            Next.js in a container · <span className="t-ok">● all systems operational</span>
          </p>
        </div>
      </footer>
    </>
  );
}
