import { Array as Arr, Clock, DateTime, Effect, Predicate, Schema, String as Str, pipe } from "effect";
import type { Card, Column, IssueFacts, Post, Pull } from "./cards.ts";
import { issueHref } from "./selection.ts";
import { request } from "../../app/modules/http/client.ts";

const REPO = "moeghashim/tensquads-platform";

const API = "https://api.github.com";

const ACCEPT = { accept: "application/vnd.github+json" } as const;

const PAGE = 100;

const DONE_DAYS = 14;

const DAY_MS = 86_400_000;

const Person = Schema.Struct({ login: Schema.String });

const PullMark = Schema.Struct({ merged_at: Schema.NullOr(Schema.String) });

const Item = Schema.Struct({
  assignees: Schema.Array(Person),
  body: Schema.NullOr(Schema.String),
  closed_at: Schema.NullOr(Schema.String),
  created_at: Schema.String,
  html_url: Schema.String,
  number: Schema.Finite,
  pull_request: Schema.optional(PullMark),
  state: Schema.String,
  title: Schema.String,
  user: Schema.NullOr(Person),
});

const Comment = Schema.Struct({
  body: Schema.NullOr(Schema.String),
  created_at: Schema.String,
  id: Schema.Finite,
  user: Schema.NullOr(Person),
});

type Item = typeof Item.Type;

type Comment = typeof Comment.Type;

const isItems = Schema.is(Schema.Array(Item));

const isComments = Schema.is(Schema.Array(Comment));

const LINKS = /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(?<closes>\d+)|\(#(?<named>\d+)\)/giu;

const NO_GROUPS: Readonly<Record<string, string | undefined>> = {};

const NOBODY = "ghost";

type GithubFailed = "github-failed";

interface Issues {
  readonly cards: readonly Card[];
  readonly facts: Readonly<Record<string, IssueFacts>>;
}

interface Found {
  readonly closedAt: string | null;
  readonly facts: IssueFacts;
}

type Person = typeof Person.Type;

function loginOf(person: Person): string {
  return person.login;
}

function authorOf(person: Person | null): string {
  if (person === null) {
    return NOBODY;
  }
  return person.login;
}

function issuesLinkedBy(pull: Item): readonly number[] {
  const linked: number[] = [];
  for (const found of Str.matchAll(LINKS)(`${pull.title}\n${pull.body ?? ""}`)) {
    const groups = found.groups ?? NO_GROUPS;
    linked.push(Number(groups["closes"] ?? groups["named"]));
  }
  return linked;
}

function isPull(item: Item): boolean {
  return Predicate.isNotUndefined(item.pull_request);
}

function pullOf(item: Item): Pull {
  return { number: item.number, state: item.state, title: item.title };
}

function closedColumn(closedAt: string, now: number): Column | "old" {
  const age = now - DateTime.toEpochMillis(DateTime.makeUnsafe(closedAt));
  if (age <= DONE_DAYS * DAY_MS) {
    return "done";
  }
  return "old";
}

function columnOf(issue: IssueFacts, closedAt: string | null, now: number): Column | "old" {
  if (closedAt !== null) {
    return closedColumn(closedAt, now);
  }
  const working = pipe(
    issue.pulls,
    Arr.some((pull) => pull.state === "open"),
  );
  if (working || !Arr.isReadonlyArrayEmpty(issue.assignees)) {
    return "doing";
  }
  return "todo";
}

function factsOf(issue: Item, pulls: readonly Item[]): IssueFacts {
  return {
    assignees: pipe(issue.assignees, Arr.map(loginOf)),
    number: issue.number,
    opened: {
      at: issue.created_at,
      author: authorOf(issue.user),
      key: `issue-${String(issue.number)}`,
      text: issue.body ?? "",
    },
    pulls: pipe(
      pulls,
      Arr.filter((pull) => issuesLinkedBy(pull).includes(issue.number)),
      Arr.map(pullOf),
    ),
    state: issue.state,
    title: issue.title,
    url: issue.html_url,
  };
}

function cardOf(facts: IssueFacts, column: Column): Card {
  const meta = pipe(
    facts.assignees,
    Arr.map((login) => `@${login}`),
    Arr.prepend(`#${String(facts.number)}`),
    Arr.join(" · "),
  );
  return { column, href: issueHref(facts.number), key: `issue-${String(facts.number)}`, meta, title: facts.title };
}

function issuesFrom(items: readonly Item[], now: number): Issues {
  const pulls = pipe(items, Arr.filter(isPull));
  const facts = pipe(
    items,
    Arr.filter((item) => !isPull(item)),
    Arr.map((issue): Found => ({ closedAt: issue.closed_at, facts: factsOf(issue, pulls) })),
  );
  const cards = pipe(
    facts,
    Arr.flatMap((issue: Found) => {
      const column = columnOf(issue.facts, issue.closedAt, now);
      if (column === "old") {
        return [];
      }
      return [cardOf(issue.facts, column)];
    }),
  );
  const byNumber: Record<string, IssueFacts> = {};
  for (const issue of facts) {
    byNumber[String(issue.facts.number)] = issue.facts;
  }
  return { cards, facts: byNumber };
}

function readJson(path: string): Effect.Effect<unknown, GithubFailed> {
  return Effect.gen(function* readingJson() {
    const answer = yield* Effect.tryPromise({
      catch: (): GithubFailed => "github-failed",
      try: request.bind(globalThis, {
        baseUrl: API,
        headers: ACCEPT,
        method: "GET",
        path,
        query: { per_page: PAGE, sort: "updated", state: "all" },
      }),
    });
    if (!answer.ok) {
      return yield* Effect.fail<GithubFailed>("github-failed");
    }
    return answer.json;
  });
}

function readIssues(): Effect.Effect<Issues, GithubFailed> {
  return Effect.gen(function* readingIssues() {
    const json = yield* readJson(`/repos/${REPO}/issues`);
    if (!isItems(json)) {
      return yield* Effect.fail<GithubFailed>("github-failed");
    }
    const now = yield* Clock.currentTimeMillis;
    return issuesFrom(json, now);
  });
}

function postOf(comment: Comment): Post {
  return {
    at: comment.created_at,
    author: authorOf(comment.user),
    key: `comment-${String(comment.id)}`,
    text: comment.body ?? "",
  };
}

function readComments(number: number): Effect.Effect<readonly Post[], GithubFailed> {
  return Effect.gen(function* readingComments() {
    const json = yield* readJson(`/repos/${REPO}/issues/${String(number)}/comments`);
    if (!isComments(json)) {
      return yield* Effect.fail<GithubFailed>("github-failed");
    }
    return pipe(json, Arr.map(postOf));
  });
}

export type { GithubFailed, Issues };
export { REPO, readComments, readIssues, readJson };
