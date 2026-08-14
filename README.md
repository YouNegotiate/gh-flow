# gh-flow

`gh-flow` is a task-first terminal workspace for GitHub. It gives people the speed of `gh` without requiring them to memorize its command surface.

The current build completes its first focused workflow: start from a calm attention queue, open one pull request, inspect its checks and changed files, read patches, submit a review, and safely merge it without memorizing `gh` commands.

## Direction

The primary workflow is:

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

## Focused review mode

Open a pull request and press `f` to load its changed files only when you need them. The file list shows status and line totals; `Enter` opens GitHub's patch preview in a scrollable terminal diff.

From any pull-request detail section:

- `a` composes an approval with an optional summary.
- `x` requests changes and requires an explanation.
- `t` leaves a review comment without approving or blocking.
- `m` prepares a merge.

Review text is entered in a multiline composer. Press `Ctrl+Enter` to continue to the confirmation screen. Every write displays its target, effects, and exact argument-safe `gh` command before accepting `y`, then reports the result, refreshes GitHub data, and appends a sanitized local audit event.

GitHub may omit patch text for binary files or very large changes. `gh-flow` keeps those files in the list and explains that a terminal preview is unavailable instead of inventing or silently dropping content. Inline code comments and conversation-thread resolution are not part of this release.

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

- `Ctrl+K`, `Ctrl+P`, or `/`: open the command palette
- `Ctrl+L`: force a complete terminal redraw
- `?`: contextual help
- `j` / `k`: move between pull requests
- `PageUp` / `PageDown`: move one visible page
- `Home` / `End`: jump to the first or last item
- `Enter`: open the highlighted pull request
- In Changed files, `j` / `k` selects a file and `Enter` opens its patch
- In a patch, `j` / `k` moves through lines and `n` / `p` changes files
- `s`: open the current stacked pull requests
- `Esc` or `b`: return to the attention queue
- `o`, `v`, `f`, `c`, `r`: jump to a section
- `a`, `x`, `t`: approve, request changes, or leave a review comment
- `m`: review the target and confirm a GitHub merge
- `q`: quit

On macOS, `Cmd+K` is usually owned by the terminal application and clears its
screen before terminal programs can receive the shortcut. `gh-flow`
automatically restores externally cleared screens; use `Ctrl+K` for the command
palette so the shortcut reaches the TUI directly.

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

Early alpha. GitHub reads are live, including lazily loaded changed files and patch previews. Approvals, requested changes, review comments, and merges all use the same explicit confirmation, visible progress, refresh, error, and sanitized-audit lifecycle.
