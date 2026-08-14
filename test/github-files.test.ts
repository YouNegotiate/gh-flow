import { describe, expect, test } from "bun:test";
import { loadPullRequestFiles, parseChangedFiles } from "../src/github";

describe("parseChangedFiles", () => {
  test("normalizes paginated JSON lines from gh api", () => {
    const files = parseChangedFiles(
      [
        JSON.stringify({
          path: "src/app.tsx",
          status: "modified",
          additions: 24,
          deletions: 7,
          patch: "@@ -1 +1 @@\n-old\n+new",
        }),
        JSON.stringify({
          path: "src/new.ts",
          previousPath: "src/old.ts",
          status: "renamed",
          additions: 2,
          deletions: 1,
        }),
      ].join("\n"),
    );

    expect(files).toEqual([
      {
        path: "src/app.tsx",
        previousPath: undefined,
        status: "modified",
        additions: 24,
        deletions: 7,
        patch: "@@ -1 +1 @@\n-old\n+new",
      },
      {
        path: "src/new.ts",
        previousPath: "src/old.ts",
        status: "renamed",
        additions: 2,
        deletions: 1,
        patch: undefined,
      },
    ]);
  });

  test("contains unknown statuses instead of breaking the review", () => {
    expect(
      parseChangedFiles(
        JSON.stringify({
          path: "asset.bin",
          status: "future-status",
          additions: 0,
          deletions: 0,
        }),
      )[0]?.status,
    ).toBe("unknown");
  });
});

describe("loadPullRequestFiles", () => {
  test("uses a shell-free, paginated GitHub API argument array", async () => {
    const calls: string[][] = [];
    const files = await loadPullRequestFiles(
      "YouNegotiate/gh-flow",
      15,
      async (args) => {
        calls.push(args);
        return {
          stdout: `${JSON.stringify({
            path: "README.md",
            status: "modified",
            additions: 3,
            deletions: 1,
            patch: "@@ -1 +1 @@",
          })}\n`,
          stderr: "",
          exitCode: 0,
        };
      },
    );

    expect(calls).toEqual([
      [
        "api",
        "repos/YouNegotiate/gh-flow/pulls/15/files",
        "--paginate",
        "--jq",
        ".[] | {path: .filename, previousPath: .previous_filename, status, additions, deletions, patch}",
      ],
    ]);
    expect(files[0]?.path).toBe("README.md");
  });

  test("returns a useful GitHub error", async () => {
    await expect(
      loadPullRequestFiles("YouNegotiate/gh-flow", 15, async () => ({
        stdout: "",
        stderr: "resource not accessible\n",
        exitCode: 1,
      })),
    ).rejects.toThrow("resource not accessible");
  });
});
