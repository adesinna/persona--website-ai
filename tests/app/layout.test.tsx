import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Atkinson_Hyperlegible_Next: (opts: { variable: string }) => ({ variable: `atkinson${opts.variable}`, className: "atkinson" }),
}));

const { default: RootLayout, metadata, viewport } = await import("@/app/layout");

describe("root layout", () => {
  it("sets the page title, description and social preview", () => {
    expect(metadata.title).toBe("Emmanuel Adesina, Site Reliability Engineer");
    expect(metadata.description).toContain("is a site reliability engineer at Google with 5 years");
    expect(metadata.openGraph).toMatchObject({ title: metadata.title, type: "website" });
    expect(viewport.themeColor).toBe("#ffffff");
  });

  it("renders an English document with one font family and the page", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>page content</p>
      </RootLayout>
    );
    expect(html).toBe('<html lang="en" class="atkinson--font-sans"><head></head><body><p>page content</p></body></html>');
  });

  it("uses no middle-dot joins in the social preview (design rule)", () => {
    expect(JSON.stringify(metadata)).not.toContain("·");
  });
});
