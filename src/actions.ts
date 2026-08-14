import type { ActionPlan, PullRequest } from "./domain";

export type ReviewKind = "approve" | "request-changes" | "comment";

export function mergePlan(pullRequest: PullRequest): ActionPlan {
  return {
    id: "merge-pr",
    title: "Merge pull request",
    explanation: `Merge #${pullRequest.number} into ${pullRequest.baseRef} using a merge commit.`,
    target: `${pullRequest.repository}#${pullRequest.number}`,
    risk: "consequential",
    reversible: false,
    equivalentCommand: [
      "gh",
      "pr",
      "merge",
      String(pullRequest.number),
      "--repo",
      pullRequest.repository,
      "--merge",
    ],
    effects: [
      `${pullRequest.baseRef} receives the pull request changes`,
      `GitHub marks #${pullRequest.number} as merged`,
    ],
  };
}

export function reviewPlan(
  pullRequest: PullRequest,
  kind: ReviewKind,
  body: string,
): ActionPlan {
  const message = body.trim();
  if (kind !== "approve" && !message)
    throw new Error("A review message is required");

  const definition = {
    approve: {
      id: "review-approve",
      title: "Approve pull request",
      explanation: `Submit an approving review for #${pullRequest.number}.`,
      flag: "--approve",
      effects: [
        `GitHub records your approval on #${pullRequest.number}`,
        "The pull request review state may become approved",
      ],
    },
    "request-changes": {
      id: "review-request-changes",
      title: "Request changes",
      explanation: `Submit a changes-requested review for #${pullRequest.number}.`,
      flag: "--request-changes",
      effects: [
        `GitHub records requested changes on #${pullRequest.number}`,
        "The pull request will require another author update or review",
      ],
    },
    comment: {
      id: "review-comment",
      title: "Leave review comment",
      explanation: `Submit a general review comment on #${pullRequest.number}.`,
      flag: "--comment",
      effects: [`GitHub adds your review comment to #${pullRequest.number}`],
    },
  }[kind];

  return {
    id: definition.id,
    title: definition.title,
    explanation: definition.explanation,
    target: `${pullRequest.repository}#${pullRequest.number}`,
    risk: "consequential",
    reversible: false,
    equivalentCommand: [
      "gh",
      "pr",
      "review",
      String(pullRequest.number),
      "--repo",
      pullRequest.repository,
      definition.flag,
      ...(message ? ["--body", message] : []),
    ],
    effects: definition.effects,
  };
}
