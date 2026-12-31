// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Uptime, { shortOrg } from "@/components/Uptime";

const NOW = new Date(2026, 11, 15); // Dec 2026

describe("Uptime strip", () => {
  it("draws one bar per month since the first job, labelled with month and employer", () => {
    const { container } = render(<Uptime now={NOW} />);
    const bars = container.querySelectorAll(".uptime__bar");
    expect(bars).toHaveLength(68); // May 2021 to Dec 2026
    expect(bars[0]).toHaveAttribute("data-label", "May 2021: CostOptix (remote)");
    expect(bars[51]).toHaveAttribute("data-label", "Aug 2025"); // between roles
    expect(bars[67]).toHaveAttribute("data-label", "Dec 2026: Google Canada");
  });

  it("states time in production and the range", () => {
    render(<Uptime now={NOW} />);
    expect(screen.getByRole("heading", { name: "5 yr 6 mo in production" })).toBeInTheDocument();
    expect(screen.getByText("One bar per month, May 2021 to Dec 2026")).toBeInTheDocument();
  });

  it("marks the gap and the current role, and keeps the bars out of the accessibility tree", () => {
    const { container } = render(<Uptime now={NOW} />);
    const strip = container.querySelector(".uptime__strip")!;
    expect(strip).toHaveAttribute("aria-hidden", "true");
    expect(strip.querySelectorAll(".uptime__run--gap .uptime__bar")).toHaveLength(2);
    expect(strip.querySelectorAll(".uptime__run--current .uptime__bar")).toHaveLength(11);
    expect([...strip.querySelectorAll(".uptime__label")].map((l) => l.textContent)).toEqual(["CostOptix", "TD Bank", "Google Canada"]);
  });

  it("gives screen readers the same facts as a list, most recent first", () => {
    render(<Uptime now={NOW} />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual([
      "Google Canada Site Reliability Engineer, Feb 2026 to now (11 mo)",
      "TD Bank, Canada IT Ops Engineer / Cloud Engineer, Oct 2025 to Jan 2026 (4 mo)",
      "CostOptix (remote) Site Reliability Engineer / DevOps Engineer, May 2021 to Jul 2025 (4 yr 3 mo)",
    ]);
  });

  it("shortens employer names for the labels", () => {
    expect(shortOrg("TD Bank, Canada")).toBe("TD Bank");
    expect(shortOrg("CostOptix (remote)")).toBe("CostOptix");
    expect(shortOrg("Google")).toBe("Google");
  });
});
