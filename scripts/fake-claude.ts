import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

interface Connection {
  readonly on: (event: string, listener: (chunk: string) => void) => unknown;
  readonly setEncoding: (encoding: "utf8") => unknown;
}

const FIRST_ARGUMENT = 2;
const STDIN = 0;
const NOTHING = 0;
const NEXT = 1;
const FAILED = 1;
const LAST = -1;
const JOB_ID_LENGTH = 8;
const POLL_MILLIS = 10;
const START_MILLIS = 50;
const HELPER_SECONDS = ["301", "302", "303"] as const;
const COPY = "0aad7dd5";

const [folder = "", ...words] = process.argv.slice(FIRST_ARGUMENT);
const isNew = words.includes("--session-id");
const resumed = Math.max(...["--resume", "-r", "--session-id"].map((flag) => words.indexOf(flag))) + NEXT;
const sessionId = words[resumed] ?? "";
const flags = words.slice(resumed + NEXT);
const job = path.join(folder, "jobs", sessionId.slice(NOTHING, JOB_ID_LENGTH));
const sessions = path.join(folder, "sessions");
const transcripts = path.join(folder, "projects", "-brigid");
const transcript = path.join(transcripts, `${sessionId}.jsonl`);
const socket = path.join(folder, `${String(process.pid)}.sock`);

function log(line: unknown): void {
  appendFileSync(path.join(folder, "claude.log"), `${JSON.stringify(line)}\n`);
}

function isMarked(name: string): boolean {
  return existsSync(path.join(folder, name));
}

function isAlive(sessionFile: string): boolean {
  try {
    const names = readFileSync(path.join(sessions, sessionFile), "utf8").includes(`"sessionId":"${sessionId}"`);
    return names && process.kill(Number(path.basename(sessionFile, ".json")), NOTHING);
  } catch {
    return false;
  }
}

function pidDomain(): string {
  try {
    const machine = readFileSync("/etc/machine-id", "utf8").trim();
    return `linux:${machine}:${readlinkSync("/proc/self/ns/pid")}`;
  } catch {
    return "";
  }
}

function kindOfSession(): string {
  if (isMarked("interactive")) {
    return "interactive";
  }
  return "bg";
}

function writeSession(turn: Readonly<Record<string, unknown>>): void {
  const shared = { cwd: process.cwd(), kind: kindOfSession(), messagingSocketPath: socket, peerProtocol: 1 };
  const session = { ...shared, jobId: sessionId, pid: process.pid, pidDomain: pidDomain(), sessionId, ...turn };
  writeFileSync(path.join(sessions, `${String(process.pid)}.json`), JSON.stringify(session));
}

async function untilMarked(name: string): Promise<void> {
  if (existsSync(sessions) && !isMarked(name)) {
    await sleep(POLL_MILLIS);
    await untilMarked(name);
  }
}

function listen(): ReturnType<typeof createServer> {
  const server = createServer((connection: Connection) => {
    connection.setEncoding("utf8");
    connection.on("data", (line) => {
      log({ event: "live", line });
    });
  });
  server.listen(socket);
  server.unref();
  return server;
}

function say(line: Readonly<Record<string, unknown>>): void {
  appendFileSync(transcript, `${JSON.stringify({ isSidechain: false, sessionId, ...line })}\n`);
}

function endOfTurn(): Readonly<Record<string, unknown>> {
  if (isMarked("logged-out")) {
    return { error: "authentication_failed", isApiErrorMessage: true, type: "assistant" };
  }
  if (isMarked("overloaded")) {
    return { error: "server_error", isApiErrorMessage: true, type: "assistant" };
  }
  return { type: "assistant" };
}

async function endTurn(): Promise<void> {
  if (isMarked("late")) {
    writeSession({ promptedAt: 1, status: "shell" });
    log({ event: "idle" });
    await untilMarked("transcript");
  }
  say(endOfTurn());
  say({ subtype: "turn_duration", type: "system" });
  writeSession({ promptedAt: 1, status: "shell" });
}

async function promptSession(): Promise<void> {
  writeSession({ status: "idle" });
  await sleep(START_MILLIS);
  if (isMarked("slow")) {
    await untilMarked("prompt");
  }
}

async function takeTurn(): Promise<void> {
  mkdirSync(transcripts, { recursive: true });
  await promptSession();
  writeSession({ promptedAt: 1, status: "busy" });
  say({ type: "user" });
  log({ event: "turn", pid: process.pid });
  await untilMarked("end-turn");
  await endTurn();
}

