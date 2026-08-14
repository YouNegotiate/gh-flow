import fuzzysort from "fuzzysort";
import type { Section } from "./domain";

export type CommandID =
  | "overview"
  | "conversation"
  | "files"
  | "checks"
  | "review"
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
  shortcut?: string;
  section?: Section;
};

export const commands: Command[] = [
  {
    id: "stack",
    title: "Open stacked pull requests",
    description: "See branch order, pull requests, and rebase state",
    category: "Navigate",
    shortcut: "s",
  },
  {
    id: "overview",
    title: "Open overview",
    description: "Summary and readiness",
    category: "Navigate",
    shortcut: "o",
    section: "overview",
  },
  {
    id: "conversation",
    title: "Open conversation",
    description: "Review threads and comments",
    category: "Navigate",
    shortcut: "v",
    section: "conversation",
  },
  {
    id: "files",
    title: "Open changed files",
    description: "Files and line counts",
    category: "Navigate",
    shortcut: "f",
    section: "files",
  },
  {
    id: "checks",
    title: "Inspect checks",
    description: "Status runs, failures, and pending jobs",
    category: "Navigate",
    shortcut: "c",
    section: "checks",
  },
  {
    id: "review",
    title: "Prepare review",
    description: "Approve or request changes",
    category: "Pull request",
    shortcut: "r",
    section: "review",
  },
  {
    id: "merge",
    title: "Preview merge",
    description: "Explain effects before confirmation",
    category: "Pull request",
    shortcut: "m",
  },
  {
    id: "refresh",
    title: "Refresh from GitHub",
    description: "Reload this repository through gh",
    category: "Application",
    shortcut: "ctrl+r",
  },
  {
    id: "help",
    title: "Show keyboard help",
    description: "All navigation and action keys",
    category: "Application",
    shortcut: "?",
  },
  {
    id: "quit",
    title: "Quit gh-flow",
    description: "Return to your shell",
    category: "Application",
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
