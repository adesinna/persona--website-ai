import { describe, expect, it } from "vitest";
import { certifications, focusAreas, journey, metrics, personal, profile, skills } from "@/lib/data";

const unique = (values: string[]) => new Set(values).size === values.length;
const isHttps = (url: string) => new URL(url).protocol === "https:";

describe("profile", () => {
  it("has every field filled in", () => {
    for (const [key, value] of Object.entries(profile)) expect(String(value), key).toMatch(/\S/);
  });

  it("has a whole, positive number of years of experience", () => {
    expect(Number.isInteger(profile.yearsExperience)).toBe(true);
    expect(profile.yearsExperience).toBeGreaterThan(0);
  });

  it("has a valid email and https profile links", () => {
    expect(profile.email).toMatch(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i);
    expect(isHttps(profile.github)).toBe(true);
    expect(new URL(profile.github).hostname).toBe("github.com");
    expect(isHttps(profile.linkedin)).toBe(true);
    expect(new URL(profile.linkedin).hostname).toMatch(/(^|\.)linkedin\.com$/);
  });
});

describe("metrics", () => {
  it("are finite numbers with matching decimals and unique labels", () => {
    for (const m of metrics) {
      expect(Number.isFinite(m.value)).toBe(true);
      expect(m.decimals).toBeGreaterThanOrEqual(0);
      // The animation counts up to value.toFixed(decimals), so it must not round the real figure.
      expect(Number(m.value.toFixed(m.decimals))).toBe(m.value);
      expect(m.label).toMatch(/\S/);
    }
    expect(unique(metrics.map((m) => m.label))).toBe(true);
  });
});

describe("journey", () => {
  it("has exactly one current role, listed first", () => {
    expect(journey.filter((r) => r.current)).toHaveLength(1);
    expect(journey[0].current).toBe(true);
  });

  it("has unique title + org pairs (used as React keys)", () => {
    expect(unique(journey.map((r) => r.title + r.org))).toBe(true);
  });

  it("gives every entry some content and a period", () => {
    for (const r of journey) {
      expect(r.period, r.title).toMatch(/\d{4}/);
      expect((r.points?.length ?? 0) + (r.summary ? 1 : 0), r.title).toBeGreaterThan(0);
    }
  });

  it("has balanced **bold** markers and unique bullet points per role", () => {
    for (const r of journey) {
      for (const p of r.points ?? []) expect((p.match(/\*\*/g) ?? []).length % 2, p).toBe(0);
      expect(unique(r.points ?? []), r.title).toBe(true);
      expect(unique(r.tags ?? []), r.title).toBe(true);
    }
  });

  it("marks only education entries as education", () => {
    const edu = journey.filter((r) => r.education);
    expect(edu.length).toBeGreaterThan(0);
    for (const r of edu) expect(r.current).toBeFalsy();
  });
});

describe("skills", () => {
  it("has unique groups and unique items within each group", () => {
    expect(unique(skills.map((s) => s.group))).toBe(true);
    for (const s of skills) {
      expect(s.items.length, s.group).toBeGreaterThan(0);
      expect(unique(s.items), s.group).toBe(true);
    }
  });
});

describe("certifications", () => {
  it("have unique badges and https Credly links", () => {
    expect(unique(certifications.map((c) => c.badge))).toBe(true);
    for (const c of certifications) {
      expect(["k8s", "gcp", "aws"]).toContain(c.kind);
      if (c.url) {
        expect(isHttps(c.url), c.name).toBe(true);
        expect(new URL(c.url).hostname, c.name).toBe("www.credly.com");
      }
    }
  });
});

describe("focus areas and personal interests", () => {
  it("avoids middle-dot joins in displayed strings (design rule)", () => {
    const text = JSON.stringify({ journey, skills, certifications, focusAreas });
    expect(text).not.toContain("·");
  });

  it("have unique titles, and each focus area shows a different metric", () => {
    expect(unique(focusAreas.map((f) => f.title))).toBe(true);
    for (const f of focusAreas) expect(metrics).toContain(f.metric);
    expect(new Set(focusAreas.map((f) => f.metric)).size).toBe(metrics.length);
    expect(unique(personal.interests.map((i) => i.title))).toBe(true);
    for (const i of personal.interests) expect(i.symbol && i.text).toBeTruthy();
    expect(personal.heritage).toMatch(/\S/);
    expect(personal.story).toMatch(/\S/);
  });
});
