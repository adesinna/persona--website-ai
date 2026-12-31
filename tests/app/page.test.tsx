// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { certifications, focusAreas, journey, metrics, personal, profile, skills } from "@/lib/data";
import { installIntersectionObserver } from "../observers";

// next/image needs Next's image loader; a plain <img> is enough to check what the page asks for.
vi.mock("next/image", () => ({
  default: ({ src, alt, priority, fill, ...rest }: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src as string} alt={alt as string} data-priority={String(!!priority)} data-fill={String(!!fill)} {...rest} />
  ),
}));

async function renderHome() {
  const { default: Home } = await import("@/app/page");
  return render(<Home />);
}
const section = (id: string) => document.getElementById(id)!;
const plain = (s: string) => s.replace(/\*\*/g, "");

beforeEach(() => {
  installIntersectionObserver();
  vi.resetModules();
});

describe("home page", () => {
  it("renders the hero with the current role and profile links", async () => {
    await renderHome();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^I keep production\s*reliable, secure & fast\s*at Google scale\.$/); // lines are split by <br>
    expect(document.querySelector(".hero__status")).toHaveTextContent(`${profile.role} at ${profile.company}`);

    const hero = document.querySelector<HTMLElement>(".hero__cta")!;
    expect(within(hero).getByRole("link", { name: /View my journey/ })).toHaveAttribute("href", "#journey");
    expect(within(hero).getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", profile.github);
    expect(within(hero).getByRole("link", { name: /LinkedIn/ })).toHaveAttribute("href", profile.linkedin);
  });

  it("shows the profile photo found in /public", async () => {
    await renderHome();
    const photo = screen.getByRole("img", { name: `Portrait of ${profile.name}` });
    expect(photo.getAttribute("src")).toMatch(/^\/profile\.(jpe?g|png|webp)$/);
    expect(photo).toHaveAttribute("data-priority", "true");
  });

  it("falls back to initials when there is no photo", async () => {
    vi.doMock("node:fs", async (orig) => {
      const fs = await orig<typeof import("node:fs")>();
      return { ...fs, default: { ...fs, existsSync: () => false }, existsSync: () => false };
    });
    await renderHome();
    expect(screen.queryByRole("img", { name: /Portrait/ })).not.toBeInTheDocument();
    expect(document.querySelector(".portrait__initials")).toHaveTextContent("EA");
    vi.doUnmock("node:fs");
  });

  it("renders every metric with its animation target", async () => {
    await renderHome();
    const tiles = document.querySelectorAll(".metric");
    expect(tiles).toHaveLength(metrics.length);
    metrics.forEach((m, i) => {
      const count = tiles[i].querySelector("[data-count]")!;
      expect(count).toHaveAttribute("data-count", String(m.value));
      expect(count).toHaveAttribute("data-decimals", String(m.decimals));
      expect(tiles[i]).toHaveTextContent(`${m.value.toFixed(m.decimals)}${m.suffix}${m.label}`);
    });
  });

  it("renders the focus areas and personal interests in About", async () => {
    await renderHome();
    const about = within(section("about"));
    for (const f of focusAreas) {
      expect(about.getByRole("heading", { name: f.title })).toBeInTheDocument();
      expect(about.getByText(f.text)).toBeInTheDocument();
    }
    expect(about.getByText(personal.story)).toBeInTheDocument();
    for (const i of personal.interests) {
      expect(about.getByRole("heading", { name: i.title })).toBeInTheDocument();
      expect(about.getByText(i.text)).toBeInTheDocument();
    }
  });

  it("renders every role in the journey, in order, with bold highlights", async () => {
    await renderHome();
    const items = section("journey").querySelectorAll(".tl");
    expect(items).toHaveLength(journey.length);

    journey.forEach((r, i) => {
      const item = within(items[i] as HTMLElement);
      expect(item.getByRole("heading", { name: r.title })).toBeInTheDocument();
      expect(item.getByText(r.org)).toBeInTheDocument();
      expect(item.getByText(r.period)).toBeInTheDocument();
      expect(!!item.queryByText("Current")).toBe(!!r.current);
      expect(items[i].querySelector(".tl__marker--edu")).toSatisfy((m: Element | null) => !!m === !!r.education);

      const bullets = [...items[i].querySelectorAll("li")].map((li) => li.textContent);
      expect(bullets).toEqual((r.points ?? []).map(plain));
      for (const bold of (r.points ?? []).flatMap((p) => [...p.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]))) {
        expect(item.getByText(bold).tagName).toBe("STRONG");
      }
      if (r.summary) expect(item.getByText(r.summary)).toBeInTheDocument();
      for (const tag of r.tags ?? []) expect(item.getByText(tag)).toBeInTheDocument();
    });
  });

  it("renders every skill group and item", async () => {
    await renderHome();
    const skillsSection = within(section("skills"));
    for (const s of skills) {
      const group = skillsSection.getByRole("heading", { name: s.group }).closest(".skill") as HTMLElement;
      expect([...group.querySelectorAll(".chips span")].map((c) => c.textContent)).toEqual(s.items);
    }
  });

  it("links every certification to its credential in a new tab", async () => {
    await renderHome();
    for (const c of certifications) {
      const link = screen.getByRole("link", { name: `${c.name}: view credential (opens in a new tab)` });
      expect(link).toHaveAttribute("href", c.url ?? profile.linkedin);
      expect(link).toHaveTextContent(c.badge);
      expect(link).toHaveTextContent(c.issuer);
      expect(link.querySelector(`.cert__badge--${c.kind}`)).not.toBeNull();
    }
  });

  it("renders contact details and the link that opens Rick", async () => {
    await renderHome();
    const contact = within(section("contact"));
    expect(contact.getByRole("link", { name: profile.email })).toHaveAttribute("href", `mailto:${profile.email}`);
    expect(contact.getByRole("link", { name: "Ask Rick, my AI assistant" })).toHaveAttribute("href", "#ask-rick");
    expect(contact.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", profile.github);
    expect(contact.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute("href", profile.linkedin);
    expect(contact.getByText(profile.location)).toBeInTheDocument();
  });

  it("opens every external link safely in a new tab", async () => {
    await renderHome();
    const external = [...document.querySelectorAll<HTMLAnchorElement>("a[href^='http']")];
    expect(external.length).toBeGreaterThan(0);
    for (const a of external) {
      expect(a, a.href).toHaveAttribute("target", "_blank");
      expect(a, a.href).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("has a nav link for every section it points to", async () => {
    await renderHome();
    for (const a of document.querySelectorAll<HTMLAnchorElement>("a[href^='#']")) {
      const id = a.getAttribute("href")!.slice(1);
      if (id === "ask-rick") continue; // handled by the chat widget, not an element
      expect(document.getElementById(id), a.getAttribute("href")!).not.toBeNull();
    }
  });

  it("is always prerendered, so the photo check runs at build time (N6)", async () => {
    const page = await import("@/app/page");
    expect(page.dynamic).toBe("force-static");
  });

  it("states years of experience from lib/data.ts", async () => {
    await renderHome();
    expect(document.querySelector(".hero__lead")).toHaveTextContent(/an SRE with \w+ years across/);
    expect(document.querySelector(".badge--bl .badge__dot")).toHaveTextContent(`${profile.yearsExperience}y`);
    expect(document.querySelector(".terminal__body")).toHaveTextContent(`${profile.yearsExperience}y`);
  });

  it("includes the nav, the chat widget and a footer with this year", async () => {
    await renderHome();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chat with Rick Sanchez" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent(`© ${new Date().getFullYear()} ${profile.name}`);
  });
});
