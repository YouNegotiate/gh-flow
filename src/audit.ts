import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { ActionPlan } from "./domain";

export type ActionOutcome = "succeeded" | "failed";

export async function recordActionEvent(
  action: ActionPlan,
  outcome: ActionOutcome,
): Promise<void> {
  const stateHome =
    Bun.env.XDG_STATE_HOME?.trim() ||
    (Bun.env.HOME ? join(Bun.env.HOME, ".local", "state") : undefined);
  if (!stateHome) return;

  try {
    const directory = join(stateHome, "gh-flow");
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await appendFile(
      join(directory, "actions.jsonl"),
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        action: action.id,
        target: action.target,
        outcome,
      })}\n`,
      { encoding: "utf8", mode: 0o600 },
    );
  } catch {
    // A local audit problem must not misreport or retry a completed GitHub write.
  }
}
