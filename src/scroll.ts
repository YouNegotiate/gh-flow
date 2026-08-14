import type { ScrollBoxRenderable } from "@opentui/core";

export type ScrollKey =
  | "j"
  | "k"
  | "up"
  | "down"
  | "pageup"
  | "pagedown"
  | "home"
  | "end";

type ScrollViewport = Pick<
  ScrollBoxRenderable,
  "scrollBy" | "scrollHeight" | "scrollTo" | "scrollTop" | "viewport"
>;

type ScrollViewportSource =
  | ScrollViewport
  | undefined
  | (() => ScrollViewport | undefined);

export function scrollViewport(
  viewport: ScrollViewport | undefined,
  key: string,
): boolean {
  if (!viewport) return false;

  switch (key as ScrollKey) {
    case "j":
    case "down":
      viewport.scrollBy(1);
      return true;
    case "k":
    case "up":
      viewport.scrollBy(-1);
      return true;
    case "pagedown":
      viewport.scrollBy(1, "viewport");
      return true;
    case "pageup":
      viewport.scrollBy(-1, "viewport");
      return true;
    case "home":
      viewport.scrollTo(0);
      return true;
    case "end":
      viewport.scrollTo(viewport.scrollHeight);
      return true;
    default:
      return false;
  }
}

export function revealScrollIndex(
  viewportSource: ScrollViewportSource,
  index: number,
  itemHeight: number,
  schedule: (callback: () => void) => void = scheduleAfterLayout,
): void {
  const reveal = (): boolean => {
    const viewport =
      typeof viewportSource === "function" ? viewportSource() : viewportSource;
    if (!viewport || viewport.viewport.height <= 0) return false;

    const height = Math.max(1, viewport.viewport.height);
    const rowHeight = Math.max(1, itemHeight);
    const itemTop = Math.max(0, index) * rowHeight;
    const itemBottom = itemTop + rowHeight;
    const visibleTop = viewport.scrollTop;
    const visibleBottom = visibleTop + height;

    if (itemTop < visibleTop) viewport.scrollTo(itemTop);
    else if (itemBottom > visibleBottom) viewport.scrollTo(itemBottom - height);
    return true;
  };

  // Selection changes use the already-laid-out viewport immediately. Only
  // defer when Solid has not assigned the scrollbox ref or dimensions yet.
  if (!reveal()) schedule(() => void reveal());
}

function scheduleAfterLayout(callback: () => void): void {
  const requestFrame = (
    globalThis as typeof globalThis & {
      requestAnimationFrame?: (callback: () => void) => number;
    }
  ).requestAnimationFrame;

  if (requestFrame) requestFrame(callback);
  else setTimeout(callback, 32);
}
