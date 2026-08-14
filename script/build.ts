#!/usr/bin/env bun

import { createSolidTransformPlugin } from "@opentui/solid/bun-plugin";
import path from "node:path";
import { developmentVersion, normalizeVersion } from "../src/version";

const output = process.argv[2] ?? "dist/gh-flow";
const outputDirectory = path.dirname(output);
const outputName = path.basename(output);
const version = normalizeVersion(Bun.env.GH_FLOW_VERSION ?? developmentVersion);
const releaseBuild = Bun.env.GH_FLOW_RELEASE === "1";
const result = await Bun.build({
  entrypoints: [path.resolve(import.meta.dir, "../src/index.tsx")],
  outdir: outputDirectory,
  plugins: [createSolidTransformPlugin()],
  define: {
    __GH_FLOW_VERSION__: JSON.stringify(version),
  },
  compile: {
    outfile: outputName,
    autoloadBunfig: false,
    autoloadDotenv: false,
  },
  minify: true,
  sourcemap: releaseBuild ? "none" : "linked",
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

console.log(`Built ${output} (${version})`);
