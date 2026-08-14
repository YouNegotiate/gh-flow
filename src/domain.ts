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

export type WorkspaceData = {
  repository: string;
  pullRequests: PullRequest[];
  source: "github" | "demo";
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
