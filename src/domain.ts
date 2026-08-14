import { z } from "zod";

export const checkSchema = z.object({
  name: z.string(),
  status: z.enum(["passed", "running", "failed", "queued", "skipped"]),
  detail: z.string().default(""),
});

export const pullRequestSchema = z.object({
  number: z.number(),
  repository: z.string(),
  title: z.string(),
  author: z.string(),
  headRef: z.string(),
  baseRef: z.string(),
  description: z.string(),
  mergeable: z.boolean(),
  draft: z.boolean().default(false),
  reviewDecision: z.string(),
  changedFiles: z.number(),
  additions: z.number(),
  deletions: z.number(),
  updatedAt: z.string(),
  checks: z.array(checkSchema),
});

export type Check = z.infer<typeof checkSchema>;
export type PullRequest = z.infer<typeof pullRequestSchema>;

export type ChangedFileStatus =
  | "added"
  | "modified"
  | "removed"
  | "renamed"
  | "copied"
  | "changed"
  | "unchanged"
  | "unknown";

export type ChangedFile = {
  path: string;
  previousPath?: string;
  status: ChangedFileStatus;
  additions: number;
  deletions: number;
  patch?: string;
};

export type StackPullRequestState = "OPEN" | "MERGED" | "QUEUED" | "UNKNOWN";

export type StackPullRequest = {
  number: number;
  url?: string;
  state: StackPullRequestState;
};

export type StackBranch = {
  name: string;
  head?: string;
  base?: string;
  isCurrent: boolean;
  isMerged: boolean;
  isQueued: boolean;
  needsRebase: boolean;
  pullRequest?: StackPullRequest;
};

export type StackData = {
  trunk: string;
  currentBranch: string;
  branches: StackBranch[];
};

export type StackContext =
  | { status: "ready"; data: StackData }
  | {
      status:
        | "extension-missing"
        | "local-unavailable"
        | "not-in-stack"
        | "preview-unavailable"
        | "unsupported"
        | "error";
      message?: string;
    };

export type WorkspaceData = {
  repository: string;
  pullRequests: PullRequest[];
  stack?: StackContext;
  notice?: string;
};

export type Section =
  | "overview"
  | "conversation"
  | "files"
  | "checks"
  | "review";

export type ActionRisk = "read" | "write" | "consequential";

export type ActionPlan = {
  id: string;
  title: string;
  explanation: string;
  target: string;
  risk: ActionRisk;
  reversible: boolean;
  equivalentCommand: string[];
  effects: string[];
};
