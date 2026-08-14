import { describe, expect, test } from "bun:test";
import { filterCommands } from "../src/commands";

describe("filterCommands", () => {
  test("returns the full palette for an empty query", () => {
    expect(filterCommands("").length).toBeGreaterThan(5);
  });

  test("finds an action by its intent", () => {
    expect(filterCommands("merge")[0]?.id).toBe("merge");
    expect(filterCommands("status runs")[0]?.id).toBe("checks");
    expect(filterCommands("branch order")[0]?.id).toBe("stack");
  });
});
