import { describe, expect, test } from "bun:test";
import { developmentVersion, normalizeVersion, version } from "../src/version";

describe("version", () => {
  test("source checkouts identify themselves as development builds", () => {
    expect(version).toBe(developmentVersion);
    expect(version).toMatch(/^\d+\.\d+\.\d+-dev$/);
  });

  test("normalizes a release tag", () => {
    expect(normalizeVersion("v1.2.3")).toBe("1.2.3");
    expect(normalizeVersion("1.2.3-rc.1+build.5")).toBe("1.2.3-rc.1+build.5");
  });

  test("rejects values that are not semantic versions", () => {
    expect(() => normalizeVersion("main")).toThrow("Invalid gh-flow version");
    expect(() => normalizeVersion("v1.2")).toThrow("Invalid gh-flow version");
  });
});
