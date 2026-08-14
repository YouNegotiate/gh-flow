# Focused review mode

Focused review mode completes one pull-request workflow without turning `gh-flow` into a permanent dashboard.

## Flow

1. Open a pull request from the attention queue.
2. Press `f` to load changed files from GitHub.
3. Select a file and press `Enter` to inspect its patch.
4. Use `n` and `p` to move between files while keeping the diff open.
5. Choose `a` to approve, `x` to request changes, `t` to comment, or `m` to merge.
6. Compose review text, inspect the target and effects, and explicitly confirm the write.

Changed files are cached only for the current process and are invalidated by a workspace refresh. Binary files and changes for which GitHub omits patch text remain visible with an unavailable-preview explanation.

## Safety

- GitHub access always uses the installed and authenticated `gh` CLI.
- Commands are executed as argument arrays, never interpolated shell strings.
- Request-changes and comment reviews require a message.
- Every write has a separate confirmation step.
- Review text and command output are excluded from the local audit log.
- Successful writes refresh the workspace; failures remain visible and retryable.

## Deferred

Inline comments, thread resolution, rich syntax highlighting, and fetching full patches beyond GitHub's pull-request files response are intentionally deferred. Those capabilities require a more involved GraphQL and diff-position model and should not weaken the current confirmation contract.
