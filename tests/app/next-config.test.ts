import { afterEach, describe, expect, it, vi } from "vitest";

async function loadConfig(env: "production" | "development") {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", env);
  return (await import("@/next.config")).default;
}
async function headers(env: "production" | "development") {
  const rules = await (await loadConfig(env)).headers!();
  expect(rules).toHaveLength(1);
  expect(rules[0].source).toBe("/:path*");
  return Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
}
const directives = (csp: string) => Object.fromEntries(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

afterEach(() => vi.unstubAllEnvs());

describe("next.config", () => {
  it("builds a standalone server for the Docker image", async () => {
    const config = await loadConfig("production");
    expect(config.output).toBe("standalone");
    expect(config.poweredByHeader).toBe(false);
  });

  it("sends the security headers on every path", async () => {
    expect(await headers("production")).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Strict-Transport-Security": "max-age=31536000",
    });
  });

  it("has a production CSP that only allows the site's own origin (M2)", async () => {
    const csp = directives((await headers("production"))["Content-Security-Policy"]);
    expect(csp).toEqual({
      "default-src": ["'self'"],
      "script-src": ["'self'", "'unsafe-inline'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "img-src": ["'self'", "data:", "blob:"],
      "font-src": ["'self'"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
    });
    for (const sources of Object.values(csp)) for (const s of sources) expect(s).not.toMatch(/^https?:|\*/);
  });

  it("relaxes the CSP only as far as hot reloading needs in development", async () => {
    const csp = directives((await headers("development"))["Content-Security-Policy"]);
    expect(csp["script-src"]).toContain("'unsafe-eval'");
    expect(csp["connect-src"]).toEqual(["'self'", "ws:", "wss:"]);
  });
});
