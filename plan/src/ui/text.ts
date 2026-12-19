import type { Count } from "./counts.ts";
import { PRD_PATH } from "../prd.ts";
import { REPO } from "../github.ts";
import type { Requirement } from "../prd.ts";

function buildWord(requirement: Requirement): string {
  if (requirement.built) {
    return "built";
  }
  return "not built";
}

export const TEXT = {
  boardFailed: "Log in on the board to see the threads waiting on you.",
  builtOf: (count: Count): string => `${String(count.built)} of ${String(count.total)} built · ${String(count.share)}%`,
  channels: "Channels",
  close: "Close",
  comments: "Comments",
  dashboards: "Dashboards",
  doing: "In progress",
  doingHint: "An open pull request closes it, or someone is assigned.",
  done: "Done",
  doneHint: "Closed in the last 14 days.",
  githubFailed: "GitHub didn't answer, so the issue columns are empty. They come back on the next refresh.",
  inbox: "Inbox",
  intro: "The board threads waiting on you. Refreshes every 2 minutes.",
  issue: (number: number): string => `Issue #${String(number)}`,
  kanban: "Kanban",
  layer: (number: number): string => `Layer ${String(number)}`,
  loading: "Loading…",
  logIn: "Log in",
  noneDoing: "Nothing in progress.",
  noneDone: "Nothing closed lately.",
  noneTodo: "Nothing waiting to start.",
  noneWaiting: "Nothing waits on you.",
  notFound: "This item isn't on the plan any more.",
  ofCount: (count: Count): string => `${String(count.built)} / ${String(count.total)}`,
  onBoard: "Open in the channel",
  onGithub: "Open on GitHub",
  people: "People & agents",
  plan: "Plan",
  prdFailed: `GitHub didn't answer, so the plan's progress can't be shown. It comes back on the next refresh.`,
  progress: "Progress",
  progressIntro: "Nothing is tracked here yet.",
  progressNote: "",
  pulls: "Pull requests",
  readFailed: "Couldn't read this. Try again in a minute.",
  requirement: (requirement: Requirement): string =>
    `${requirement.code}: ${requirement.text} (${buildWord(requirement)}, ${requirement.status})`,
  resize: "Resize the sidebar",
  services: "Services",
  servicesIntro: "What the Shirtat board runs on.",
  settings: "Settings",
  sidebar: "Sidebar",
  stateCode: "In the code, not deployed",
  stateLive: "Live",
  statePlanned: "Chosen, not set up",
  tabs: "Plan views",
  thread: "Thread",
  todo: "To do",
  todoHint: "Open, and nobody has started.",
  views: "Views",
  waiting: "Waiting on you",
  waitingHint: "Board threads in your inbox.",
} as const;
