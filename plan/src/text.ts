import { REPO } from "./github.ts";

export const TEXT = {
  boardFailed: "Log in on the board to see the threads waiting on you.",
  doing: "In progress",
  doingHint: "Open issues with an open pull request or someone assigned.",
  done: "Done",
  doneHint: "Issues closed in the last 14 days.",
  githubFailed: "GitHub didn't answer, so the issue columns are empty. They come back on the next refresh.",
  intro: `Issues from ${REPO} and the board threads waiting on you. It refreshes every 2 minutes.`,
  loading: "Loading…",
  noneDoing: "Nothing in progress.",
  noneDone: "Nothing closed lately.",
  noneTodo: "Nothing waiting to start.",
  noneWaiting: "Nothing waits on you.",
  title: "Plan",
  todo: "To do",
  todoHint: "Open issues nobody has started.",
  waiting: "Waiting on you",
  waitingHint: "Board threads in your inbox.",
} as const;
