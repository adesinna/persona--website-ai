import { describe, expect, it } from "vitest";
import { parseBold, stripBold } from "@/lib/rich-text";

describe("parseBold", () => {
  it("splits text into plain and bold segments", () => {
    expect(parseBold("Cut triage by **60%** with **AI agents**.")).toEqual([
      { text: "Cut triage by ", bold: false },
      { text: "60%", bold: true },
      { text: " with ", bold: false },
      { text: "AI agents", bold: true },
      { text: ".", bold: false },
    ]);
  });

  it("handles text with no bold, bold only, and an empty string", () => {
    expect(parseBold("plain")).toEqual([{ text: "plain", bold: false }]);
    expect(parseBold("**all bold**")).toEqual([{ text: "all bold", bold: true }]);
    expect(parseBold("")).toEqual([]);
  });

  it("leaves unmatched or empty markers as plain text", () => {
    expect(parseBold("a ** b")).toEqual([{ text: "a ** b", bold: false }]);
    expect(parseBold("a **** b")).toEqual([{ text: "a **** b", bold: false }]);
  });
});

describe("stripBold", () => {
  it("removes the markers and keeps the words", () => {
    expect(stripBold("**Built** the new **payment service** on GKE")).toBe("Built the new payment service on GKE");
  });
});