async function finishJob(): Promise<void> {
  await untilMarked("finish-job");
  log({ event: "job-finished", pid: process.pid });
  await untilMarked("stop");
  rmSync(path.join(sessions, `${String(process.pid)}.json`), { force: true });
  process.kill(process.pid);
}

async function goDeaf(): Promise<void> {
  await untilMarked("deaf");
  rmSync(socket);
  rmSync(path.join(folder, "deaf"));
  log({ event: "deaf" });
  await untilMarked("hearing");
  listen().once("listening", () => {
    log({ event: "hearing" });
  });
}

function startHelpers(): void {
  for (const seconds of HELPER_SECONDS) {
    const { pid } = spawn("sleep", [seconds], { stdio: "ignore" });
    appendFileSync(path.join(folder, "pids"), `${String(pid)}\n`);
  }
}

async function runSession(): Promise<void> {
  listen();
  if (isMarked("helpers")) {
    startHelpers();
  }
  await takeTurn();
  await Promise.all([goDeaf(), finishJob()]);
}

function refuseFolder(): void {
  process.stderr.write(
    `Workspace not trusted. Run \`claude\` in ${process.cwd()} once and accept the trust prompt, then retry.\n`,
  );
  process.exitCode = FAILED;
}

function goToBackground(): void {
  mkdirSync(job, { recursive: true });
  writeFileSync(path.join(job, "state.json"), JSON.stringify({ sessionId }));
  const session = [import.meta.filename, folder, "--session", "--resume", sessionId];
  const started = spawn(process.execPath, session, { detached: true, stdio: "ignore" });
  appendFileSync(path.join(folder, "pids"), `${String(started.pid)}\n`);
  started.unref();
  process.stdout.write(`backgrounded · ${sessionId}\n`);
}

function isOpenElsewhere(kind: string): boolean {
  const own = pidDomain();
  return readdirSync(sessions)
    .map((name) => readFileSync(path.join(sessions, name), "utf8"))
    .some(
      (file) =>
        file.includes(`"kind":"${kind}"`) &&
        file.includes(`"sessionId":"${sessionId}"`) &&
        file.includes('"pidDomain":') &&
        !file.includes(`"pidDomain":"${own}"`),
    );
}

interface CopyReason {
  readonly applies: boolean;
  readonly why: string;
}

function whyCopied(): readonly string[] {
  const isUp = isOpenElsewhere("bg") || readdirSync(sessions).some((name) => isAlive(name));
  const isGivenFlags = isMarked("copies") || (existsSync(job) && flags.length > NOTHING);
  const reasons: readonly CopyReason[] = [
    { applies: isOpenElsewhere("interactive"), why: "is open in another Claude Code process, so this" },
    { applies: isUp, why: "is already running in the background, so this" },
    { applies: isGivenFlags, why: "keeps its own saved options, so the flags you passed" },
  ];
  return reasons.filter(({ applies }: CopyReason) => applies).map(({ why }: CopyReason) => why);
}

function startSession(): void {
  const prompt = readFileSync(STDIN, "utf8");
  log({ environment: execFileSync("env", { encoding: "utf8" }), event: "start", flags, isNew, prompt, sessionId });
  const [why = ""] = whyCopied();
  if (why !== "") {
    process.stdout.write(
      `note: session ${sessionId} ${why} started a copy as ${COPY}. The original conversation is unchanged.\n`,
    );
    return;
  }
  goToBackground();
}

function stopSession(): void {
  log({ event: "stop", flags: words });
  if (isMarked("unstoppable")) {
    process.exitCode = FAILED;
    return;
  }
  const stopping = words.at(LAST) ?? "";
  for (const name of readdirSync(sessions)) {
    const file = path.join(sessions, name);
    if (readFileSync(file, "utf8").includes(`"sessionId":"${stopping}`)) {
      process.kill(Number(path.basename(name, ".json")), "SIGKILL");
      rmSync(file, { force: true });
    }
  }
}

if (words.includes("--session")) {
  await runSession();
} else if (words.includes("stop")) {
  stopSession();
} else if (isMarked("broken") || (isMarked("unresumable") && !isNew)) {
  process.exitCode = FAILED;
} else if (isMarked("untrusted")) {
  refuseFolder();
} else {
  startSession();
}
