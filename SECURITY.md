# Security policy

## Reporting a vulnerability

Please report security issues privately to the YouNegotiate organization maintainers. Do not include access tokens, private repository content, or customer data in an issue.

## Product principles

- Reuse authentication managed by GitHub CLI; never persist GitHub tokens.
- Execute `gh` and `git` with explicit argument arrays, never user-derived shell strings.
- Preview and confirm consequential actions.
- Redact credentials and authorization data from diagnostics.
- Do not send telemetry in the initial releases.
