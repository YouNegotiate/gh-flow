import type { Config } from "./cli";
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
  config: Pick<Config, "repository">,
): InitialWorkspaceState {
  return {
    workspace: undefined,
    status: "loading",
    phase: "repository",
    repository: config.repository,
    error: undefined,
    toast: "Finding your GitHub workspace…",
  };
}
