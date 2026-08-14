# Security policy

## Supported versions

Security fixes are provided for the latest published release. Older releases and development builds from `main` are not supported.

## Reporting a vulnerability

Please use GitHub's [private vulnerability reporting form](https://github.com/YouNegotiate/gh-flow/security/advisories/new). Do not open a public issue for a suspected vulnerability.

Include the affected version, operating system, impact, reproduction steps, and any suggested mitigation. Do not include access tokens, private repository content, or customer data. Maintainers will acknowledge a report as soon as practical and coordinate disclosure after a fix is available.

## Product principles

- Reuse authentication managed by GitHub CLI; never persist GitHub tokens.
- Execute `gh` and `git` with explicit argument arrays, never user-derived shell strings.
- Preview and confirm consequential actions.
- Redact credentials and authorization data from diagnostics.
- Do not send telemetry in the initial releases.
