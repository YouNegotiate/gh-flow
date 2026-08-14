import type {
  ActionPlan,
  ChangedFile,
  ChangedFileStatus,
  Check,
  PullRequest,
  StackContext,
  WorkspaceData,
} from "./domain";
import { describeStackContext, loadStackContext } from "./stack";
import type { LoadPhase } from "./workspace-state";

type GhResult = { stdout: string; stderr: string; exitCode: number };
export type GhRunner = (args: string[]) => Promise<GhResult>;

async function gh(args: string[]): Promise<GhResult> {
  const process = Bun.spawn(["gh", ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...Bun.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1" },
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  return { stdout, stderr, exitCode };
}

export async function executeActionPlan(
  action: ActionPlan,
  runGh: GhRunner = gh,
): Promise<string> {
  if (
    ![
      "merge-pr",
      "review-approve",
      "review-request-changes",
      "review-comment",
    ].includes(action.id)
  )
    throw new Error(`Unsupported GitHub action: ${action.id}`);
  if (action.equivalentCommand[0] !== "gh")
    throw new Error("GitHub actions must use the gh executable");

  const result = await runGh(action.equivalentCommand.slice(1));
  if (result.exitCode !== 0)
    throw new Error(
      result.stderr.trim() ||
        result.stdout.trim() ||
        `${action.title} failed with exit code ${result.exitCode}`,
    );
  return result.stdout.trim();
}

const changedFileStatuses = new Set<ChangedFileStatus>([
  "added",
  "modified",
  "removed",
  "renamed",
  "copied",
  "changed",
  "unchanged",
  "unknown",
]);

function normalizeChangedFile(value: Record<string, unknown>): ChangedFile {
  const rawStatus = String(value.status ?? "unknown").toLowerCase();
  return {
    path: String(value.path ?? "unknown"),
    previousPath:
      typeof value.previousPath === "string" ? value.previousPath : undefined,
    status: changedFileStatuses.has(rawStatus as ChangedFileStatus)
      ? (rawStatus as ChangedFileStatus)
      : "unknown",
    additions: Number(value.additions ?? 0),
    deletions: Number(value.deletions ?? 0),
    patch: typeof value.patch === "string" ? value.patch : undefined,
  };
}

export function parseChangedFiles(output: string): ChangedFile[] {
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => normalizeChangedFile(JSON.parse(line)));
}

export async function loadPullRequestFiles(
  repository: string,
  number: number,
  runGh: GhRunner = gh,
): Promise<ChangedFile[]> {
  const result = await runGh([
    "api",
    `repos/${repository}/pulls/${number}/files`,
    "--paginate",
    "--jq",
    ".[] | {path: .filename, previousPath: .previous_filename, status, additions, deletions, patch}",
  ]);
  if (result.exitCode !== 0)
    throw new Error(
      result.stderr.trim() ||
        result.stdout.trim() ||
        "GitHub could not load changed files",
    );

  try {
    return parseChangedFiles(result.stdout);
  } catch {
    throw new Error("GitHub returned changed files in an unexpected format");
  }
}

function checkStatus(value: Record<string, unknown>): Check["status"] {
  const state = String(
    value.conclusion ?? value.state ?? value.status ?? "",
  ).toLowerCase();
  if (["success", "passed", "neutral"].includes(state)) return "passed";
  if (
    [
      "failure",
      "failed",
      "error",
      "cancelled",
      "timed_out",
      "action_required",
    ].includes(state)
  )
    return "failed";
  if (["pending", "in_progress", "running"].includes(state)) return "running";
  if (["skipped"].includes(state)) return "skipped";
  return "queued";
}

function normalizeCheck(value: Record<string, unknown>): Check {
  const workflow =
    typeof value.workflowName === "string" ? value.workflowName : "";
  const name = String(value.name ?? value.context ?? workflow ?? "Check");
  const startedAt =
    typeof value.startedAt === "string" ? value.startedAt : undefined;
  const completedAt =
    typeof value.completedAt === "string" ? value.completedAt : undefined;
  let detail = String(
    value.description ?? value.conclusion ?? value.state ?? value.status ?? "",
  );
  if (startedAt && completedAt) {
    const seconds = Math.max(
      1,
      Math.round((Date.parse(completedAt) - Date.parse(startedAt)) / 1000),
    );
    detail = `${seconds}s`;
  }
  return { name, status: checkStatus(value), detail };
}

function normalizePullRequest(
  repository: string,
  value: Record<string, unknown>,
): PullRequest {
  const author = value.author as { login?: string } | null;
  const checks = Array.isArray(value.statusCheckRollup)
    ? value.statusCheckRollup.map((check) =>
        normalizeCheck(check as Record<string, unknown>),
      )
    : [];
  const mergeable = String(value.mergeable ?? "").toUpperCase();
  return {
    number: Number(value.number),
    repository,
    title: String(value.title ?? "Untitled pull request"),
    author: author?.login ?? "unknown",
    headRef: String(value.headRefName ?? "unknown"),
    baseRef: String(value.baseRefName ?? "main"),
    description: String(value.body ?? "No description provided."),
    mergeable: mergeable !== "CONFLICTING",
    draft: Boolean(value.isDraft),
    reviewDecision: String(
      value.reviewDecision || (value.isDraft ? "Draft" : "Review required"),
    )
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/^./, (letter) => letter.toUpperCase()),
    changedFiles: Number(value.changedFiles ?? 0),
    additions: Number(value.additions ?? 0),
    deletions: Number(value.deletions ?? 0),
    updatedAt: String(value.updatedAt ?? new Date().toISOString()),
    checks,
  };
}

