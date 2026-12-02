import { Predicate, Schema } from "effect";
import type { MessageId } from "../../app/modules/sdk/index.ts";
import { request } from "../../app/modules/http/client.ts";

interface OpenIssue {
  readonly number: number;
  readonly title: string;
  readonly assignees: readonly string[];
  readonly labels: readonly string[];
  readonly hasOpenPullRequest: boolean;
}

interface BoardThread {
  readonly threadNumber: number;
  readonly channel: string;
  readonly title?: string;
  readonly text: string;
  readonly closed: boolean;
}

interface IssueThreadViolation {
  readonly issueNumber: number;
  readonly issueTitle: string;
  readonly kind: "duplicate" | "missing";
  readonly threadNumbers: readonly number[];
}

interface IssueThreadCheckResult {
  readonly ok: boolean;
  readonly checkedIssues: readonly number[];
  readonly violations: readonly IssueThreadViolation[];
}

type Source<Value> = () => Promise<Value> | Value;

interface RunIssueThreadCheckOptions {
  readonly readIssues: Source<readonly OpenIssue[]>;
  readonly readThreads: Source<readonly BoardThread[]>;
  readonly repo?: string;
}

interface ReadGitHubIssuesOptions {
  readonly repo: string;
  readonly send?: typeof request;
}

interface BoardThreadEntry {
  readonly message: {
    readonly channel: string;
    readonly closedAt?: string;
    readonly id: MessageId;
    readonly text: string;
    readonly title?: string;
  };
}

interface BoardThreadPage {
  readonly threads: readonly BoardThreadEntry[];
  readonly hasMore: boolean;
  readonly cursor: string | null;
}

interface BoardThreadClient {
  readonly listOpenThreads: (query?: { readonly all?: boolean; readonly cursor?: string }) => Promise<BoardThreadPage>;
}

const GITHUB_API = "https://api.github.com";
const GITHUB_ACCEPT = { accept: "application/vnd.github+json" } as const;
const PAGE_SIZE = 100;
const FIRST_PAGE = 1;
const NEXT_STEP = 1;
const NONE = 0;
const ONE = 1;
const NO_GROUPS: Readonly<Record<string, string | undefined>> = {};
const IN_WORK_LABELS = new Set(["in-work", "in progress"]);
const PR_ISSUE_LINKS = /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(?<closes>\d+)|\(#(?<named>\d+)\)/giu;
const STANDALONE_ISSUE = /(?<![\w/-])#(?<number>\d+)\b/gu;
const TICKET_BRANCH = /\bticket-(?<number>\d+)\b/giu;
const NEXT_LINK = /rel="next"/u;
const GitHubUser = Schema.Struct({ login: Schema.String });
const GitHubLabel = Schema.Struct({ name: Schema.String });
const GitHubItem = Schema.Struct({
  assignees: Schema.Array(GitHubUser),
  body: Schema.NullOr(Schema.String),
  labels: Schema.Array(GitHubLabel),
  number: Schema.Finite,
  pull_request: Schema.optional(Schema.Unknown),
  state: Schema.String,
  title: Schema.String,
});
type GitHubItem = typeof GitHubItem.Type;
const isGitHubItems = Schema.is(Schema.Array(GitHubItem));

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}
function isInWork(issue: OpenIssue): boolean {
  return (
    issue.assignees.length > NONE ||
    issue.hasOpenPullRequest ||
    issue.labels.some((label) => IN_WORK_LABELS.has(label.toLowerCase()))
  );
}
function matchedNumbers(pattern: Readonly<RegExp>, text: string): readonly number[] {
  const numbers: number[] = [];
  for (const match of text.matchAll(pattern)) {
    const raw = (match.groups ?? NO_GROUPS)["number"];
    if (typeof raw === "string") {
      numbers.push(Number(raw));
    }
  }
  return numbers;
}
function threadHeading(thread: BoardThread): string {
  if (typeof thread.title === "string" && thread.title.trim() !== "") {
    return thread.title;
  }
  const [firstLine = ""] = thread.text.split("\n");
  return firstLine;
}
function repoPatterns(repo: string | undefined): readonly RegExp[] {
  if (typeof repo !== "string" || repo === "") {
    return [];
  }
  const escaped = escapeRegExp(repo);
  return [
    new RegExp(`\\b${escaped}#(?<number>\\d+)\\b`, "giu"),
    new RegExp(`https://github\\.com/${escaped}/issues/(?<number>\\d+)\\b`, "giu"),
  ];
}
function issueNumbersInThread(thread: BoardThread, repo?: string): ReadonlySet<number> {
  const combined = threadHeading(thread);
  const found = new Set<number>();
  for (const pattern of [STANDALONE_ISSUE, TICKET_BRANCH, ...repoPatterns(repo)]) {
    for (const issueNumber of matchedNumbers(pattern, combined)) {
      found.add(issueNumber);
    }
  }
  return found;
}
function linkedNumberOf(groups: Readonly<Record<string, string | undefined>>): number | null {
  const raw = groups["closes"] ?? groups["named"];
  if (typeof raw === "string") {
    return Number(raw);
  }
  return null;
}
function linkedIssuesFromPull(item: GitHubItem): readonly number[] {
  const found: number[] = [];
  for (const match of `${item.title}\n${item.body ?? ""}`.matchAll(PR_ISSUE_LINKS)) {
    const issueNumber = linkedNumberOf(match.groups ?? NO_GROUPS);
    if (issueNumber !== null) {
      found.push(issueNumber);
    }
  }
  return found;
}
function hasNextPage(link: string | null): boolean {
  return link !== null && NEXT_LINK.test(link);
}

