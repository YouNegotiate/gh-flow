#!/usr/bin/env bun

import { createHash } from "node:crypto";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { normalizeVersion } from "../src/version";

export const checksumFileName = "checksums.txt";

export const releaseTargets = [
  "linux-amd64",
  "linux-arm64",
  "darwin-amd64",
  "darwin-arm64",
  "windows-amd64.exe",
] as const;

function canonicalReleaseTag(value: string): string {
  const version = normalizeVersion(value);
  const tag = `v${version}`;

  if (value !== tag)
    throw new Error(`Release tag must be canonical (expected ${tag})`);

  return tag;
}

export function expectedReleaseAssetNames(tagValue: string): string[] {
  const tag = canonicalReleaseTag(tagValue);
  return releaseTargets.map((target) => `gh-flow_${tag}_${target}`);
}

export function validateReleaseAssetNames(
  tagValue: string,
  names: Iterable<string>,
): string[] {
  const expected = expectedReleaseAssetNames(tagValue);
  const allowed = new Set([...expected, checksumFileName]);
  const actual = [...names];
  const actualSet = new Set(actual);
  const missing = expected.filter((name) => !actualSet.has(name));
  const unexpected = actual.filter((name) => !allowed.has(name)).sort();
  const duplicate = actual
    .filter((name, index) => actual.indexOf(name) !== index)
    .sort();
  const problems: string[] = [];

  if (missing.length > 0) problems.push(`missing: ${missing.join(", ")}`);
  if (unexpected.length > 0)
    problems.push(`unexpected: ${unexpected.join(", ")}`);
  if (duplicate.length > 0)
    problems.push(`duplicate: ${[...new Set(duplicate)].join(", ")}`);

  if (problems.length > 0)
    throw new Error(`Invalid release bundle: ${problems.join("; ")}`);

  return expected;
}

export async function prepareReleaseAssets(
  directory: string,
  tagValue: string,
): Promise<string> {
  const entries = await readdir(directory, { withFileTypes: true });
  const assets = validateReleaseAssetNames(
    tagValue,
    entries.map((entry) => entry.name),
  );
  const checksums: string[] = [];

  for (const asset of assets) {
    const assetPath = path.join(directory, asset);
    const assetEntry = entries.find((entry) => entry.name === asset);

    if (!assetEntry?.isFile())
      throw new Error(`Release asset is not a regular file: ${asset}`);

    const assetStat = await stat(assetPath);
    if (assetStat.size === 0)
      throw new Error(`Release asset is empty: ${asset}`);

    const digest = createHash("sha256")
      .update(await readFile(assetPath))
      .digest("hex");
    checksums.push(`${digest}  ${asset}`);
  }

  const checksumPath = path.join(directory, checksumFileName);
  await writeFile(checksumPath, `${checksums.join("\n")}\n`, "utf8");
  return checksumPath;
}

async function main(): Promise<void> {
  const [directory, tag] = process.argv.slice(2);
  if (!directory || !tag) {
    console.error(
      "Usage: bun run script/release-assets.ts <directory> <vX.Y.Z>",
    );
    process.exit(2);
  }

  const checksumPath = await prepareReleaseAssets(directory, tag);
  console.log(`Validated release assets and wrote ${checksumPath}`);
}

if (import.meta.main) {
  await main();
}
