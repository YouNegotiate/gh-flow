import type { PullRequest, WorkspaceData } from "./domain";

export function demoWorkspace(
  repository = "YouNegotiate/gh-flow",
  selectedNumber?: number,
): WorkspaceData {
  const pullRequests: PullRequest[] = [
    {
      number: selectedNumber ?? 184,
      repository,
      title: "Make settlement offers easier to understand",
      author: "utsavsomaiya",
      headRef: "feature/clearer-settlement-offers",
      baseRef: "main",
      description:
        "Clarifies the offer summary, adds validation, and improves the review path before a consumer confirms an agreement.",
      mergeable: true,
      draft: false,
      reviewDecision: "Review required",
      changedFiles: 12,
      additions: 328,
      deletions: 74,
      updatedAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
      checks: [
        { name: "PHP tests", status: "passed", detail: "428 tests · 2m 04s" },
        { name: "Static analysis", status: "passed", detail: "Level 8 · 38s" },
        { name: "Frontend build", status: "passed", detail: "1m 12s" },
        { name: "Browser tests", status: "running", detail: "3 of 5 suites" },
        { name: "Preview deployment", status: "passed", detail: "Ready" },
      ],
    },
    {
      number: 182,
      repository,
      title: "Add notice response activity timeline",
      author: "dfa-yn",
      headRef: "feature/notice-activity",
      baseRef: "main",
      description:
        "Adds a compact event timeline and improves empty-state guidance for notice responses.",
      mergeable: true,
      draft: false,
      reviewDecision: "Approved",
      changedFiles: 7,
      additions: 214,
      deletions: 31,
      updatedAt: new Date(Date.now() - 54 * 60 * 1000).toISOString(),
      checks: [
        { name: "PHP tests", status: "passed", detail: "428 tests · 1m 58s" },
        { name: "Static analysis", status: "passed", detail: "Level 8 · 37s" },
        { name: "Frontend build", status: "passed", detail: "1m 09s" },
      ],
    },
    {
      number: 179,
      repository,
      title: "Tighten creditor import validation",
      author: "utsavsomaiya",
      headRef: "fix/import-validation",
      baseRef: "main",
      description:
        "Reports invalid rows precisely and prevents partial creditor imports from being committed.",
      mergeable: false,
      draft: false,
      reviewDecision: "Changes requested",
      changedFiles: 5,
      additions: 96,
      deletions: 28,
      updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      checks: [
        { name: "PHP tests", status: "failed", detail: "2 failing · 1m 44s" },
        { name: "Static analysis", status: "passed", detail: "Level 8 · 36s" },
      ],
    },
    {
      number: 173,
      repository,
      title: "Prepare consumer export audit trail",
      author: "dfa-yn",
      headRef: "feature/export-audit",
      baseRef: "main",
      description:
        "Records export requests and makes the resulting audit history visible to administrators.",
      mergeable: true,
      draft: true,
      reviewDecision: "Draft",
      changedFiles: 9,
      additions: 301,
      deletions: 42,
      updatedAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
      checks: [
        { name: "PHP tests", status: "queued", detail: "Waiting for runner" },
        {
          name: "Static analysis",
          status: "queued",
          detail: "Waiting for runner",
        },
      ],
    },
  ];

  return {
    repository,
    pullRequests,
    source: "demo",
    stack: {
      status: "ready",
      data: {
        trunk: "main",
        currentBranch: "feature/clearer-settlement-offers",
        branches: [
          {
            name: "feature/notice-activity",
            head: "7c214aa",
            base: "28fa930",
            isCurrent: false,
            isMerged: false,
            isQueued: false,
            needsRebase: false,
            pullRequest: {
              number: 182,
              state: "OPEN",
              url: `https://github.com/${repository}/pull/182`,
            },
          },
          {
            name: "feature/clearer-settlement-offers",
            head: "c892f17",
            base: "7c214aa",
            isCurrent: true,
            isMerged: false,
            isQueued: false,
            needsRebase: true,
            pullRequest: {
              number: selectedNumber ?? 184,
              state: "OPEN",
              url: `https://github.com/${repository}/pull/${selectedNumber ?? 184}`,
            },
          },
        ],
      },
    },
  };
}
