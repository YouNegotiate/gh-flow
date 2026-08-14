import { describe, expect, test } from "bun:test";
import { parseCLI } from "../src/cli";

describe("parseCLI", () => {
  test("parses repository and pull request context", () => {
    expect(parseCLI(["pr", "42", "--repo", "YouNegotiate/backend"])).toEqual({
      command: "tui",
      config: {
        repository: "YouNegotiate/backend",
        pullRequest: 42,
        demo: false,
        mouse: true,
      },
    });
  });

  test("supports a safe demo workspace", () => {
    expect(parseCLI(["--demo", "--no-mouse"])).toEqual({
      command: "tui",
      config: { demo: true, mouse: false },
    });
  });

  test("rejects unknown commands", () => {
    expect(() => parseCLI(["explode"])).toThrow("Unknown command");
  });
});
