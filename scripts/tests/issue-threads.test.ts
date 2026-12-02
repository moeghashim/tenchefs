import { expect, it } from "vitest";
import {
  formatIssueThreadReport,
  readBoardThreads,
  readGitHubIssues,
  runIssueThreadCheck,
} from "../lib/issue-threads.ts";
import type { MessageId } from "../../app/modules/sdk/index.ts";
import { isMessageId } from "../../app/modules/messages/index.ts";

const REPO = "moeghashim/tensquads-platform";
const FIRST = 0;
const ISSUE_ONE = 11;
const ISSUE_TWO = 12;
const ISSUE_IDLE = 13;
const PULL_NUMBER = 99;
const THREAD_ONE = 101;
const THREAD_TWO = 102;
const THREAD_THREE = 103;
const HTTP_OK = 200;

function messageId(value: number): MessageId {
  if (!isMessageId(value)) {
    throw new Error(`not a message id: ${String(value)}`);
  }
  return value;
}

function pageKeyOf(query?: { readonly cursor?: string }): string {
  if (typeof query === "object" && typeof query.cursor === "string") {
    return query.cursor;
  }
  return "first";
}

function fakeGitHubPayload(): readonly Record<string, unknown>[] {
  return [
    {
      assignees: [{ login: "moeghashim" }],
      body: "Goal",
      labels: [],
      number: ISSUE_ONE,
      state: "open",
      title: "One thread",
    },
    {
      assignees: [],
      body: "Second",
      labels: [{ name: "in-work" }],
      number: ISSUE_TWO,
      state: "open",
      title: "Second task",
    },
    {
      assignees: [],
      body: "Closes #13",
      labels: [],
      number: PULL_NUMBER,
      pull_request: { url: "https://api.github.com/repos/moeghashim/tensquads-platform/pulls/99" },
      state: "open",
      title: "Implement #13",
    },
    {
      assignees: [],
      body: "Third",
      labels: [],
      number: ISSUE_IDLE,
      state: "open",
      title: "Third task",
    },
  ];
}

function fakeBoardClient(): Parameters<typeof readBoardThreads>[typeof FIRST] {
  const pages = new Map([
    [
      "first",
      {
        cursor: "page-2",
        hasMore: true,
        threads: [
          {
            message: {
              channel: "build-board",
              id: messageId(THREAD_ONE),
              text: "Working on #11",
              title: "Issue #11",
            },
          },
        ],
      },
    ],
    [
      "page-2",
      {
        cursor: null,
        hasMore: false,
        threads: [
          {
            message: {
              channel: "build-board",
              id: messageId(THREAD_THREE),
              text: "Working on #12",
            },
          },
        ],
      },
    ],
  ]);

  return {
    listOpenThreads: async (query) => {
      const page = await Promise.resolve(pages.get(pageKeyOf(query)) ?? { cursor: null, hasMore: false, threads: [] });
      return page;
    },
  };
}

it("for BRD-16, passes when each open GitHub issue in work has exactly one open board thread", {
  timeout: 1000,
}, async () => {
  expect.hasAssertions();

  const issues = [
    { assignees: ["moeghashim"], hasOpenPullRequest: false, labels: [], number: ISSUE_ONE, title: "One thread" },
    { assignees: [], hasOpenPullRequest: true, labels: [], number: ISSUE_TWO, title: "Second task" },
    { assignees: [], hasOpenPullRequest: false, labels: [], number: ISSUE_IDLE, title: "Not started yet" },
  ];
  const threads = [
    {
      channel: "build-board",
      closed: false,
      text: "Working on moeghashim/tensquads-platform#11 (ticket-11)",
      threadNumber: THREAD_ONE,
      title: "Issue #11: One thread for each issue",
    },
    {
      channel: "build-board",
      closed: false,
      text: "Tracking https://github.com/moeghashim/tensquads-platform/issues/12",
      threadNumber: THREAD_TWO,
    },
  ];

  const result = await runIssueThreadCheck({
    readIssues: () => issues,
    readThreads: () => threads,
    repo: REPO,
  });

  expect(result).toStrictEqual({
    checkedIssues: [ISSUE_ONE, ISSUE_TWO],
    ok: true,
    violations: [],
  });
  expect(formatIssueThreadReport(result)).toContain("BRD-16 PASS");
});

