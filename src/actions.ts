import type { ActionPlan, PullRequest } from "./domain";

export function mergePlan(pullRequest: PullRequest): ActionPlan {
  return {
    id: "merge-pr",
    title: "Merge pull request",
    explanation: `Merge #${pullRequest.number} into ${pullRequest.baseRef} using the repository's allowed merge method.`,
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
    ],
    effects: [
      `${pullRequest.baseRef} receives the pull request changes`,
      `GitHub marks #${pullRequest.number} as merged`,
    ],
  };
}
