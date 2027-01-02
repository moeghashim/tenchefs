import { field, list, parseJson, text } from "./json.ts";
import type { DevCookout } from "./dev-cookout.ts";
import { spawnSync } from "node:child_process";

interface Board {
  readonly closed: readonly number[];
  readonly titled: unknown;
  readonly dropped: string;
  readonly owner: string;
  readonly token: string;
  readonly server: DevCookout;
}

const EXIT_SUCCESS = 0;
const MAX_BUFFER = 67_108_864;
const LOGGED_IN_AS = "grace";
const DROPPED_AGENT = "triage-agent";
const TRIGGER_OWNER = "ada";
const CLOSED_IN_DEPLOYS = ["deployed", "rollbackCall"] as const;

function withEnv(variables: Readonly<Record<string, string>>, args: readonly string[]): string[] {
  return [...Object.entries(variables).map(([name, value]: readonly [string, string]) => `${name}=${value}`), ...args];
}

function tokenOf(identities: readonly unknown[], name: string): string {
  const found = identities.find((entry) => field(field(entry, "identity"), "name") === name);
  const token = text(field(found, "token"));
  if (typeof token !== "string") {
    throw new TypeError(`pnpm seed printed no token for ${name}`);
  }
  return token;
}

function seed(server: DevCookout): Board {
  const run = spawnSync(
    "env",
    withEnv({ COOKOUT_ALLOW_HUMAN: "1", COOKOUT_TOKEN: server.adminSession, COOKOUT_URL: server.url }, [
      process.execPath,
      "app/dev.ts",
      "seed",
    ]),
    { encoding: "utf8", maxBuffer: MAX_BUFFER },
  );
  if (run.status !== EXIT_SUCCESS) {
    throw new Error(`pnpm seed failed:\n${run.stdout}${run.stderr}`);
  }
  const seeded = parseJson(run.stdout);
  const identities = list(field(seeded, "identities")) ?? [];
  const closed = CLOSED_IN_DEPLOYS.map((name) => field(field(seeded, "messages"), name));
  const tokens = {
    dropped: tokenOf(identities, DROPPED_AGENT),
    owner: tokenOf(identities, TRIGGER_OWNER),
    token: tokenOf(identities, LOGGED_IN_AS),
  };
  return { closed: closed.filter((id) => typeof id === "number"), titled: field(seeded, "thread"), ...tokens, server };
}

function closeThreads({ closed, server, token }: Board): void {
  for (const id of closed) {
    const run = spawnSync(
      "env",
      withEnv({ COOKOUT_ALLOW_HUMAN: "1", COOKOUT_TOKEN: token, COOKOUT_URL: server.url }, [
        process.execPath,
        "app/main.ts",
        "thread",
        "close",
        String(id),
      ]),
      { encoding: "utf8", maxBuffer: MAX_BUFFER },
    );
    if (run.status !== EXIT_SUCCESS) {
      throw new Error(`cookout thread close ${String(id)} failed:\n${run.stdout}${run.stderr}`);
    }
  }
}

function seededBoard(server: DevCookout): Board {
  const board = seed(server);
  closeThreads(board);
  return board;
}

export type { Board };
export type { DevCookout } from "./dev-cookout.ts";
export { DROPPED_AGENT, seededBoard };
export { startScreenCookout } from "./screen-cookout.ts";
