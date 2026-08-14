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

## Run from source

```bash
bun install
./gh-flow --demo
```

Install the checkout as a local `gh` extension:

```bash
gh extension install .
gh flow --demo
```

Use live data from the current repository or an explicit repository:

```bash
gh flow
gh flow --repo YouNegotiate/younegotiate-backend
gh flow pr 42 --repo OWNER/REPO
```

All GitHub reads run through your existing `gh` authentication. If live context is unavailable, the TUI explains the failure and opens a safe demo workspace.

Run the startup diagnostics without opening the TUI:

```bash
gh flow doctor
```

## Current controls

- `Ctrl+P` or `/`: open the command palette
- `?`: contextual help
- `j` / `k`: move between pull requests
- `Enter`: open the highlighted pull request
- `Esc` or `b`: return to the attention queue
- `o`, `v`, `f`, `c`, `r`: jump to a section
- `m`: preview the merge confirmation
- `q`: quit

## Development

```bash
bun run typecheck
bun test
bun run build
```

See [docs/architecture.md](docs/architecture.md) for the package and interaction architecture.

## Stack

`gh-flow` uses the same terminal foundation as [OpenCode](https://github.com/anomalyco/opencode):

- Bun and TypeScript
- SolidJS fine-grained reactivity
- [OpenTUI](https://github.com/anomalyco/opentui), backed by its native Zig renderer

The product and interface are purpose-built for GitHub workflows, with interaction inspiration from OpenCode and [terminal.shop](https://terminal.shop). OpenCode and OpenTUI are MIT-licensed projects; `gh-flow` is not affiliated with them.

## Status

Early alpha foundation. GitHub reads are live; consequential writes remain preview-only until the execution and audit lifecycle is complete.
