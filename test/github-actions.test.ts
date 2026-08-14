import { describe, expect, test } from "bun:test";
import { mergePlan, reviewPlan } from "../src/actions";
import type { PullRequest } from "../src/domain";
import { executeActionPlan } from "../src/github";

const pullRequest: PullRequest = {
  number: 184,
  repository: "YouNegotiate/gh-flow",
  title: "Ship writes safely",
  author: "maintainer",
  headRef: "writes",
  baseRef: "main",
  description: "Exercise the confirmed action path.",
  mergeable: true,
  draft: false,
  reviewDecision: "Approved",
  changedFiles: 1,
  additions: 10,
  deletions: 2,
  updatedAt: "2026-08-14T00:00:00.000Z",
  checks: [],
};

describe("executeActionPlan", () => {
  test("executes the exact confirmed gh argument array", async () => {
    const calls: string[][] = [];
    const result = await executeActionPlan(
      mergePlan(pullRequest),
      async (args) => {
        calls.push(args);
        return { stdout: "merged\n", stderr: "", exitCode: 0 };
      },
    );

    expect(result).toBe("merged");
    expect(calls).toEqual([
      ["pr", "merge", "184", "--repo", "YouNegotiate/gh-flow", "--merge"],
    ]);
  });

  test("returns GitHub's error for the toast and confirmation dialog", async () => {
    await expect(
      executeActionPlan(mergePlan(pullRequest), async () => ({
        stdout: "",
        stderr: "merge denied by GitHub\n",
        exitCode: 1,
      })),
    ).rejects.toThrow("merge denied by GitHub");
  });

  test("passes a multiline review body as one process argument", async () => {
    const calls: string[][] = [];
    await executeActionPlan(
      reviewPlan(
        pullRequest,
        "request-changes",
        "Please fix this.\nThen retry.",
      ),
      async (args) => {
        calls.push(args);
        return { stdout: "reviewed\n", stderr: "", exitCode: 0 };
      },
    );

    expect(calls[0]).toEqual([
      "pr",
      "review",
      "184",
      "--repo",
      "YouNegotiate/gh-flow",
      "--request-changes",
      "--body",
      "Please fix this.\nThen retry.",
    ]);
  });
});
