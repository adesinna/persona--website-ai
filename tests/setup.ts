import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";

// Browser APIs that jsdom doesn't provide. Only installed in DOM test files.
if (typeof window !== "undefined") {
  const { cleanup } = await import("@testing-library/react");
  afterEach(() => cleanup());

  Element.prototype.scrollTo = vi.fn() as unknown as Element["scrollTo"];

  if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
  }
}
