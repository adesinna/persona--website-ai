import { vi } from "vitest";

/** A controllable IntersectionObserver: tests call `intersect(el)` to scroll an element into view. */
export function installIntersectionObserver() {
  const observers: FakeObserver[] = [];

  class FakeObserver {
    targets = new Set<Element>();
    constructor(
      public callback: IntersectionObserverCallback,
      public options?: IntersectionObserverInit
    ) {
      observers.push(this);
    }
    observe = vi.fn((el: Element) => void this.targets.add(el));
    unobserve = vi.fn((el: Element) => void this.targets.delete(el));
    disconnect = vi.fn(() => this.targets.clear());
    takeRecords = () => [];
  }

  vi.stubGlobal("IntersectionObserver", FakeObserver);

  const intersect = (el: Element, isIntersecting = true) => {
    for (const o of observers) {
      if (o.targets.has(el)) {
        o.callback([{ target: el, isIntersecting } as IntersectionObserverEntry], o as unknown as IntersectionObserver);
      }
    }
  };
  return { observers, intersect };
}
