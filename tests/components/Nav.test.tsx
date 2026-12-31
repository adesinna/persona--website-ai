// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import Nav from "@/components/Nav";
import { installIntersectionObserver } from "../observers";

let io: ReturnType<typeof installIntersectionObserver>;

function renderWithSections() {
  return render(
    <>
      <Nav />
      <main>
        {["about", "journey", "skills", "credentials", "contact"].map((id) => (
          <section key={id} id={id} />
        ))}
      </main>
    </>
  );
}
const header = () => screen.getByRole("banner");

beforeEach(() => {
  io = installIntersectionObserver();
  window.scrollY = 0;
});

describe("Nav", () => {
  it("links to every section and to contact", () => {
    renderWithSections();
    const links = screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["EAEmmanuel Adesina", "#top"], // logo initials + name
      ["About", "#about"],
      ["Journey", "#journey"],
      ["Skills", "#skills"],
      ["Credentials", "#credentials"],
      ["Get in touch", "#contact"],
    ]);
  });

  it("toggles the mobile menu and closes it when a link is clicked", async () => {
    const user = userEvent.setup();
    renderWithSections();
    const toggle = screen.getByRole("button", { name: "Toggle menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(header()).toHaveClass("menu-open");
    expect(screen.getByRole("navigation", { name: "Primary" })).toHaveClass("is-open");

    await user.click(screen.getByRole("link", { name: "Skills" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(header()).not.toHaveClass("menu-open");

    await user.click(toggle);
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("gets a shadow once the page scrolls past 12px", () => {
    renderWithSections();
    expect(header()).not.toHaveClass("is-scrolled");
    act(() => {
      window.scrollY = 13;
      fireEvent.scroll(window);
    });
    expect(header()).toHaveClass("is-scrolled");
    act(() => {
      window.scrollY = 5;
      fireEvent.scroll(window);
    });
    expect(header()).not.toHaveClass("is-scrolled");
  });

  it("starts scrolled when the page loads part-way down", () => {
    window.scrollY = 400;
    renderWithSections();
    expect(header()).toHaveClass("is-scrolled");
  });

  it("highlights the section in view", () => {
    renderWithSections();
    expect(screen.getByRole("link", { name: "Journey" })).not.toHaveClass("is-active");
    act(() => io.intersect(document.getElementById("journey")!));
    expect(screen.getByRole("link", { name: "Journey" })).toHaveClass("is-active");

    act(() => io.intersect(document.getElementById("about")!, false));
    expect(screen.getByRole("link", { name: "Journey" })).toHaveClass("is-active");

    act(() => io.intersect(document.getElementById("skills")!));
    expect(screen.getByRole("link", { name: "Skills" })).toHaveClass("is-active");
    expect(screen.getByRole("link", { name: "Journey" })).not.toHaveClass("is-active");
  });

  it("stops listening when it unmounts", () => {
    const { unmount } = renderWithSections();
    const [observer] = io.observers;
    expect(observer.targets.size).toBe(5);
    unmount();
    expect(observer.disconnect).toHaveBeenCalled();
  });
});
