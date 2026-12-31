import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Nav from "@/components/Nav";
import ChatWidget from "@/components/ChatWidget";
import Uptime from "@/components/Uptime";
import { GitHubIcon, LinkedInIcon, MailIcon } from "@/components/Icons";
import { certifications, focusAreas, journey, personal, profile, skills } from "@/lib/data";
import { parseBold } from "@/lib/rich-text";

// Always prerendered at build time, so the photo check below runs once, during `next build`.
export const dynamic = "force-static";

/** Renders text with **bold** segments. */
function Rich({ text }: { text: string }) {
  return <>{parseBold(text).map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : s.text))}</>;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const years = profile.yearsExperience;
const city = profile.location.split(",")[0];
/** When the page was built: the uptime strip runs up to this month. */
const builtAt = new Date();

/** First portrait found in /public. Add or change the photo, then rebuild. */
const photo = ["profile.jpg", "profile.jpeg", "profile.png", "profile.webp"]
  .map((f) => `/${f}`)
  .find((f) => fs.existsSync(path.join(process.cwd(), "public", f)));

/** A titled band of the page: heading on the left, content on the right on wide screens. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section className="section" id={id} aria-labelledby={`${id}-title`}>
      <div className="wrap section__grid">
        <h2 className="section__title" id={`${id}-title`}>
          {title}
        </h2>
        <div className="section__body">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Nav />
      <ChatWidget />

      <main id="top">
        <section className="intro" aria-labelledby="intro-name">
          <div className="wrap intro__grid">
            <div className="intro__text">
              <h1 className="intro__name" id="intro-name">
                {profile.name}
              </h1>
              <p className="intro__role">
                {profile.role} at {profile.company}, {city}
              </p>
              <p className="intro__lead">
                For {NUMBER_WORDS[years] ?? years} years I&apos;ve kept production running across GCP, AWS and Azure:
                on call, through incidents, and in the platforms and pipelines teams ship on. Lately I build AI agent
                tools that triage incidents before a person has to.
              </p>
              <div className="intro__actions">
                <a href={`mailto:${profile.email}`} className="btn btn--primary">
                  Email me
                </a>
                <a href="#ask-rick" className="btn">
                  Ask Rick about my work
                </a>
              </div>
            </div>

            <div className="intro__photo">
              {photo ? (
                <Image src={photo} alt={`Portrait of ${profile.name}`} fill priority sizes="(max-width: 760px) 40vw, 280px" />
              ) : (
                <span className="intro__initials" aria-hidden="true">
                  EA
                </span>
              )}
            </div>
          </div>

          <div className="wrap">
            <Uptime now={builtAt} />
          </div>
        </section>

        <Section id="impact" title="What I keep running">
          <ul className="systems">
            {focusAreas.map((f) => (
              <li className="system" key={f.title}>
                <div className="system__name">
                  <span className="dot" aria-hidden="true" />
                  <h3>{f.title}</h3>
                </div>
                <p className="system__text">{f.text}</p>
                <p className="system__result">
                  <span className="system__value">
                    {f.metric.value.toFixed(f.metric.decimals)}
                    {f.metric.suffix}
                  </span>
                  <span className="system__label">{f.metric.label}</span>
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="work" title="Work history">
          <ol className="roles">
            {journey.map((r) => (
              <li className={`role${r.education ? " role--edu" : ""}`} key={r.title + r.org}>
                <p className="role__period">
                  {r.period}
                  {r.current && <span className="role__now">Current</span>}
                </p>
                <div className="role__body">
                  <h3 className="role__title">{r.title}</h3>
                  <p className="role__org">{r.org}</p>
                  {r.points && (
                    <ul className="role__points">
                      {r.points.map((p) => (
                        <li key={p}>
                          <Rich text={p} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.summary && <p className="role__summary">{r.summary}</p>}
                  {r.tags && <p className="role__tags">{r.tags.join(", ")}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="skills" title="Skills">
          <dl className="skills">
            {skills.map((s) => (
              <div className="skill" key={s.group}>
                <dt>{s.group}</dt>
                <dd>{s.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="certifications" title="Certifications">
          <ul className="certs">
            {certifications.map((c) => (
              <li className="cert" key={c.badge}>
                <span className={`cert__badge cert__badge--${c.kind}`} aria-hidden="true">
                  {c.badge}
                </span>
                <div className="cert__info">
                  <h3>{c.name}</h3>
                  <p>{c.issuer}</p>
                </div>
                <a
                  className="cert__verify"
                  href={c.url ?? profile.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${c.name}: view credential (opens in a new tab)`}
                >
                  Verify
                </a>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="about" title="About">
          <div className="prose">
            <p>
              I&apos;m a site reliability engineer at Google, where I keep production systems reliable and secure
              through on-call, incident response, capacity planning and large service migrations.
            </p>
            <p>
              Before Google, I built and deployed a payment service on GKE at TD Bank, and spent four years designing
              multi-cloud Kubernetes platforms, CI/CD pipelines and monitoring. My background is in mathematics (M.Sc.),
              which still shapes how I work: model it, measure it, then make it better.
            </p>
            <p>{personal.story}</p>
          </div>
          <ul className="interests">
            {personal.interests.map((i) => (
              <li className="interest" key={i.title}>
                <span className="interest__symbol" aria-hidden="true">
                  {i.symbol}
                </span>
                <div>
                  <h3>{i.title}</h3>
                  <p>{i.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="contact" title="Get in touch">
          <p className="contact__lead">
            Email is the quickest way to reach me. I&apos;m happy to talk about reliability, platform engineering or
            AI in operations.
          </p>
          <a className="contact__email" href={`mailto:${profile.email}`}>
            <MailIcon />
            {profile.email}
          </a>
          <ul className="contact__links">
            <li>
              <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
                <LinkedInIcon /> LinkedIn
              </a>
            </li>
            <li>
              <a href={profile.github} target="_blank" rel="noopener noreferrer">
                <GitHubIcon /> GitHub
              </a>
            </li>
            <li>
              <a href="#ask-rick">Ask Rick, my AI assistant</a>
            </li>
          </ul>
          <p className="contact__location">Based in {profile.location}</p>
        </Section>
      </main>

      <footer className="footer">
        <div className="wrap">
          {/* oxlint-disable-next-line react/purity -- prerendered, so this is the year of the last build */}
          <p>© {new Date().getFullYear()} {profile.name}</p>
        </div>
      </footer>
    </>
  );
}
