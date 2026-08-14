import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mergePlan } from "../src/actions";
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
  let directory = "";
  let originalPath: string | undefined;
  let capture = "";

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "gh-flow-actions-"));
    capture = join(directory, "arguments.txt");
    await writeFile(
      join(directory, "gh"),
      `#!/bin/sh
printf '%s\\n' "$*" > "$GH_FLOW_TEST_CAPTURE"
if [ "$GH_FLOW_TEST_FAIL" = "1" ]; then
  printf '%s\\n' 'merge denied by GitHub' >&2
  exit 1
fi
printf '%s\\n' 'merged'
`,
      "utf8",
    );
    await chmod(join(directory, "gh"), 0o755);
    originalPath = Bun.env.PATH;
    Bun.env.PATH = `${directory}:${originalPath ?? ""}`;
    Bun.env.GH_FLOW_TEST_CAPTURE = capture;
  });

  afterAll(async () => {
    Bun.env.PATH = originalPath;
    delete Bun.env.GH_FLOW_TEST_CAPTURE;
    delete Bun.env.GH_FLOW_TEST_FAIL;
    await rm(directory, { recursive: true, force: true });
  });

  test("executes the exact confirmed gh argument array", async () => {
    delete Bun.env.GH_FLOW_TEST_FAIL;
    const result = await executeActionPlan(mergePlan(pullRequest));

    expect(result).toBe("merged");
    expect((await readFile(capture, "utf8")).trim()).toBe(
      "pr merge 184 --repo YouNegotiate/gh-flow --merge",
    );
  });

  test("returns GitHub's error for the toast and confirmation dialog", async () => {
    Bun.env.GH_FLOW_TEST_FAIL = "1";

    await expect(executeActionPlan(mergePlan(pullRequest))).rejects.toThrow(
      "merge denied by GitHub",
    );
  });
});
