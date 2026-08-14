# Architecture

`gh-flow` is a local-first, precompiled GitHub CLI extension built with Bun, TypeScript, SolidJS, and OpenTUI's native Zig renderer.

## Boundaries

- `src/app.tsx`: SolidJS application state, responsive layouts, keyboard/mouse input, overlays, and rendering.
- `src/commands.ts`: the single registry used by the command palette and direct shortcuts.
- `src/actions.ts`: action plans, risk, reversibility, confirmations, and expected effects.
- `src/audit.ts`: sanitized local action outcomes without command output or credentials.
- `src/domain.ts`: transport-independent GitHub domain models and runtime validation.
- `src/github.ts`: safe `gh` subprocess integration, normalization, and diagnostics.
- `src/stack.ts`: optional `gh stack view --json` adapter, tolerant parsing, and capability states.
- `src/cli.ts`: the extension command surface and argument validation.
- `script/build.ts`: Bun standalone-binary compilation with the OpenTUI Solid transform.

GitHub access reuses the user's authenticated `gh` installation. Every subprocess receives an explicit argument array through `Bun.spawn`; user values are never interpolated into a shell command. This preserves mature GitHub CLI behavior without introducing shell injection risk or a second token store.

Changed files are loaded lazily through the paginated GitHub pull-request files API. Each page is normalized as independent JSON lines so a large pull request does not require a shell pipeline or a fragile concatenated JSON document. Patch text stays in an in-memory per-PR cache and is cleared when the workspace refreshes.

Stack support is capability-based. A missing extension, a branch outside a stack, an unavailable private preview, an older JSON contract, and malformed output are distinct non-fatal states. Stack metadata is only attached when the active checkout matches the requested repository, because `gh-stack` stores its local graph under `.git`.

## Event model

The root Solid component owns visible application state. Rendering performs no I/O. GitHub reads are asynchronous state transitions initiated after mount or by an explicit refresh. Domain normalization is kept outside components so the renderer only consumes stable application types.

## Action lifecycle

Every GitHub mutation follows the same lifecycle:

1. Build a plan.
2. Explain the target and expected effect.
3. State risk and reversibility.
4. Show an equivalent `gh` command.
5. Confirm according to policy.
6. Execute and stream progress.
7. Refresh affected data.
8. Record a sanitized session event.

Action outcomes are appended to `${XDG_STATE_HOME:-~/.local/state}/gh-flow/actions.jsonl`. The record contains only the timestamp, action identifier, target, and outcome.

## Progressive interface

- The default view is one attention queue with plain-language states.
- Opening an item replaces the queue with one focused pull-request view.
- A one-line stack hint appears only when a current stack exists; its dedicated timeline replaces the queue when opened.
- Checks, files, conversation, and review details appear only when requested.
- Wider terminals add helpful repository context, not permanent side panels.
- Under 30 rows, dense spacing preserves useful content at the standard 80×24 terminal size.
- Changed-file lists and patches keep selection in view as keyboard focus moves.

The design does not require a Nerd Font and does not communicate state with color alone.

## Focused reviews

Approvals, requested changes, general review comments, and merges share one action-plan contract. Review messages are passed to `gh pr review` as one process argument, including multiline text. They are displayed during confirmation but never written to the local audit log. Request-changes and comment reviews require a non-empty message; approval summaries are optional.

## Distribution

Development installs use the executable `gh-flow` launcher at the repository root. Tagged releases compile standalone, platform-native Bun executables so end users only need GitHub CLI. Native release builds run on matching GitHub-hosted architectures because OpenTUI includes a platform-specific renderer library.
