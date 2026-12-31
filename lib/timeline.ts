import type { Role } from "./data";

/** Career months for the uptime strip: one entry per calendar month, from the first job to now. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type Month = { index: number; label: string; role: Role | null };
export type Run = { role: Role | null; months: Month[] };

/** Months since year 0, so ranges are simple integer spans. */
const monthIndex = (year: number, month: number) => year * 12 + month;
export const monthLabel = (index: number) => `${MONTHS[index % 12]} ${Math.floor(index / 12)}`;

/** "Feb 2026" → month index; "Present" → the month of `now`. */
export function parseMonth(text: string, now: Date): number | null {
  if (/present/i.test(text)) return monthIndex(now.getFullYear(), now.getMonth());
  const m = text.trim().match(/^([A-Z][a-z]{2})\w*\s+(\d{4})$/);
  const month = m ? MONTHS.indexOf(m[1]) : -1;
  return m && month >= 0 ? monthIndex(Number(m[2]), month) : null;
}

/** "Oct 2025 — Feb 2026" → [start, end] month indexes, or null if the period has no months. */
export function roleSpan(role: Role, now: Date): [number, number] | null {
  const [from, to] = role.period.split(/\s+[—–-]\s+/);
  const start = parseMonth(from, now);
  const end = to ? parseMonth(to, now) : start;
  return start !== null && end !== null && end >= start ? [start, end] : null;
}

/**
 * Every month from the first job to `now`. When two roles share a month (one ends as the next
 * begins), the month goes to the role that started later. Months between jobs have no role.
 */
export function careerMonths(journey: Role[], now = new Date()): Month[] {
  const spans = journey
    .filter((r) => !r.education)
    .map((role) => ({ role, span: roleSpan(role, now) }))
    .filter((s): s is { role: Role; span: [number, number] } => s.span !== null)
    .toSorted((a, b) => b.span[0] - a.span[0]); // latest start first, so it wins shared months

  if (!spans.length) return [];
  const first = Math.min(...spans.map((s) => s.span[0]));
  const last = Math.max(...spans.map((s) => s.span[1]));

  const months: Month[] = [];
  for (let i = first; i <= last; i++) {
    const owner = spans.find((s) => i >= s.span[0] && i <= s.span[1]);
    months.push({ index: i, label: monthLabel(i), role: owner?.role ?? null });
  }
  return months;
}

/** Splits months into consecutive runs with the same role. */
export function runs(months: Month[]): Run[] {
  const out: Run[] = [];
  for (const m of months) {
    const current = out[out.length - 1];
    if (current && current.role === m.role) current.months.push(m);
    else out.push({ role: m.role, months: [m] });
  }
  return out;
}

/** 51 → "4 yr 3 mo", 11 → "11 mo", 24 → "2 yr". */
export function duration(count: number): string {
  const years = Math.floor(count / 12);
  const months = count % 12;
  return [years && `${years} yr`, months && `${months} mo`].filter(Boolean).join(" ") || "0 mo";
}
