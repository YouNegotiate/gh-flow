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

  test("labels remote reads and writes before execution", () => {
    expect(filterCommands("merge")[0]?.intent).toBe("write");
    expect(filterCommands("status runs")[0]?.intent).toBe("read");
    expect(filterCommands("keyboard help")[0]?.intent).toBe("local");
    expect(filterCommands("approve pull request")[0]?.intent).toBe("write");
    expect(filterCommands("request changes")[0]?.intent).toBe("write");
    expect(filterCommands("leave review comment")[0]?.intent).toBe("write");
  });
});
