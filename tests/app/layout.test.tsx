import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => {
  const font = (name: string) => (opts: { variable: string }) => ({ variable: `${name}${opts.variable}`, className: name });
  return { Inter: font("inter"), Instrument_Serif: font("serif"), JetBrains_Mono: font("mono") };
});

const { default: RootLayout, metadata, viewport } = await import("@/app/layout");

describe("root layout", () => {
  it("sets the page title, description and social preview", () => {
    expect(metadata.title).toBe("Emmanuel Adesina · Site Reliability Engineer");
    expect(metadata.description).toContain("Site Reliability Engineer at Google");
    expect(metadata.openGraph).toMatchObject({ title: metadata.title, type: "website" });
    expect(viewport.themeColor).toBe("#ffffff");
  });

  it("renders an English document with the font variables, background and children", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>page content</p>
      </RootLayout>
    );
    expect(html).toMatch(/^<html lang="en" class="inter--font-sans serif--font-serif mono--font-mono">/);
    expect(html).toContain('<div class="bg-grid" aria-hidden="true"></div>');
    expect(html).toContain("<p>page content</p>");
    // Without JavaScript, scroll-reveal content must still be visible.
    expect(html).toContain("<noscript><style>.reveal{opacity:1!important;transform:none!important}</style></noscript>");
  });
});