it("for BRD-16, fails when an issue in work has no open thread, only a closed thread, or only a bot step key", {
  timeout: 1000,
}, async () => {
  expect.hasAssertions();

  const issues = [
    { assignees: [], hasOpenPullRequest: false, labels: ["in-work"], number: ISSUE_ONE, title: "One thread" },
  ];
  const threads = [
    { channel: "build-board", closed: true, text: "Finished #11", threadNumber: THREAD_ONE },
    { channel: "petra", closed: false, text: "See step petra#11 for details", threadNumber: THREAD_TWO },
  ];

  const result = await runIssueThreadCheck({
    readIssues: () => issues,
    readThreads: () => threads,
    repo: REPO,
  });

  expect(result).toStrictEqual({
    checkedIssues: [ISSUE_ONE],
    ok: false,
    violations: [
      {
        issueNumber: ISSUE_ONE,
        issueTitle: "One thread",
        kind: "missing",
        threadNumbers: [],
      },
    ],
  });
  expect(formatIssueThreadReport(result)).toContain("BRD-16 FAIL");
});

it("for BRD-16, fails when an issue in work has more than one open board thread", { timeout: 1000 }, async () => {
  expect.hasAssertions();

  const issues = [
    { assignees: ["moeghashim"], hasOpenPullRequest: false, labels: [], number: ISSUE_ONE, title: "One thread" },
  ];
  const threads = [
    { channel: "build-board", closed: false, text: "Starting #11", threadNumber: THREAD_ONE },
    { channel: "general", closed: false, text: "Also working on ticket-11", threadNumber: THREAD_TWO },
  ];

  const result = await runIssueThreadCheck({
    readIssues: () => issues,
    readThreads: () => threads,
    repo: REPO,
  });

  expect(result).toStrictEqual({
    checkedIssues: [ISSUE_ONE],
    ok: false,
    violations: [
      {
        issueNumber: ISSUE_ONE,
        issueTitle: "One thread",
        kind: "duplicate",
        threadNumbers: [THREAD_ONE, THREAD_TWO],
      },
    ],
  });
});

it("for BRD-16, links a thread to an issue by its title, not by issues named in its body", {
  timeout: 1000,
}, async () => {
  expect.hasAssertions();

  const issues = [
    { assignees: ["moeghashim"], hasOpenPullRequest: false, labels: [], number: ISSUE_ONE, title: "One thread" },
    { assignees: ["moeghashim"], hasOpenPullRequest: false, labels: [], number: ISSUE_TWO, title: "Second task" },
  ];
  const threads = [
    {
      channel: "build-board",
      closed: false,
      text: "## Goal\nBuild this issue after issue #12. It comes before #13.",
      threadNumber: THREAD_ONE,
      title: "#11 One thread for each issue",
    },
    { channel: "build-board", closed: false, text: "#12 Second task\nSee #11.", threadNumber: THREAD_TWO },
  ];

  const result = await runIssueThreadCheck({
    readIssues: () => issues,
    readThreads: () => threads,
    repo: REPO,
  });

  expect(result).toStrictEqual({
    checkedIssues: [ISSUE_ONE, ISSUE_TWO],
    ok: true,
    violations: [],
  });
});

it("for BRD-16, reads open issues and linked pull requests from a fake GitHub API without tokens", {
  timeout: 1000,
}, async () => {
  expect.hasAssertions();

  const issues = await readGitHubIssues({
    repo: REPO,
    send: async () => {
      const answer = await Promise.resolve({
        headers: new Headers(),
        json: fakeGitHubPayload(),
        ok: true,
        status: HTTP_OK,
        text: "",
      });
      return answer;
    },
  });

  expect(issues).toStrictEqual([
    { assignees: ["moeghashim"], hasOpenPullRequest: false, labels: [], number: ISSUE_ONE, title: "One thread" },
    { assignees: [], hasOpenPullRequest: false, labels: ["in-work"], number: ISSUE_TWO, title: "Second task" },
    { assignees: [], hasOpenPullRequest: true, labels: [], number: ISSUE_IDLE, title: "Third task" },
  ]);
});

it("for BRD-16, reads all pages of open threads from a fake board client", { timeout: 1000 }, async () => {
  expect.hasAssertions();

  const threads = await readBoardThreads(fakeBoardClient());

  expect(threads).toStrictEqual([
    { channel: "build-board", closed: false, text: "Working on #11", threadNumber: THREAD_ONE, title: "Issue #11" },
    { channel: "build-board", closed: false, text: "Working on #12", threadNumber: THREAD_THREE },
  ]);
});
