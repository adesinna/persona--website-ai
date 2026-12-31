// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MotionEffects from "@/components/MotionEffects";
import { installIntersectionObserver } from "../observers";

let io: ReturnType<typeof installIntersectionObserver>;
let frames: FrameRequestCallback[];

function setReducedMotion(reduce: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) => ({ matches: reduce && query === "(prefers-reduced-motion: reduce)", media: query }) as MediaQueryList
  );
}

function renderPage() {
  const utils = render(
    <>
      <div className="reveal" data-testid="a" />
      <div className="reveal" data-testid="b" />
      <span data-count="99.9" data-decimals="1" data-testid="uptime">99.9</span>
      <span data-count="60" data-testid="triage">60</span>
      <MotionEffects />
    </>
  );
  return { ...utils, el: (id: string) => utils.getByTestId(id) };
}

/** Runs queued animation frames at the given time. */
function runFrames(now: number) {
  const queued = frames;
  frames = [];
  act(() => queued.forEach((cb) => cb(now)));
}

beforeEach(() => {
  io = installIntersectionObserver();
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.spyOn(performance, "now").mockReturnValue(1000);
});

describe("MotionEffects", () => {
  it("renders nothing itself", () => {
    setReducedMotion(false);
    const { container } = render(<MotionEffects />);
    expect(container).toBeEmptyDOMElement();
  });

  it("reveals elements as they scroll into view, with a staggered delay", () => {
    setReducedMotion(false);
    const { el } = renderPage();
    expect(el("a")).not.toHaveClass("is-visible");

    const [reveal] = io.observers;
    act(() =>
      reveal.callback(
        [
          { target: el("a"), isIntersecting: true },
          { target: el("b"), isIntersecting: true },
        ] as unknown as IntersectionObserverEntry[],
        reveal as unknown as IntersectionObserver
      )
    );
    expect(el("a")).toHaveClass("is-visible");
    expect(el("b")).toHaveClass("is-visible");
    expect(el("a").style.transitionDelay).toBe("0ms");
    expect(el("b").style.transitionDelay).toBe("70ms");
    expect(reveal.unobserve).toHaveBeenCalledWith(el("a"));
  });

  it("leaves elements hidden until they actually intersect", () => {
    setReducedMotion(false);
    const { el } = renderPage();
    act(() => io.intersect(el("a"), false));
    expect(el("a")).not.toHaveClass("is-visible");
  });

  it("counts numbers up from zero to their value, keeping the decimals", () => {
    setReducedMotion(false);
    const { el } = renderPage();
    act(() => io.intersect(el("uptime")));
    act(() => io.intersect(el("triage")));

    runFrames(1000);
    expect(el("uptime")).toHaveTextContent("0.0");
    expect(el("triage")).toHaveTextContent("0");

    runFrames(1800); // half-way through the 1.6s animation, eased
    const mid = parseFloat(el("uptime").textContent!);
    expect(mid).toBeGreaterThan(50);
    expect(mid).toBeLessThan(99.9);

    runFrames(2600);
    expect(el("uptime")).toHaveTextContent("99.9");
    expect(el("triage")).toHaveTextContent("60");
    expect(frames).toHaveLength(0); // animation stopped
  });

  it("shows everything at once when the visitor prefers reduced motion", () => {
    setReducedMotion(true);
    const { el } = renderPage();
    expect(el("a")).toHaveClass("is-visible");
    expect(el("b")).toHaveClass("is-visible");
    expect(io.observers[0].observe).not.toHaveBeenCalled();

    act(() => io.intersect(el("uptime")));
    expect(el("uptime")).toHaveTextContent("99.9");
    expect(frames).toHaveLength(0);
  });

  it("disconnects its observers when it unmounts", () => {
    setReducedMotion(false);
    const { unmount } = renderPage();
    unmount();
    for (const o of io.observers) expect(o.disconnect).toHaveBeenCalled();
  });
});
