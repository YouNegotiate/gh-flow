import { describe, expect, test } from "bun:test";
import { mergePlan, reviewPlan } from "../src/actions";
import type { PullRequest } from "../src/domain";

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

describe("mergePlan", () => {
  test("marks merging as explicit, consequential, and irreversible", () => {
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

describe("reviewPlan", () => {
  test("builds an approval as an exact gh argument array", () => {
    expect(reviewPlan(pullRequest, "approve", "Looks good")).toMatchObject({
      id: "review-approve",
      risk: "consequential",
      reversible: false,
      equivalentCommand: [
        "gh",
        "pr",
        "review",
        "184",
        "--repo",
        "YouNegotiate/gh-flow",
        "--approve",
        "--body",
        "Looks good",
      ],
    });
  });

  test("allows an approval without a message", () => {
    expect(reviewPlan(pullRequest, "approve", "").equivalentCommand).toEqual([
      "gh",
      "pr",
      "review",
      "184",
      "--repo",
      "YouNegotiate/gh-flow",
      "--approve",
    ]);
  });

  test("requires a message when requesting changes or commenting", () => {
    expect(() => reviewPlan(pullRequest, "request-changes", " ")).toThrow(
      "A review message is required",
    );
    expect(() => reviewPlan(pullRequest, "comment", "")).toThrow(
      "A review message is required",
    );
  });
});
