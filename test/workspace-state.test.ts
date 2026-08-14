import { describe, expect, test } from "bun:test";
import { initialWorkspaceState } from "../src/workspace-state";

describe("initialWorkspaceState", () => {
  test("live startup never contains demo data", () => {
    const state = initialWorkspaceState({
      demo: false,
      repository: "YouNegotiate/gh-flow",
      pullRequest: undefined,
    });

    expect(state.status).toBe("loading");
    expect(state.phase).toBe("repository");
    expect(state.workspace).toBeUndefined();
    expect(state.repository).toBe("YouNegotiate/gh-flow");
  });

  test("explicit demo startup is clearly marked", () => {
    const state = initialWorkspaceState({
      demo: true,
      repository: "YouNegotiate/gh-flow",
      pullRequest: undefined,
    });

    expect(state.status).toBe("ready");
    expect(state.workspace?.source).toBe("demo");
    expect(state.workspace?.stack?.status).toBe("ready");
    expect(state.toast).toContain("Safe demo");
  });
});
