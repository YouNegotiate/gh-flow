import { describe, expect, test } from "bun:test";
import { mergePlan } from "../src/actions";
import type { PullRequest } from "../src/domain";

describe("mergePlan", () => {
  test("marks merging as explicit, consequential, and irreversible", () => {
    const pullRequest: PullRequest = {
      number: 184,
      repository: "YouNegotiate/gh-flow",
      title: "Release gh-flow",
      author: "maintainer",
      headRef: "release",
      baseRef: "main",
      description: "Prepare the extension release.",
      mergeable: true,
      draft: false,
      reviewDecision: "Approved",
      changedFiles: 1,
      additions: 10,
      deletions: 2,
      updatedAt: "2026-08-14T00:00:00.000Z",
      checks: [],
    };
    const plan = mergePlan(pullRequest);
    expect(plan.risk).toBe("consequential");
    expect(plan.reversible).toBeFalse();
    expect(plan.equivalentCommand).toEqual([
      "gh",
      "pr",
      "merge",
      String(pullRequest.number),
      "--repo",
      pullRequest.repository,
      "--merge",
    ]);
  });
});
