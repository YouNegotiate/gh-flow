# Contributing to gh-flow

Thanks for helping make GitHub workflows easier to understand from the terminal.

## Before you start

- Search existing issues and pull requests before opening a new one.
- Use an issue to discuss large features, new write actions, or behavior that changes the safety model.
- Never include access tokens, private repository data, customer data, or terminal output that contains credentials.
- Keep GitHub writes preview-only unless the change also implements the documented confirmation and audit lifecycle.

## Development setup

Install [GitHub CLI](https://cli.github.com/) and Bun 1.3.14, then run:

```bash
bun install --frozen-lockfile
bun run typecheck
bun test
bun run build
```

Run the source checkout directly with `./gh-flow`, or install it locally as a GitHub CLI extension:

```bash
gh extension install .
gh flow
```

Remove an existing local installation before reinstalling it with `gh extension remove flow`.

## Pull requests

- Keep each pull request focused on one coherent change.
- Add or update tests for behavior changes.
- Explain user impact, safety considerations, and the validation performed.
- Preserve the explicit argument-array boundary for every `gh` or `git` subprocess; do not introduce shell interpolation.
- Verify layouts at 80×24 as well as a wider terminal when changing the interface.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
