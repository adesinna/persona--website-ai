import { journey } from "@/lib/data";
import { careerMonths, duration, monthLabel, runs } from "@/lib/timeline";

/** "TD Bank, Canada" → "TD Bank", "CostOptix (remote)" → "CostOptix": short enough to sit under a few bars. */
export const shortOrg = (org: string) => org.split(/[,(]/)[0].trim();

/**
 * The page's signature: a status-page uptime strip with one bar per month of Emmanuel's career,
 * grouped by role. The bars are decorative; the legend under them carries the same facts as text.
 */
export default function Uptime({ now }: { now: Date }) {
  const months = careerMonths(journey, now);
  if (!months.length) return null;
  const groups = runs(months);
  const first = months[0].index;
  const last = months[months.length - 1].index;
  const roleRuns = groups.filter((g) => g.role);

  return (
    <figure className="uptime" aria-labelledby="uptime-title">
      <figcaption className="uptime__head">
        <h2 id="uptime-title" className="uptime__title">
          {duration(months.filter((m) => m.role).length)} in production
        </h2>
        <p className="uptime__range">
          One bar per month, {monthLabel(first)} to {monthLabel(last)}
        </p>
      </figcaption>

      <div className="uptime__strip" aria-hidden="true">
        {groups.map((g) => (
          <div
            key={g.months[0].index}
            className={`uptime__run${g.role ? "" : " uptime__run--gap"}${g.role?.current ? " uptime__run--current" : ""}`}
            style={{ flexGrow: g.months.length }}
          >
            <div className="uptime__bars">
              {g.months.map((m) => (
                <span
                  key={m.index}
                  className="uptime__bar"
                  data-label={m.role ? `${m.label}: ${m.role.org}` : m.label}
                  style={{ "--i": m.index - first } as React.CSSProperties}
                />
              ))}
            </div>
            {g.role && <span className="uptime__label">{shortOrg(g.role.org)}</span>}
          </div>
        ))}
      </div>

      <ol className="uptime__legend">
        {roleRuns.toReversed().map((g) => (
          <li key={g.months[0].index}>
            <strong>{g.role!.org}</strong> {g.role!.title}, {g.months[0].label} to{" "}
            {g.role!.current ? "now" : g.months[g.months.length - 1].label} ({duration(g.months.length)})
          </li>
        ))}
      </ol>
    </figure>
  );
}
