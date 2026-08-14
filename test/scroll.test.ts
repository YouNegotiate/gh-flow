import { describe, expect, test } from "bun:test";
import { revealScrollIndex, scrollViewport } from "../src/scroll";

function fakeViewport() {
  const calls: unknown[][] = [];
  return {
    calls,
    viewport: {
      scrollHeight: 120,
      scrollTop: 0,
      viewport: { height: 5 },
      scrollBy: (...args: unknown[]) => calls.push(["by", ...args]),
      scrollTo: (...args: unknown[]) => calls.push(["to", ...args]),
    },
  };
}

describe("scrollViewport", () => {
  test("maps line, page, and boundary keys to explicit viewport movement", () => {
    const { calls, viewport } = fakeViewport();

    expect(scrollViewport(viewport as never, "down")).toBeTrue();
    expect(scrollViewport(viewport as never, "pageup")).toBeTrue();
    expect(scrollViewport(viewport as never, "home")).toBeTrue();
    expect(scrollViewport(viewport as never, "end")).toBeTrue();
    expect(scrollViewport(viewport as never, "x")).toBeFalse();
    expect(calls).toEqual([
      ["by", 1],
      ["by", -1, "viewport"],
      ["to", 0],
      ["to", 120],
    ]);
  });
});

describe("revealScrollIndex", () => {
  test("moves only enough to reveal a row below the viewport", () => {
    const { calls, viewport } = fakeViewport();
    let scheduled: (() => void) | undefined;

    revealScrollIndex(viewport as never, 7, 2, (callback) => {
      scheduled = callback;
    });
    expect(calls).toEqual([["to", 11]]);
    expect(scheduled).toBeUndefined();
  });

  test("waits for a scrollbox ref created during layout", () => {
    const { calls, viewport } = fakeViewport();
    let mounted: typeof viewport | undefined;
    let scheduled: (() => void) | undefined;

    revealScrollIndex(
      () => mounted as never,
      11,
      1,
      (callback) => (scheduled = callback),
    );

    expect(calls).toEqual([]);
    mounted = viewport;
    scheduled?.();
    expect(calls).toEqual([["to", 7]]);
  });
});
