export type Config = {
  repository?: string;
  pullRequest?: number;
  mouse: boolean;
};

export type ParsedCLI =
  | { command: "tui"; config: Config }
  | { command: "help" }
  | { command: "version" }
  | { command: "doctor" };

export function parseCLI(args: string[]): ParsedCLI {
  if (["help", "--help", "-h"].includes(args[0] ?? ""))
    return { command: "help" };
  if (["version", "--version", "-v"].includes(args[0] ?? ""))
    return { command: "version" };
  if (args[0] === "doctor") return { command: "doctor" };

  const config: Config = { mouse: true };
  const positional: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!;
    if (arg === "--repo" || arg === "-R") {
      const value = args[++index];
      if (!value) throw new Error(`${arg} requires OWNER/REPO`);
      config.repository = value;
      continue;
    }
    if (arg.startsWith("--repo=")) {
      config.repository = arg.slice("--repo=".length);
      continue;
    }
    if (arg === "--no-mouse") {
      config.mouse = false;
      continue;
    }
    positional.push(arg);
  }

  if (["pr", "review"].includes(positional[0] ?? "")) {
    if (positional[1]) {
      const number = Number.parseInt(positional[1], 10);
      if (!Number.isFinite(number))
        throw new Error(
          `PR must be a number, got ${JSON.stringify(positional[1])}`,
        );
      config.pullRequest = number;
    }
    if (positional.length > 2)
      throw new Error(`Unexpected argument ${JSON.stringify(positional[2])}`);
  } else if (positional.length > 0) {
    throw new Error(`Unknown command ${JSON.stringify(positional[0])}`);
  }

  return { command: "tui", config };
}

export const usage = `gh-flow — a task-first GitHub workspace

Usage:
  gh flow [--repo OWNER/REPO] [--no-mouse]
  gh flow pr [NUMBER] [--repo OWNER/REPO]
  gh flow review [NUMBER] [--repo OWNER/REPO]
  gh flow doctor
  gh flow version

Keys:
  ctrl+k/p or / actions      j/k or ↑/↓  move
  pgup/pgdn    page          o/v/f/c/r   sections
  ctrl+l        redraw       home/end    boundaries
  a/x/t        review        m           merge
  ?            help          q           quit
`;
