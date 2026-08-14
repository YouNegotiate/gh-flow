import { describe, expect, test } from "bun:test";
import { mergePlan } from "../src/actions";
import { demoWorkspace } from "../src/demo";

describe("mergePlan", () => {
  test("marks merging as explicit, consequential, and irreversible", () => {
    const pullRequest = demoWorkspace().pullRequests[0]!;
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
    ]);
  });
});
