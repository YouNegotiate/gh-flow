import { describe, expect, test } from "bun:test";
import { initialWorkspaceState } from "../src/workspace-state";

describe("initialWorkspaceState", () => {
  test("startup contains no placeholder workspace", () => {
    const state = initialWorkspaceState({
      repository: "YouNegotiate/gh-flow",
    });

    expect(state.status).toBe("loading");
    expect(state.phase).toBe("repository");
    expect(state.workspace).toBeUndefined();
    expect(state.repository).toBe("YouNegotiate/gh-flow");
  });
});
