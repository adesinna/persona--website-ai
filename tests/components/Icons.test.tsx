// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArrowIcon, FocusIcon, GitHubIcon, LinkedInIcon, MailIcon, PinIcon } from "@/components/Icons";
import { focusAreas } from "@/lib/data";

describe("Icons", () => {
  it.each([
    ["GitHub", GitHubIcon],
    ["LinkedIn", LinkedInIcon],
    ["Arrow", ArrowIcon],
    ["Mail", MailIcon],
    ["Pin", PinIcon],
  ])("%s renders a decorative svg", (_, Icon) => {
    const { container } = render(<Icon />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.childElementCount).toBeGreaterThan(0);
  });

  it("has a distinct icon for every focus area", () => {
    const shapes = focusAreas.map((f) => {
      const { container } = render(<FocusIcon name={f.icon} />);
      const svg = container.querySelector("svg");
      expect(svg, f.icon).toHaveAttribute("aria-hidden", "true");
      return svg!.innerHTML;
    });
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});
