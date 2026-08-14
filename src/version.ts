import packageMetadata from "../package.json";

declare const __GH_FLOW_VERSION__: string;

const semanticVersion =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

export const developmentVersion = `${packageMetadata.version}-dev`;

export function normalizeVersion(value: string): string {
  const normalized = value.trim().replace(/^v(?=\d)/, "");
  if (!semanticVersion.test(normalized))
    throw new Error(`Invalid gh-flow version ${JSON.stringify(value)}`);
  return normalized;
}

export const version =
  typeof __GH_FLOW_VERSION__ === "string"
    ? normalizeVersion(__GH_FLOW_VERSION__)
    : developmentVersion;
