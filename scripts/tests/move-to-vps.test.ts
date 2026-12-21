import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { expect, it, onTestFinished } from "vitest";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const SCRIPT = path.resolve("scripts/move-to-vps.sh");
const PASSED = 0;
const STOPPED = 1;
const EXECUTABLE = 0o755;
const STAGE_NAMES = [
  "Check Fly and your tools",
  "Make the VPS",
  "A user for the board",
  "Node",
  "An npm folder of the user's own",
  "Install the CLI from the next track",
  "Copy the database and attachments from Fly",
  "Copy COOKOUT_SECRETS_KEY from Fly",
  "Install the board as a service",
  "Caddy for HTTPS",
  "DNS",
  "Check the new board",
  "Delete the Fly app",
];
const DELETE_STAGE_EXTRA_CHECKS = 1;
const VALUES = ["board.example.com", "", "203.0.113.7", ""];
const TOOLS = ["fly", "flyctl", "ssh", "scp", "curl", "dig", "npm", "cookout", "tar", "xdg-open", "open", "wslview"];

interface Run {
  readonly bin: string;
  readonly status: number | null;
  readonly stderr: string;
  readonly stdout: string;
}

function toolsThatLog(): string {
  const bin = mkdtempSync(path.join(tmpdir(), "move-to-vps-"));
  onTestFinished(() => {
    rmSync(bin, { force: true, recursive: true });
  });
  for (const tool of TOOLS) {
    const file = path.join(bin, tool);
    writeFileSync(file, `#!/bin/bash\nprintf '%s %s\\n' "\${0##*/}" "$*" >> "\${0%/*}/ran.log"\n`);
    chmodSync(file, EXECUTABLE);
  }
  return bin;
}

function run(answers: readonly string[], ...args: readonly string[]): Run {
  const bin = toolsThatLog();
  const input = answers.map((answer) => `${answer}\n`).join("");
  const ran = spawnSync("/bin/bash", [SCRIPT, ...args], { encoding: "utf8", env: { PATH: bin }, input });
  return { bin, status: ran.status, stderr: ran.stderr, stdout: ran.stdout };
}

function yeses(count: number): readonly string[] {
  return Array.from({ length: count }, () => "y");
}

const ALL_YES = yeses(STAGE_NAMES.length + DELETE_STAGE_EXTRA_CHECKS);

function stagesShown(stdout: string): readonly string[] {
  return stdout
    .split("\n")
    .filter((line) => line.startsWith("== Stage "))
    .map((line) => line.replace(/^== Stage \d+\/13: (?<name>.*) ==$/u, "$<name>"));
}

function stagesBefore(name: string): readonly string[] {
  const at = STAGE_NAMES.indexOf(name);
  return STAGE_NAMES.filter((stage) => STAGE_NAMES.indexOf(stage) < at);
}

function stagesThrough(name: string): readonly string[] {
  return [...stagesBefore(name), name];
}

function before(stdout: string, first: string, then: string): boolean {
  return stdout.includes(first) && stdout.indexOf(first) < stdout.indexOf(then);
}

it("walks every stage in order and ends done when each check passes", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, ...ALL_YES]);

  expect(ran.status).toBe(PASSED);
  expect(stagesShown(ran.stdout)).toStrictEqual(STAGE_NAMES);
  expect(ran.stdout).toContain("move-to-vps: done. The board runs at https://board.example.com");
});

const COMMANDS = [
  "npm i -g @ai-hero/cookout@next && cookout --version",
  "cookout board install --track next --port 3000 --public-url https://board.example.com",
  "$ ssh root@203.0.113.7 true",
  "$ fly sftp get -a cookout /data/move.tgz cookout-move.tgz",
  "$ fly ssh console -a cookout -C 'printenv COOKOUT_SECRETS_KEY' | ssh cookout@203.0.113.7",
  "cookout board login-link matt --db",
  "$ fly apps destroy cookout",
];

it("prints the commands with the domain, the Fly app and the VPS filled in", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const { stdout } = run([...VALUES, ...ALL_YES]);

  expect(COMMANDS.filter((command) => !stdout.includes(command))).toStrictEqual([]);
});

it("never runs a command against Fly, the VPS or DNS itself", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, ...ALL_YES]);

  expect(ran.status).toBe(PASSED);
  expect(existsSync(path.join(ran.bin, "ran.log"))).toBe(false);
});

it("copies the data and the key before install starts the board, and deletes Fly only after the new board's check", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const { stdout } = run([...VALUES, ...ALL_YES]);

  expect(before(stdout, "VACUUM INTO", "cookout board install")).toBe(true);
  expect(before(stdout, "printenv COOKOUT_SECRETS_KEY", "cookout board install")).toBe(true);
  expect(before(stdout, "Caddyfile", "dig +short board.example.com")).toBe(true);
  expect(before(stdout, "Check the new board", "fly apps destroy")).toBe(true);
});

it("stops at a failed check, naming the stage and how to start again there, and prints no later stage", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, ...yeses(stagesBefore("Node").length), "n"]);

  expect(ran.status).toBe(STOPPED);
  expect(stagesShown(ran.stdout)).toStrictEqual(stagesThrough("Node"));
  expect(ran.stderr).toContain("move-to-vps: stopped at stage 4/13 (Node): the check failed.");
  expect(ran.stderr).toContain("run pnpm move-to-vps --from 4. Fly is still up.");
  expect(ran.stdout).not.toContain("fly apps destroy");
});

it("stops when the answers run out, as a check that didn't pass", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, "y"]);

  expect(ran.status).toBe(STOPPED);
  expect(ran.stderr).toContain("stopped at stage 2/13 (Make the VPS)");
});

it("keeps Fly when you don't confirm its deletion", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, ...yeses(stagesBefore("Delete the Fly app").length), "n"], "--from", "1");

  expect(ran.status).toBe(STOPPED);
  expect(ran.stderr).toContain("stopped at stage 13/13 (Delete the Fly app)");
  expect(ran.stdout).not.toContain("fly apps destroy");
});

it("starts at the stage --from names", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([...VALUES, "y", "y", "y"], "--from", "12");

  expect(ran.status).toBe(PASSED);
  expect(stagesShown(ran.stdout)).toStrictEqual(["Check the new board", "Delete the Fly app"]);
});

it("stops with no domain, since every command needs it", { timeout: 10_000 }, () => {
  expect.hasAssertions();

  const ran = run([""]);

  expect(ran.status).toBe(STOPPED);
  expect(ran.stderr).toContain("move-to-vps: stopped: no answer to");
});

it.each([["--from"], ["--from", "0"], ["--from", "14"], ["--from", "two"], ["extra"]])(
  "refuses %s with its usage line",
  { timeout: 10_000 },
  (...args: readonly string[]) => {
    expect.hasAssertions();

    const ran = run([], ...args);

    expect(ran.status).toBe(STOPPED);
    expect(ran.stderr).toContain("usage: pnpm move-to-vps [--from <stage>], where stage is 1 to 13");
  },
);
