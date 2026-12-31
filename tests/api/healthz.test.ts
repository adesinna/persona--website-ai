import { describe, expect, it } from "vitest";
import * as healthz from "@/app/healthz/route";

describe("/healthz", () => {
  it("answers ok as plain text", async () => {
    const res = healthz.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/plain");
    expect(await res.text()).toBe("ok\n");
  });

  it("is static, so it never depends on the AI providers", () => {
    expect(healthz.dynamic).toBe("force-static");
  });
});
