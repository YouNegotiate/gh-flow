import { z } from "zod";
import type {
  StackBranch,
  StackContext,
  StackData,
  StackPullRequestState,
} from "./domain";

export type CommandResult = {
  stdout: string;
  stderr: string;
  exitCode: number;
};

export type StackCommand = () => Promise<CommandResult>;

const stackPullRequestSchema = z
  .object({
    number: z.number().int().positive(),
    url: z.string().optional(),
    state: z.string(),
  })
  .passthrough();

const stackBranchSchema = z
  .object({
    name: z.string().min(1),
    head: z.string().optional(),
    base: z.string().optional(),
    isCurrent: z.boolean().optional().default(false),
    isMerged: z.boolean().optional().default(false),
    isQueued: z.boolean().optional().default(false),
    needsRebase: z.boolean().optional().default(false),
    pr: stackPullRequestSchema.optional(),
  })
  .passthrough();

const stackDataSchema = z
  .object({
    trunk: z.string().min(1),
    currentBranch: z.string(),
    branches: z.array(stackBranchSchema),
  })
  .passthrough();

function normalizePullRequestState(value: string): StackPullRequestState {
  const state = value.toUpperCase();
  if (state === "OPEN" || state === "MERGED" || state === "QUEUED")
    return state;
  return "UNKNOWN";
}

export function parseStackData(raw: string): StackData {
  const parsed = stackDataSchema.parse(JSON.parse(raw));
  return {
    trunk: parsed.trunk,
    currentBranch: parsed.currentBranch,
    branches: parsed.branches.map(
      (branch): StackBranch => ({
        name: branch.name,
        head: branch.head,
        base: branch.base,
        isCurrent: branch.isCurrent,
        isMerged: branch.isMerged,
        isQueued: branch.isQueued,
        needsRebase: branch.needsRebase,
        pullRequest: branch.pr
          ? {
              number: branch.pr.number,
              url: branch.pr.url,
              state: normalizePullRequestState(branch.pr.state),
            }
          : undefined,
      }),
    ),
  };
}

async function runStackView(): Promise<CommandResult> {
  const process = Bun.spawn(["gh", "stack", "view", "--json"], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...Bun.env,
      GH_PROMPT_DISABLED: "1",
      GIT_PAGER: "cat",
      NO_COLOR: "1",
      PAGER: "cat",
    },
  });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    process.kill();
  }, 10_000);
  try {
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(process.stdout).text(),
      new Response(process.stderr).text(),
      process.exited,
    ]);
    return {
      stdout,
      stderr: timedOut ? "gh-stack did not respond within 10 seconds" : stderr,
      exitCode,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function firstLine(value: string): string | undefined {
  return value
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
}

export async function loadStackContext(
  run: StackCommand = runStackView,
): Promise<StackContext> {
  let result: CommandResult;
  try {
    result = await run();
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }

  if (result.exitCode === 0) {
    try {
      return { status: "ready", data: parseStackData(result.stdout) };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error
            ? `gh-stack returned invalid JSON: ${error.message}`
            : "gh-stack returned invalid JSON",
      };
    }
  }

  const output = `${result.stderr}\n${result.stdout}`.toLowerCase();
  const message = firstLine(result.stderr) ?? firstLine(result.stdout);
  if (
    output.includes("available as an official extension") ||
    output.includes("extension install github/gh-stack") ||
    output.includes('unknown command "stack"')
  ) {
    return { status: "extension-missing", message };
  }
  if (
    output.includes("unknown flag") ||
    output.includes("flag provided but not defined")
  ) {
    return { status: "unsupported", message };
  }
  if (result.exitCode === 2) return { status: "not-in-stack", message };
  if (result.exitCode === 9) return { status: "preview-unavailable", message };
  return { status: "error", message };
}

export function describeStackContext(context: StackContext): string {
  switch (context.status) {
    case "ready":
      return `${context.data.branches.length} branch${context.data.branches.length === 1 ? "" : "es"} in the current stack`;
    case "extension-missing":
      return "Optional gh-stack extension is not installed";
    case "local-unavailable":
      return (
        context.message ??
        "Stack context requires a local checkout of this repository"
      );
    case "not-in-stack":
      return "gh-stack is available; the current branch is not in a stack";
    case "preview-unavailable":
      return "GitHub Stacked PRs is not enabled for this repository";
    case "unsupported":
      return "Installed gh-stack does not support JSON output; upgrade it";
    case "error":
      return context.message ?? "Could not read stacked pull request context";
  }
}
