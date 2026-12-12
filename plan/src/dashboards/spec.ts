import { Array as Arr, Schema, pipe } from "effect";

const limits = {
  blocks: 24,
  columns: 12,
  description: 1000,
  items: 100,
  long: 500,
  points: 200,
  rows: 200,
  series: 6,
  short: 120,
};
const minimum = 1;
const short = Schema.String.check(Schema.isMaxLength(limits.short));
const long = Schema.String.check(Schema.isMaxLength(limits.long));
const title = Schema.optionalKey(short);
const stat = Schema.Struct({
  change: Schema.optionalKey(short),
  label: short,
  trend: Schema.optionalKey(Schema.Literals(["up", "down", "flat"])),
  type: Schema.Literal("stat"),
  unit: Schema.optionalKey(short),
  value: Schema.Union([Schema.Finite, short]),
});
const horizontal = "x";
const vertical = "y";
const point = Schema.Struct({ [horizontal]: short, [vertical]: Schema.Finite });
const series = Schema.Struct({ name: short, points: Schema.Array(point).check(Schema.isMaxLength(limits.points)) });
const chart = Schema.Struct({
  kind: Schema.Literals(["line", "bar"]),
  series: Schema.Array(series).check(Schema.isMaxLength(limits.series)),
  title,
  type: Schema.Literal("chart"),
});
const row = Schema.Array(Schema.Union([long, Schema.Finite, Schema.Null])).check(Schema.isMaxLength(limits.columns));
const table = Schema.Struct({
  columns: Schema.Array(short).check(Schema.isMaxLength(limits.columns)),
  rows: Schema.Array(row).check(Schema.isMaxLength(limits.rows)),
  title,
  type: Schema.Literal("table"),
}).check(
  Schema.makeFilter(
    ({ columns, rows }) =>
      pipe(
        rows,
        Arr.every((cells) => cells.length === columns.length),
      ) || "Each row must match the column count.",
  ),
);
const item = Schema.Struct({
  done: Schema.Boolean,
  due: Schema.optionalKey(short),
  owner: Schema.optionalKey(short),
  text: long,
});
const tasks = Schema.Struct({
  items: Schema.Array(item).check(Schema.isMaxLength(limits.items)),
  title,
  type: Schema.Literal("tasks"),
});
const block = Schema.Union([stat, chart, table, tasks]);
const description = Schema.String.check(Schema.isMaxLength(limits.description));
const version = Schema.Literal(minimum);
const spec = Schema.Struct({
  blocks: Schema.Array(block).check(Schema.isBetweenLength(minimum, limits.blocks)),
  description: Schema.optionalKey(description),
  title: Schema.String.check(Schema.isBetweenLength(minimum, limits.short)),
  version,
});
const isDashboard = Schema.is(Schema.Struct({ dashboard: spec }));
const supported = Schema.is(Schema.Struct({ dashboard: Schema.Struct({ version }) }));
const knownType = Schema.is(Schema.Struct({ type: Schema.Literals(["stat", "chart", "tasks", "table"]) }));
const blocksField = Schema.Struct({ blocks: Schema.Array(Schema.Unknown) });
const hasBlocks = Schema.is(Schema.Struct({ dashboard: blocksField }));
const validBlock = Schema.is(block);
type Dashboard = typeof spec.Type;
type Block = typeof block.Type;
interface Post {
  readonly author: { readonly name: string };
  readonly createdAt: string;
  readonly data?: unknown;
}
interface Current {
  readonly dashboard: Dashboard;
  readonly createdAt: string;
  readonly reason: string | null;
}
type Parsed =
  | { readonly dashboard: Dashboard; readonly reason?: never }
  | { readonly reason: string; readonly dashboard?: never };

const problems = {
  chart: "Use line or bar with up to 6 series of 200 points each.",
  stat: "Check the stat label, value, change, unit and trend.",
  table: "Use up to 12 columns and 200 rows with one cell per column.",
  tasks: "Use up to 100 tasks with text and a boolean done field.",
};
function blockProblem(blocks: readonly unknown[]): string {
  for (const entry of blocks) {
    if (!knownType(entry)) {
      return "Unknown block type. Use stat, chart, table or tasks.";
    }
    if (!validBlock(entry)) {
      return problems[entry.type];
    }
  }
  return "Use a title of 1–120 characters and a description of at most 1,000.";
}
function problem(data: unknown): string {
  if (!supported(data)) {
    return "Only dashboard version 1 is supported.";
  }
  if (!hasBlocks(data)) {
    return "Provide a blocks array.";
  }
  const { blocks } = data.dashboard;
  if (blocks.length < minimum || blocks.length > limits.blocks) {
    return "Use 1–24 blocks.";
  }
  return blockProblem(blocks);
}
function parseDashboard(data: unknown): Parsed {
  if (isDashboard(data)) {
    return { dashboard: data.dashboard };
  }
  return { reason: problem(data) };
}

interface Thread {
  readonly parent: Post;
  readonly replies: readonly Post[];
}
function latestDashboard({ parent, replies }: Thread): Current | null {
  let reason: string | null = null;
  const messages = pipe(
    replies,
    Arr.reverse,
    Arr.append(parent),
    Arr.filter((message) => message.author.name === parent.author.name && "data" in message),
  );
  for (const message of messages) {
    const parsed = parseDashboard(message.data);
    if ("dashboard" in parsed) {
      return { createdAt: message.createdAt, dashboard: parsed.dashboard, reason };
    }
    reason ??= parsed.reason;
  }
  return null;
}
export { latestDashboard, parseDashboard };
export type { Block, Current, Dashboard };
