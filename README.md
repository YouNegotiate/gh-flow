# gh-flow

`gh-flow` is a task-first terminal workspace for GitHub. It gives people the speed of `gh` without requiring them to memorize its command surface.

The current build is the Milestone 0 foundation: a calm attention queue, progressive pull-request detail, live read-only GitHub data, a searchable command palette, contextual help, and the confirmation model that future GitHub mutations will use.

## Direction

The first complete workflow will be:

> Open a pull request, understand its state, inspect changes and checks, review it, and safely merge it.

`gh-flow` is not intended to replace Git clients or recreate `gh-dash`. Its central object is a guided workflow session rather than a dashboard row.

## Requirements

- GitHub CLI (`gh`)
- Bun 1.3.14 for source builds
- A terminal with at least 80 columns

Release binaries will not require Bun. Development checkouts use the root launcher script.

## Install

Install the latest native release through GitHub CLI:

```bash
gh extension install YouNegotiate/gh-flow
gh flow doctor
gh flow
```

Upgrade or remove it with the standard extension commands:

```bash
gh extension upgrade flow
gh extension remove flow
```

Native releases support Linux (`amd64` and `arm64`), macOS (`amd64` and Apple Silicon), and Windows (`amd64`). The installer selects the matching release asset automatically; Bun is only required when running from source.

## Run from source

```bash
bun install
./gh-flow
```

Install the checkout as a local `gh` extension:

```bash
gh extension install .
gh flow
```

Use live data from the current repository or an explicit repository:

```bash
gh flow
gh flow --repo YouNegotiate/younegotiate-backend
gh flow pr 42 --repo OWNER/REPO
```

All GitHub reads run through your existing `gh` authentication. If repository context or GitHub access is unavailable, the TUI explains the failure and offers a retry without displaying invented data.

## Stacked pull requests

`gh-flow` can read the current local stack through GitHub's optional [`gh-stack`](https://github.com/github/gh-stack) extension:

```bash
gh extension install github/gh-stack
```

Then open `gh flow` from a repository checkout and press `s`. The focused timeline explains which PR builds on which, highlights the current branch, and shows merged, queued, rebase, and local-only states. GitHub Stacked PRs is currently a private preview; repositories without access continue to use every non-stack feature normally.

Run the startup diagnostics without opening the TUI:

```bash
gh flow doctor
```

## Current controls

- `Ctrl+P` or `/`: open the command palette
- `?`: contextual help
- `j` / `k`: move between pull requests
- `PageUp` / `PageDown`: move one visible page
- `Home` / `End`: jump to the first or last item
- `Enter`: open the highlighted pull request
- `s`: open the current stacked pull requests
- `Esc` or `b`: return to the attention queue
- `o`, `v`, `f`, `c`, `r`: jump to a section
- `m`: review the target and confirm a GitHub merge
- `q`: quit

## Development

```bash
bun run typecheck
bun test
bun run build
```

See [docs/architecture.md](docs/architecture.md) for the package and interaction architecture.

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request.

## Stack

`gh-flow` uses the same terminal foundation as [OpenCode](https://github.com/anomalyco/opencode):

- Bun and TypeScript
- SolidJS fine-grained reactivity
- [OpenTUI](https://github.com/anomalyco/opentui), backed by its native Zig renderer

The product and interface are purpose-built for GitHub workflows, with interaction inspiration from OpenCode and [terminal.shop](https://terminal.shop). OpenCode and OpenTUI are MIT-licensed projects; `gh-flow` is not affiliated with them.

## Status

Early alpha foundation. GitHub reads are live. The merge write action shows its target, effects, and equivalent `gh` command, requires explicit confirmation, reports progress through a visible toast, refreshes the workspace, and records a sanitized local audit event.
