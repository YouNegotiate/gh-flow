#!/usr/bin/env bun

import { createSolidTransformPlugin } from "@opentui/solid/bun-plugin";
import path from "node:path";

const output = process.argv[2] ?? "dist/gh-flow";
const outputDirectory = path.dirname(output);
const outputName = path.basename(output);
const result = await Bun.build({
  entrypoints: [path.resolve(import.meta.dir, "../src/index.tsx")],
  outdir: outputDirectory,
  plugins: [createSolidTransformPlugin()],
  compile: {
    outfile: outputName,
    autoloadBunfig: false,
    autoloadDotenv: false,
  },
  minify: true,
  sourcemap: "linked",
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

console.log(`Built ${output}`);
