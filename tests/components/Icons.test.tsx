// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GitHubIcon, LinkedInIcon, MailIcon } from "@/components/Icons";

describe("Icons", () => {
  it.each([
    ["GitHub", GitHubIcon],
    ["LinkedIn", LinkedInIcon],
    ["Mail", MailIcon],
  ])("%s renders a decorative svg", (_, Icon) => {
    const { container } = render(<Icon />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.childElementCount).toBeGreaterThan(0);
  });
});
