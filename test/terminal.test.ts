import { describe, expect, test } from "bun:test";
import { requestFullRepaint } from "../src/terminal";

describe("requestFullRepaint", () => {
  test("marks the next frame for a complete render", () => {
    const events: string[] = [];
    const renderer = {
      isDestroyed: false,
      on: () => undefined,
      off: () => undefined,
      requestRender: () => events.push("render"),
      forceFullRepaintRequested: false,
    };

    requestFullRepaint(renderer as never);

    expect(renderer.forceFullRepaintRequested).toBeTrue();
    expect(events).toEqual(["render"]);
  });

  test("does not touch a destroyed renderer", () => {
    const events: string[] = [];
    const renderer = {
      isDestroyed: true,
      on: () => undefined,
      off: () => undefined,
      requestRender: () => events.push("render"),
      forceFullRepaintRequested: false,
    };

    requestFullRepaint(renderer as never);

    expect(renderer.forceFullRepaintRequested).toBeFalse();
    expect(events).toEqual([]);
  });
});
