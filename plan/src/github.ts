import { Array as Arr, Clock, DateTime, Effect, Predicate, Schema, String as Str, pipe } from "effect";
import type { Card, Column } from "./cards.ts";
import { request } from "../../app/modules/http/client.ts";

const REPO = "moeghashim/tensquads-platform";

const ISSUES = {
  baseUrl: "https://api.github.com",
  headers: { accept: "application/vnd.github+json" },
  method: "GET",
  path: `/repos/${REPO}/issues`,
  query: { per_page: 100, sort: "updated", state: "all" },
} as const;

const DONE_DAYS = 14;

const DAY_MS = 86_400_000;

const Person = Schema.Struct({ login: Schema.String });

const PullMark = Schema.Struct({ merged_at: Schema.NullOr(Schema.String) });

const Item = Schema.Struct({
  assignees: Schema.Array(Person),
  body: Schema.NullOr(Schema.String),
  closed_at: Schema.NullOr(Schema.String),
  html_url: Schema.String,
  number: Schema.Finite,
  pull_request: Schema.optional(PullMark),
  state: Schema.String,
  title: Schema.String,
});

type Item = typeof Item.Type;

const isItems = Schema.is(Schema.Array(Item));

const LINKS = /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(?<closes>\d+)|\(#(?<named>\d+)\)/giu;

const NO_GROUPS: Readonly<Record<string, string | undefined>> = {};

type GithubFailed = "github-failed";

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

interface Placing {
  readonly worked: ReadonlySet<number>;
  readonly now: number;
}

function closedColumn(closedAt: string, now: number): Column | "old" {
  const age = now - DateTime.toEpochMillis(DateTime.makeUnsafe(closedAt));
  if (age <= DONE_DAYS * DAY_MS) {
    return "done";
  }
  return "old";
}

function columnOf(issue: Item, { worked, now }: Placing): Column | "old" {
  if (issue.closed_at !== null) {
    return closedColumn(issue.closed_at, now);
  }
  if (worked.has(issue.number) || !Arr.isReadonlyArrayEmpty(issue.assignees)) {
    return "doing";
  }
  return "todo";
}

function cardOf(issue: Item, column: Column): Card {
  const meta = pipe(
    issue.assignees,
    Arr.map((person) => `@${person.login}`),
    Arr.prepend(`#${String(issue.number)}`),
    Arr.join(" · "),
  );
  return { column, href: issue.html_url, key: `issue-${String(issue.number)}`, meta, title: issue.title };
}

function cardsFrom(items: readonly Item[], now: number): readonly Card[] {
  const worked = new Set(
    pipe(
      items,
      Arr.filter((item) => isPull(item) && item.state === "open"),
      Arr.flatMap(issuesLinkedBy),
    ),
  );
  return pipe(
    items,
    Arr.filter((item) => !isPull(item)),
    Arr.flatMap((issue) => {
      const column = columnOf(issue, { now, worked });
      if (column === "old") {
        return [];
      }
      return [cardOf(issue, column)];
    }),
  );
}

function readIssues(): Effect.Effect<readonly Card[], GithubFailed> {
  return Effect.gen(function* readingIssues() {
    const answer = yield* Effect.tryPromise({
      catch: (): GithubFailed => "github-failed",
      try: request.bind(globalThis, ISSUES),
    });
    if (!answer.ok || !isItems(answer.json)) {
      return yield* Effect.fail<GithubFailed>("github-failed");
    }
    const now = yield* Clock.currentTimeMillis;
    return cardsFrom(answer.json, now);
  });
}

export type { GithubFailed };
export { REPO, readIssues };
