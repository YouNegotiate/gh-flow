import type { Config } from "./cli";
import { demoWorkspace } from "./demo";
import type { WorkspaceData } from "./domain";

export type WorkspaceStatus = "loading" | "ready" | "empty" | "error";
export type LoadPhase = "repository" | "pullRequests" | "stack";

export type InitialWorkspaceState = {
  workspace?: WorkspaceData;
  status: WorkspaceStatus;
  phase: LoadPhase;
  repository?: string;
  error?: string;
  toast: string;
};

export function initialWorkspaceState(
  config: Pick<Config, "demo" | "repository" | "pullRequest">,
): InitialWorkspaceState {
  if (config.demo) {
    const workspace = demoWorkspace(config.repository, config.pullRequest);
    return {
      workspace,
      status: "ready",
      phase: "pullRequests",
      repository: workspace.repository,
      toast: "Safe demo — nothing can change on GitHub",
    };
  }

  return {
    workspace: undefined,
    status: "loading",
    phase: "repository",
    repository: config.repository,
    error: undefined,
    toast: "Finding your GitHub workspace…",
  };
}
