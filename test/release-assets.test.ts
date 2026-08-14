import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  checksumFileName,
  expectedReleaseAssetNames,
  prepareReleaseAssets,
  validateReleaseAssetNames,
} from "../script/release-assets";

describe("release assets", () => {
  const tag = "v1.2.3";
  const expected = [
    "gh-flow_v1.2.3_linux-amd64",
    "gh-flow_v1.2.3_linux-arm64",
    "gh-flow_v1.2.3_darwin-amd64",
    "gh-flow_v1.2.3_darwin-arm64",
    "gh-flow_v1.2.3_windows-amd64.exe",
  ];

  test("uses GitHub CLI-compatible OS and architecture suffixes", () => {
    expect(expectedReleaseAssetNames(tag)).toEqual(expected);
    expect(validateReleaseAssetNames(tag, expected)).toEqual(expected);
  });

  test("requires canonical semantic version tags", () => {
    expect(() => expectedReleaseAssetNames("1.2.3")).toThrow(
      "Release tag must be canonical",
    );
    expect(() => expectedReleaseAssetNames("latest")).toThrow(
      "Invalid gh-flow version",
    );
  });

  test("rejects missing binaries and release debris", () => {
    expect(() =>
      validateReleaseAssetNames(tag, [
        ...expected.slice(1),
        `${expected[0]}.map`,
      ]),
    ).toThrow(`missing: ${expected[0]}; unexpected: ${expected[0]}.map`);
  });

  test("writes deterministic SHA-256 checksums", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "gh-flow-release-"));

    try {
      for (const asset of expected)
        await writeFile(path.join(directory, asset), asset);

      const checksumPath = await prepareReleaseAssets(directory, tag);
      const checksumText = await readFile(checksumPath, "utf8");
      const expectedText = expected
        .map(
          (asset) =>
            `${createHash("sha256").update(asset).digest("hex")}  ${asset}`,
        )
        .join("\n");

      expect(path.basename(checksumPath)).toBe(checksumFileName);
      expect(checksumText).toBe(`${expectedText}\n`);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
