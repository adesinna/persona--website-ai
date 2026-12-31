// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { certifications, focusAreas, journey, personal, profile, skills } from "@/lib/data";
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
const section = (id: string) => within(document.getElementById(id)!);
const plain = (s: string) => s.replace(/\*\*/g, "");

beforeEach(() => {
  installIntersectionObserver();
  vi.resetModules();
});

describe("home page", () => {
  it("opens with the name, current role and two ways to get in touch", async () => {
    await renderHome();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(profile.name);
    expect(document.querySelector(".intro__role")).toHaveTextContent(`${profile.role} at ${profile.company}, Toronto`);
    expect(screen.getByRole("link", { name: "Email me" })).toHaveAttribute("href", `mailto:${profile.email}`);
    expect(screen.getByRole("link", { name: "Ask Rick about my work" })).toHaveAttribute("href", "#ask-rick");
  });

  it("states years of experience from lib/data.ts", async () => {
    await renderHome();
    expect(document.querySelector(".intro__lead")).toHaveTextContent(/^For five years I've kept production running/);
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
    expect(document.querySelector(".intro__initials")).toHaveTextContent("EA");
    vi.doUnmock("node:fs");
  });

  it("shows the career uptime strip under the intro", async () => {
    await renderHome();
    expect(screen.getByRole("heading", { name: /in production$/ })).toBeInTheDocument();
    expect(document.querySelector(".intro .uptime__strip")).not.toBeNull();
  });

  it("lists each area of work with the result it is known for", async () => {
    await renderHome();
    const rows = document.querySelectorAll("#impact .system");
    expect(rows).toHaveLength(focusAreas.length);
    focusAreas.forEach((f, i) => {
      const row = within(rows[i] as HTMLElement);
      expect(row.getByRole("heading", { name: f.title })).toBeInTheDocument();
      expect(row.getByText(f.text)).toBeInTheDocument();
      expect(row.getByText(`${f.metric.value.toFixed(f.metric.decimals)}${f.metric.suffix}`)).toBeInTheDocument();
      expect(row.getByText(f.metric.label)).toBeInTheDocument();
    });
  });

  it("renders every role in the work history, in order, with bold highlights", async () => {
    await renderHome();
    const items = document.querySelectorAll("#work .role");
    expect(items).toHaveLength(journey.length);

    journey.forEach((r, i) => {
      const el = items[i] as HTMLElement;
      const item = within(el);
      expect(item.getByRole("heading", { name: r.title })).toBeInTheDocument();
      expect(item.getByText(r.org)).toBeInTheDocument();
      expect(el.querySelector(".role__period")).toHaveTextContent(r.period);
      expect(!!item.queryByText("Current")).toBe(!!r.current);
      expect(el.classList.contains("role--edu")).toBe(!!r.education);

      const bullets = [...el.querySelectorAll(".role__points li")].map((li) => li.textContent);
      expect(bullets).toEqual((r.points ?? []).map(plain));
      for (const bold of (r.points ?? []).flatMap((p) => [...p.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]))) {
        expect(item.getByText(bold).tagName).toBe("STRONG");
      }
      if (r.summary) expect(item.getByText(r.summary)).toBeInTheDocument();
      if (r.tags) expect(item.getByText(r.tags.join(", "))).toBeInTheDocument();
    });
  });

  it("lists every skill group and item", async () => {
    await renderHome();
    const terms = [...document.querySelectorAll("#skills dt")].map((d) => d.textContent);
    const values = [...document.querySelectorAll("#skills dd")].map((d) => d.textContent);
    expect(terms).toEqual(skills.map((s) => s.group));
    expect(values).toEqual(skills.map((s) => s.items.join(", ")));
  });

  it("links every certification to its credential in a new tab", async () => {
    await renderHome();
    for (const c of certifications) {
      const link = screen.getByRole("link", { name: `${c.name}: view credential (opens in a new tab)` });
      expect(link).toHaveAttribute("href", c.url ?? profile.linkedin);
      expect(link).toHaveTextContent("Verify");
      const row = link.closest(".cert") as HTMLElement;
      expect(row).toHaveTextContent(c.badge);
      expect(within(row).getByRole("heading", { name: c.name })).toBeInTheDocument();
      expect(within(row).getByText(c.issuer)).toBeInTheDocument();
    }
  });

  it("tells his story and lists his interests in About", async () => {
    await renderHome();
    const about = section("about");
    expect(about.getByText(personal.story)).toBeInTheDocument();
    for (const i of personal.interests) {
      expect(about.getByRole("heading", { name: i.title })).toBeInTheDocument();
      expect(about.getByText(i.text)).toBeInTheDocument();
    }
  });

  it("renders contact details and the link that opens Rick", async () => {
    await renderHome();
    const contact = section("contact");
    expect(contact.getByRole("link", { name: profile.email })).toHaveAttribute("href", `mailto:${profile.email}`);
    expect(contact.getByRole("link", { name: "Ask Rick, my AI assistant" })).toHaveAttribute("href", "#ask-rick");
    expect(contact.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", profile.github);
    expect(contact.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute("href", profile.linkedin);
    expect(contact.getByText(`Based in ${profile.location}`)).toBeInTheDocument();
  });

  it("names every section with a heading", async () => {
    await renderHome();
    for (const [id, title] of [
      ["impact", "What I keep running"],
      ["work", "Work history"],
      ["skills", "Skills"],
      ["certifications", "Certifications"],
      ["about", "About"],
      ["contact", "Get in touch"],
    ]) {
      expect(screen.getByRole("region", { name: title })).toHaveAttribute("id", id);
    }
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

  it("has a target for every in-page link", async () => {
    await renderHome();
    for (const a of document.querySelectorAll<HTMLAnchorElement>("a[href^='#']")) {
      const id = a.getAttribute("href")!.slice(1);
      if (id === "ask-rick") continue; // handled by the chat widget, not an element
      expect(document.getElementById(id), a.getAttribute("href")!).not.toBeNull();
    }
  });

  it("is always prerendered, so the photo check runs at build time", async () => {
    const page = await import("@/app/page");
    expect(page.dynamic).toBe("force-static");
  });

  it("includes the nav, the chat widget and a footer with this year", async () => {
    await renderHome();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chat with Rick Sanchez" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent(`© ${new Date().getFullYear()} ${profile.name}`);
  });
});
