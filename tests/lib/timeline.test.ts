import { describe, expect, it } from "vitest";
import type { Role } from "@/lib/data";
import { journey } from "@/lib/data";
import { careerMonths, duration, monthLabel, parseMonth, roleSpan, runs } from "@/lib/timeline";

const NOW = new Date(2026, 11, 15); // Dec 2026
const role = (period: string, extra: Partial<Role> = {}): Role => ({ title: "T", org: period, period, ...extra });
const ym = (y: number, m: number) => y * 12 + m;

describe("parseMonth", () => {
  it("reads month names and Present", () => {
    expect(parseMonth("Feb 2026", NOW)).toBe(ym(2026, 1));
    expect(parseMonth("September 2020", NOW)).toBe(ym(2020, 8));
    expect(parseMonth("Present", NOW)).toBe(ym(2026, 11));
    expect(parseMonth("2021", NOW)).toBeNull();
    expect(parseMonth("Foo 2021", NOW)).toBeNull();
  });
});

describe("roleSpan", () => {
  it("handles em dash, en dash and hyphen separators", () => {
    expect(roleSpan(role("Oct 2025 — Feb 2026"), NOW)).toEqual([ym(2025, 9), ym(2026, 1)]);
    expect(roleSpan(role("Oct 2025 – Feb 2026"), NOW)).toEqual([ym(2025, 9), ym(2026, 1)]);
    expect(roleSpan(role("Oct 2025 - Present"), NOW)).toEqual([ym(2025, 9), ym(2026, 11)]);
  });

  it("treats a single month as a one-month span and rejects years and reversed ranges", () => {
    expect(roleSpan(role("Mar 2024"), NOW)).toEqual([ym(2024, 2), ym(2024, 2)]);
    expect(roleSpan(role("2021"), NOW)).toBeNull();
    expect(roleSpan(role("Feb 2026 — Oct 2025"), NOW)).toBeNull();
  });
});

describe("careerMonths", () => {
  const a = role("Jan 2020 — Mar 2020");
  const b = role("Mar 2020 — May 2020"); // shares March with a
  const c = role("Aug 2020 — Present", { current: true });
  const edu = role("Jun 2019 — Dec 2019", { education: true });

  it("covers every month from the first job to now, skipping education", () => {
    const months = careerMonths([c, b, a, edu], new Date(2020, 8, 1)); // Sep 2020
    expect(months.map((m) => m.label)).toEqual([
      "Jan 2020", "Feb 2020", "Mar 2020", "Apr 2020", "May 2020", "Jun 2020", "Jul 2020", "Aug 2020", "Sep 2020",
    ]);
  });

  it("gives a shared month to the role that started later, and leaves gaps empty", () => {
    const months = careerMonths([a, b, c], new Date(2020, 8, 1));
    expect(months.map((m) => m.role)).toEqual([a, a, b, b, b, null, null, c, c]);
  });

  it("is empty with no datable roles", () => {
    expect(careerMonths([edu, role("2021")], NOW)).toEqual([]);
  });

  it("matches the real journey: 51 + 4 + 11 months with a 2-month gap", () => {
    const groups = runs(careerMonths(journey, NOW));
    expect(groups.map((g) => [g.role?.org ?? null, g.months.length])).toEqual([
      ["CostOptix (remote)", 51],
      [null, 2],
      ["TD Bank, Canada", 4],
      ["Google Canada", 11],
    ]);
  });
});

describe("runs", () => {
  it("groups consecutive months with the same role", () => {
    const x = role("Jan 2020 — Feb 2020");
    const months = careerMonths([x, role("Apr 2020 — Apr 2020")], NOW).slice(0, 4);
    expect(runs(months).map((r) => r.months.length)).toEqual([2, 1, 1]);
    expect(runs([])).toEqual([]);
  });
});

describe("duration and monthLabel", () => {
  it.each([
    [0, "0 mo"],
    [1, "1 mo"],
    [11, "11 mo"],
    [12, "1 yr"],
    [24, "2 yr"],
    [51, "4 yr 3 mo"],
    [66, "5 yr 6 mo"],
  ])("%i months → %s", (n, text) => expect(duration(n)).toBe(text));

  it("labels months", () => {
    expect(monthLabel(ym(2021, 4))).toBe("May 2021");
    expect(monthLabel(ym(2026, 11))).toBe("Dec 2026");
  });
});
