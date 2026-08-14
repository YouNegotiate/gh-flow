import { describe, expect, test } from "bun:test";
import {
  describeStackContext,
  loadStackContext,
  parseStackData,
  type CommandResult,
} from "../src/stack";

function result(
  exitCode: number,
  stdout = "",
  stderr = "",
): () => Promise<CommandResult> {
  return async () => ({ exitCode, stdout, stderr });
}

describe("parseStackData", () => {
  test("normalizes the official gh stack view JSON shape", () => {
    const stack = parseStackData(
      JSON.stringify({
        trunk: "main",
        currentBranch: "feature/ui",
        futureField: "ignored",
        branches: [
          {
            name: "feature/api",
            head: "bbb222",
            base: "aaa111",
            isMerged: true,
            pr: { number: 42, state: "MERGED", url: "https://example.test/42" },
          },
          {
            name: "feature/ui",
            isCurrent: true,
            needsRebase: true,
            pr: { number: 43, state: "A_FUTURE_STATE" },
          },
        ],
      }),
    );

    expect(stack.trunk).toBe("main");
    expect(stack.branches).toHaveLength(2);
    expect(stack.branches[0]?.pullRequest?.state).toBe("MERGED");
    expect(stack.branches[1]?.isCurrent).toBe(true);
    expect(stack.branches[1]?.needsRebase).toBe(true);
    expect(stack.branches[1]?.pullRequest?.state).toBe("UNKNOWN");
  });
});

describe("loadStackContext", () => {
  test("returns ready data for a successful command", async () => {
    const context = await loadStackContext(
      result(
        0,
        JSON.stringify({
          trunk: "main",
          currentBranch: "feature/api",
          branches: [{ name: "feature/api", isCurrent: true }],
        }),
      ),
    );

    expect(context.status).toBe("ready");
    expect(describeStackContext(context)).toContain("1 branch");
  });

  test("recognizes the GitHub CLI extension suggestion", async () => {
    const context = await loadStackContext(
      result(
        1,
        "",
        "gh stack is available as an official extension.\nTo install it, run: gh extension install github/gh-stack",
      ),
    );

    expect(context.status).toBe("extension-missing");
  });

  test("treats exit code 2 as a normal non-stack branch", async () => {
    const context = await loadStackContext(result(2, "", "not in a stack"));
    expect(context.status).toBe("not-in-stack");
  });

  test("recognizes repositories outside the private preview", async () => {
    const context = await loadStackContext(result(9, "", "not enabled"));
    expect(context.status).toBe("preview-unavailable");
  });

  test("contains malformed JSON instead of breaking the workspace", async () => {
    const context = await loadStackContext(result(0, "not-json"));
    expect(context.status).toBe("error");
    expect(context.status === "error" && context.message).toContain(
      "invalid JSON",
    );
  });
});
