import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mergePlan } from "../src/actions";
import { recordActionEvent } from "../src/audit";
import type { PullRequest } from "../src/domain";

const pullRequest: PullRequest = {
  number: 184,
  repository: "YouNegotiate/gh-flow",
  title: "Audit action outcomes",
  author: "maintainer",
  headRef: "audit",
  baseRef: "main",
  description: "Keep a sanitized local action record.",
  mergeable: true,
  draft: false,
  reviewDecision: "Approved",
  changedFiles: 1,
  additions: 4,
  deletions: 1,
  updatedAt: "2026-08-14T00:00:00.000Z",
  checks: [],
};

describe("recordActionEvent", () => {
  let stateDirectory = "";
  let originalStateHome: string | undefined;

  beforeAll(async () => {
    stateDirectory = await mkdtemp(join(tmpdir(), "gh-flow-audit-"));
    originalStateHome = Bun.env.XDG_STATE_HOME;
    Bun.env.XDG_STATE_HOME = stateDirectory;
  });

  afterAll(async () => {
    Bun.env.XDG_STATE_HOME = originalStateHome;
    await rm(stateDirectory, { recursive: true, force: true });
  });

  test("stores only the action identity, target, outcome, and timestamp", async () => {
    await recordActionEvent(mergePlan(pullRequest), "succeeded");
    const event = JSON.parse(
      (
        await readFile(join(stateDirectory, "gh-flow", "actions.jsonl"), "utf8")
      ).trim(),
    ) as Record<string, unknown>;

    expect(Object.keys(event).sort()).toEqual([
      "action",
      "outcome",
      "target",
      "timestamp",
    ]);
    expect(event.action).toBe("merge-pr");
    expect(event.target).toBe("YouNegotiate/gh-flow#184");
    expect(event.outcome).toBe("succeeded");
  });
});
