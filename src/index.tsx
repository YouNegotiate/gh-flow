#!/usr/bin/env bun

import { parseCLI, usage } from "./cli";
import { doctor } from "./github";
import { runTUI } from "./app";
import { version } from "./version";

async function main() {
  const parsed = parseCLI(Bun.argv.slice(2));
  switch (parsed.command) {
    case "help":
      process.stdout.write(usage);
      return;
    case "version":
      console.log(`gh-flow ${version}`);
      return;
    case "doctor": {
      const checks = await doctor();
      for (const check of checks)
        console.log(
          `${check.status.padEnd(4)}  ${check.name.padEnd(24)} ${check.detail}`,
        );
      if (checks.some((check) => check.status === "FAIL")) process.exitCode = 1;
      return;
    }
    case "tui":
      await runTUI(parsed.config);
  }
}

await main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`gh-flow: ${message}`);
  process.exitCode = 1;
});
