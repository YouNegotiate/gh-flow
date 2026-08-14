import fuzzysort from "fuzzysort";
import type { Section } from "./domain";

export type CommandID =
  | "overview"
  | "conversation"
  | "files"
  | "checks"
  | "review"
  | "approve"
  | "request-changes"
  | "comment"
  | "stack"
  | "merge"
  | "refresh"
  | "help"
  | "quit";

export type Command = {
  id: CommandID;
  title: string;
  description: string;
  category: "Navigate" | "Pull request" | "Application";
  intent: "read" | "write" | "local";
  shortcut?: string;
  section?: Section;
};

export const commands: Command[] = [
  {
    id: "stack",
    title: "Open stacked pull requests",
    description: "See branch order, pull requests, and rebase state",
    category: "Navigate",
    intent: "read",
    shortcut: "s",
  },
  {
    id: "overview",
    title: "Open overview",
    description: "Summary and readiness",
    category: "Navigate",
    intent: "read",
    shortcut: "o",
    section: "overview",
  },
  {
    id: "conversation",
    title: "Open conversation",
    description: "Review threads and comments",
    category: "Navigate",
    intent: "read",
    shortcut: "v",
    section: "conversation",
  },
  {
    id: "files",
    title: "Open changed files",
    description: "Files and line counts",
    category: "Navigate",
    intent: "read",
    shortcut: "f",
    section: "files",
  },
  {
    id: "checks",
    title: "Inspect checks",
    description: "Status runs, failures, and pending jobs",
    category: "Navigate",
    intent: "read",
    shortcut: "c",
    section: "checks",
  },
  {
    id: "review",
    title: "Prepare review",
    description: "Inspect review readiness before deciding",
    category: "Pull request",
    intent: "read",
    shortcut: "r",
    section: "review",
  },
  {
    id: "merge",
    title: "Merge pull request",
    description: "Review effects, confirm, then merge on GitHub",
    category: "Pull request",
    intent: "write",
    shortcut: "m",
  },
  {
    id: "approve",
    title: "Approve pull request",
    description: "Write an optional summary, review effects, and approve",
    category: "Pull request",
    intent: "write",
    shortcut: "a",
  },
  {
    id: "request-changes",
    title: "Request changes",
    description: "Explain what must change before approval",
    category: "Pull request",
    intent: "write",
    shortcut: "x",
  },
  {
    id: "comment",
    title: "Leave review comment",
    description: "Submit feedback without approving or blocking",
    category: "Pull request",
    intent: "write",
    shortcut: "t",
  },
  {
    id: "refresh",
    title: "Refresh from GitHub",
    description: "Reload this repository through gh",
    category: "Application",
    intent: "read",
    shortcut: "ctrl+r",
  },
  {
    id: "help",
    title: "Show keyboard help",
    description: "All navigation and action keys",
    category: "Application",
    intent: "local",
    shortcut: "?",
  },
  {
    id: "quit",
    title: "Quit gh-flow",
    description: "Return to your shell",
    category: "Application",
    intent: "local",
    shortcut: "q",
  },
];

export function filterCommands(query: string): Command[] {
  const needle = query.trim();
  if (!needle) return commands;
  const searchable = commands.map((command) => ({
    command,
    search: `${command.title} ${command.description} ${command.category}`,
  }));
  return fuzzysort
    .go(needle, searchable, { key: "search" })
    .map((result) => result.obj.command);
}
