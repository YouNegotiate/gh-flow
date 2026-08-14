# Distribution plan

## Goal

Anyone with GitHub CLI can install a native gh-flow binary and run it without Bun:

```bash
gh extension install YouNegotiate/gh-flow
gh flow
```

GitHub CLI treats a repository named `gh-flow` as the `gh flow` command. For remote installs it prefers a compatible binary attached to the latest release; without a release it falls back to cloning the repository as a script extension.

## Release contract

- Repository: `YouNegotiate/gh-flow`
- Visibility: public
- License: MIT
- Discovery topic: `gh-extension`
- Version tags: semantic versions such as `v0.1.0`
- Supported assets:
  - `gh-flow_vX.Y.Z_linux-amd64`
  - `gh-flow_vX.Y.Z_linux-arm64`
  - `gh-flow_vX.Y.Z_darwin-amd64`
  - `gh-flow_vX.Y.Z_darwin-arm64`
  - `gh-flow_vX.Y.Z_windows-amd64.exe`
- Integrity assets: `checksums.txt` and GitHub build-provenance attestations
- Runtime dependency: GitHub CLI only; release binaries embed Bun and OpenTUI
- Update path: `gh extension upgrade flow`
- Removal path: `gh extension remove flow`

## Milestones

### 1. Release readiness

- Inject the tag version into the compiled executable.
- Keep asset names compatible with GitHub CLI's OS and architecture matching.
- Reject missing, empty, duplicate, or unexpected release assets before publishing.
- Generate SHA-256 checksums and build-provenance attestations.
- Keep release binaries free of source-map sidecars.
- Run each compiled binary's version and help commands before publishing.
- Keep CI green on every supported operating system.
- Ensure startup failures contain no tokens, repository secrets, or raw environment data.

### 2. Public repository readiness

- Change visibility from private to public only after a source and history audit.
- Verify README, MIT license, security policy, topics, and repository description.
- Add contribution and code-of-conduct guidance.
- Enable dependency and secret scanning where available.

### 3. First release

- Tag `v0.1.0` from a green `main` commit.
- Build and publish all native assets through GitHub Actions while the repository is private.
- In isolated config and data directories, run `gh extension install YouNegotiate/gh-flow --pin v0.1.0` on every supported platform.
- Verify the exact tagged version, help output, and removal without using a developer's installed extensions.
- Make the repository public only after the private release installation matrix passes.

### 4. General availability

- Document the one-line install command in the README.
- Publish release notes with supported platforms and known limitations.
- Repeat installation without authentication after the repository becomes public.
- Confirm the extension appears in `gh extension search` through the `gh-extension` topic.
- Keep GitHub writes behind explicit target/effect confirmation, visible progress and errors, a post-action refresh, and sanitized local auditing.

## Approval gates

The following external changes require an explicit release decision:

1. Make `YouNegotiate/gh-flow` public.
2. Create and push the `v0.1.0` tag.
3. Publish the first GitHub release.

Until all three happen, local development installs remain available through `gh extension install .`.
