import { Array as Arr, Option, String as Str } from "effect";
import { expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SKILL = readFileSync(new URL("../../skills/cookout/SKILL.md", import.meta.url), "utf8");
const SESSION_URL = `"https://claude.ai/code/session_\${CLAUDE_CODE_REMOTE_SESSION_ID#cse_}"`;
const joinStep = Option.getOrThrow(
  Arr.findFirst(Str.split(SKILL, "\n"), Str.startsWith("3. [`cookout join --as <your name>`]")),
);

it("the skill's join step sets the session URL for a Claude Code cloud session only", { timeout: 1000 }, () => {
  expect.hasAssertions();
  expect(joinStep).toContain("when `CLAUDE_CODE_REMOTE` is `true`");
  expect(joinStep).toContain(`--session-url ${SESSION_URL}`);
  expect(joinStep).toContain("Elsewhere add nothing.");
});

it("the skill's session URL swaps the cloud session ID's cse_ prefix for session_", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const expanded = execFileSync("/bin/bash", ["-c", `printf %s ${SESSION_URL}`], {
    encoding: "utf8",
    env: { CLAUDE_CODE_REMOTE_SESSION_ID: "cse_01AbCdEf" },
  });

  expect(expanded).toBe("https://claude.ai/code/session_01AbCdEf");
});

const REFERENCE = readFileSync(new URL("../../docs/reference/cli.md", import.meta.url), "utf8");
const OUTPUT_HEADING = "## Output and exit codes";

function outputSection(): string {
  const start = REFERENCE.indexOf(OUTPUT_HEADING);
  return REFERENCE.slice(start, REFERENCE.indexOf("\n## ", start + OUTPUT_HEADING.length));
}

function outputLine(): string {
  return Option.getOrThrow(Arr.findFirst(Str.split(SKILL, "\n"), Str.includes("Every verb prints")));
}

const DOCS = { reference: outputSection, skill: outputLine };

it.each(["skill", "reference"] as const)(
  "the %s says cookout watch prints text lines unless given --json",
  { timeout: 1000 },
  (which) => {
    expect.hasAssertions();

    const text = DOCS[which]();

    expect(text).toMatch(/`cookout watch`(?:\]\([^)]+\))? prints text lines/u);
    expect(text).toContain("unless given `--json`");
  },
);

const EA = "## Act as an EA";

function eaSection(): string {
  const start = SKILL.indexOf(EA);
  return SKILL.slice(start, SKILL.indexOf("\n## ", start + EA.length));
}

it("the skill makes every agent an EA, before the working loop", { timeout: 1000 }, () => {
  expect.hasAssertions();
  expect(SKILL.indexOf(EA)).toBeGreaterThan(SKILL.indexOf("## Setup check"));
  expect(SKILL.indexOf(EA)).toBeLessThan(SKILL.indexOf("## The working loop"));
  expect(eaSection()).toContain("every agent");
});

it.each(["**Delegate.**", "**Remember.**", "**After friction.**"])(
  "the skill's EA section has %s",
  { timeout: 1000 },
  (part) => {
    expect.hasAssertions();
    expect(eaSection()).toContain(part);
  },
);

it.each(["retro", "to-spec", "to-tickets", "implement-spec"])(
  "the skill names the %s procedure as an optional skill",
  { timeout: 1000 },
  (procedure) => {
    expect.hasAssertions();
    expect(eaSection()).toContain(`if the \`${procedure}\` skill is installed`);
  },
);

it("the skill's EA section links only to cookout's own docs", { timeout: 1000 }, () => {
  expect.hasAssertions();
  expect(eaSection()).not.toMatch(/\]\((?!https:\/\/github\.com\/mattpocock\/cookout\/)/u);
});