async function fetchGitHubPage(send: typeof request, repo: string, page: number): Promise<readonly GitHubItem[]> {
  const answer = await send({
    baseUrl: GITHUB_API,
    headers: GITHUB_ACCEPT,
    method: "GET",
    path: `/repos/${repo}/issues`,
    query: { page, per_page: PAGE_SIZE, state: "open" },
  });
  if (!answer.ok) {
    throw new Error(`GitHub API returned ${String(answer.status)} for ${repo}`);
  }
  if (!isGitHubItems(answer.json)) {
    throw new Error("GitHub API returned an unexpected issues payload");
  }
  if (hasNextPage(answer.headers.get("link"))) {
    const rest = await fetchGitHubPage(send, repo, page + NEXT_STEP);
    return [...answer.json, ...rest];
  }
  return answer.json;
}

function openPullLinkedIssues(items: readonly GitHubItem[]): ReadonlySet<number> {
  const linked = items
    .filter((item) => Predicate.isNotUndefined(item.pull_request) && item.state === "open")
    .flatMap((item) => linkedIssuesFromPull(item));
  return new Set(linked);
}

async function readGitHubIssues({ repo, send = request }: ReadGitHubIssuesOptions): Promise<readonly OpenIssue[]> {
  const allItems = await fetchGitHubPage(send, repo, FIRST_PAGE);
  const linkedByPull = openPullLinkedIssues(allItems);
  return allItems
    .filter((item) => !Predicate.isNotUndefined(item.pull_request) && item.state === "open")
    .map((item) => ({
      assignees: item.assignees.map((person) => person.login),
      hasOpenPullRequest: linkedByPull.has(item.number),
      labels: item.labels.map((label) => label.name),
      number: item.number,
      title: item.title,
    }));
}

function toBoardThread(entry: BoardThreadEntry): BoardThread {
  const base = {
    channel: entry.message.channel,
    closed: typeof entry.message.closedAt === "string",
    text: entry.message.text,
    threadNumber: entry.message.id,
  };
  if (typeof entry.message.title === "string") {
    return { ...base, title: entry.message.title };
  }
  return base;
}

async function listPage(client: BoardThreadClient, cursor: string | null): Promise<BoardThreadPage> {
  if (cursor === null) {
    const page = await client.listOpenThreads({ all: true });
    return page;
  }
  const page = await client.listOpenThreads({ all: true, cursor });
  return page;
}

async function fetchBoardThreadPage(client: BoardThreadClient, cursor: string | null): Promise<readonly BoardThread[]> {
  const page = await listPage(client, cursor);
  const current = page.threads.map((entry) => toBoardThread(entry));
  if (page.hasMore && page.cursor !== null) {
    const rest = await fetchBoardThreadPage(client, page.cursor);
    return [...current, ...rest];
  }
  return current;
}

async function readBoardThreads(client: BoardThreadClient): Promise<readonly BoardThread[]> {
  const threads = await fetchBoardThreadPage(client, null);
  return threads;
}

function indexThreadsByIssue(threads: readonly BoardThread[], repo?: string): ReadonlyMap<number, readonly number[]> {
  const byIssue = new Map<number, number[]>();
  for (const thread of threads.filter((entry) => !entry.closed)) {
    for (const issueNumber of issueNumbersInThread(thread, repo)) {
      const list = byIssue.get(issueNumber) ?? [];
      list.push(thread.threadNumber);
      byIssue.set(issueNumber, list);
    }
  }
  return byIssue;
}

function violationFor(
  issue: OpenIssue,
  threadsByIssue: ReadonlyMap<number, readonly number[]>,
): readonly IssueThreadViolation[] {
  const matched = threadsByIssue.get(issue.number) ?? [];
  if (matched.length === NONE) {
    return [{ issueNumber: issue.number, issueTitle: issue.title, kind: "missing", threadNumbers: [] }];
  }
  if (matched.length > ONE) {
    return [{ issueNumber: issue.number, issueTitle: issue.title, kind: "duplicate", threadNumbers: matched }];
  }
  return [];
}

async function runIssueThreadCheck({
  readIssues,
  readThreads,
  repo,
}: RunIssueThreadCheckOptions): Promise<IssueThreadCheckResult> {
  const [issues, threads] = await Promise.all([readIssues(), readThreads()]);
  const threadsByIssue = indexThreadsByIssue(threads, repo);
  const inWork = issues.filter((issue) => isInWork(issue));
  const violations = inWork.flatMap((issue) => violationFor(issue, threadsByIssue));
  return {
    checkedIssues: inWork.map((issue) => issue.number),
    ok: violations.length === NONE,
    violations,
  };
}

function formatViolation(violation: IssueThreadViolation): string {
  if (violation.kind === "missing") {
    return `- #${String(violation.issueNumber)} (${violation.issueTitle}): no open thread on the build board.`;
  }
  const ids = violation.threadNumbers.join(", ");
  return `- #${String(violation.issueNumber)} (${violation.issueTitle}): ${String(violation.threadNumbers.length)} open threads (${ids}).`;
}

function formatIssueThreadReport(result: IssueThreadCheckResult): string {
  if (result.ok) {
    return `BRD-16 PASS: checked ${String(result.checkedIssues.length)} issue(s) in work.`;
  }
  const lines = result.violations.map((violation) => formatViolation(violation));
  return [`BRD-16 FAIL: ${String(result.violations.length)} violation(s).`, ...lines].join("\n");
}

export { formatIssueThreadReport, readBoardThreads, readGitHubIssues, runIssueThreadCheck };