export async function resolveRepository(repository?: string): Promise<string> {
  if (repository) return repository;
  const result = await gh([
    "repo",
    "view",
    "--json",
    "nameWithOwner",
    "--jq",
    ".nameWithOwner",
  ]);
  if (result.exitCode !== 0)
    throw new Error(
      result.stderr.trim() || "Could not resolve a GitHub repository",
    );
  return result.stdout.trim();
}

const fields = [
  "number",
  "title",
  "author",
  "headRefName",
  "baseRefName",
  "body",
  "isDraft",
  "reviewDecision",
  "statusCheckRollup",
  "updatedAt",
  "additions",
  "deletions",
  "changedFiles",
  "mergeable",
].join(",");

export async function loadWorkspace(
  repository?: string,
  selectedNumber?: number,
  onProgress?: (progress: { phase: LoadPhase; repository?: string }) => void,
): Promise<WorkspaceData> {
  onProgress?.({ phase: "repository", repository });
  const resolved = await resolveRepository(repository);
  onProgress?.({ phase: "pullRequests", repository: resolved });
  const args = selectedNumber
    ? [
        "pr",
        "view",
        String(selectedNumber),
        "--repo",
        resolved,
        "--json",
        fields,
      ]
    : [
        "pr",
        "list",
        "--repo",
        resolved,
        "--state",
        "open",
        "--limit",
        "30",
        "--json",
        fields,
      ];
  const stackPromise = loadStackForRepository(repository, resolved);
  const result = await gh(args);
  if (result.exitCode !== 0)
    throw new Error(
      result.stderr.trim() || "GitHub CLI could not load pull requests",
    );
  const parsed = JSON.parse(result.stdout) as
    | Record<string, unknown>
    | Record<string, unknown>[];
  const values = Array.isArray(parsed) ? parsed : [parsed];
  onProgress?.({ phase: "stack", repository: resolved });
  const stack = await stackPromise;
  return {
    repository: resolved,
    pullRequests: values.map((value) => normalizePullRequest(resolved, value)),
    stack,
  };
}

async function loadStackForRepository(
  requestedRepository: string | undefined,
  resolvedRepository: string,
): Promise<StackContext> {
  if (!requestedRepository) return loadStackContext();

  try {
    const localRepository = await resolveRepository();
    if (localRepository.toLowerCase() === resolvedRepository.toLowerCase())
      return loadStackContext();
  } catch {
    // An explicit --repo can be used outside a checkout. Stack metadata cannot.
  }

  return {
    status: "local-unavailable",
    message: `Open ${resolvedRepository} locally to use stacked pull requests`,
  };
}

export async function doctor(): Promise<
  { status: "PASS" | "WARN" | "FAIL"; name: string; detail: string }[]
> {
  const checks: {
    status: "PASS" | "WARN" | "FAIL";
    name: string;
    detail: string;
  }[] = [];
  const ghVersion = await gh(["--version"]);
  checks.push({
    status: ghVersion.exitCode === 0 ? "PASS" : "FAIL",
    name: "GitHub CLI",
    detail:
      ghVersion.exitCode === 0
        ? ghVersion.stdout.split("\n")[0]
        : ghVersion.stderr.trim(),
  });
  const auth = await gh(["auth", "status"]);
  checks.push({
    status: auth.exitCode === 0 ? "PASS" : "FAIL",
    name: "GitHub authentication",
    detail: auth.exitCode === 0 ? "Authenticated with gh" : auth.stderr.trim(),
  });
  let hasRepositoryContext = false;
  try {
    const repository = await resolveRepository();
    hasRepositoryContext = true;
    checks.push({
      status: "PASS",
      name: "Repository context",
      detail: repository,
    });
  } catch {
    checks.push({
      status: "WARN",
      name: "Repository context",
      detail: "No repository detected; use --repo OWNER/REPO",
    });
  }
  if (hasRepositoryContext) {
    const stack = await loadStackContext();
    checks.push({
      status:
        stack.status === "ready" || stack.status === "not-in-stack"
          ? "PASS"
          : "WARN",
      name: "Stacked pull requests",
      detail: describeStackContext(stack),
    });
  }
  return checks;
}
