import { Exit, Schema } from "effect";
import { expect, it, vi } from "vitest";
import { StorageUnavailable } from "../../app/modules/storage/server.ts";
import { createVitest } from "vitest/node";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { readFileSync } from "node:fs";

class Refused extends Schema.TaggedError<Refused, { readonly brand: unique symbol }>()("Refused", {
  cause: Schema.optional(Schema.Unknown),
  code: Schema.optional(Schema.String),
  message: Schema.String,
}) {}

const SETUP = path.resolve("scripts/equality-test-setup.ts");

const full = { cause: "no disk", code: "full", message: "The disk is full." };
const gone = StorageUnavailable.make({ message: "The disk is gone." });
const unavailable = StorageUnavailable.make({ message: "The disk is full." });

interface Compared {
  readonly actual: unknown;
  readonly expected: unknown;
  readonly what: string;
}

const differing: readonly Compared[] = [
  { actual: gone, expected: unavailable, what: "another message" },
  { actual: Refused.make({ ...full, cause: "no space" }), expected: Refused.make(full), what: "another cause" },
  {
    actual: Refused.make({ code: full.code, message: full.message }),
    expected: Refused.make(full),
    what: "a cause it lacks",
  },
  { actual: Refused.make({ ...full, code: "gone" }), expected: Refused.make(full), what: "another field" },
  { actual: Refused.make({ message: unavailable.message }), expected: unavailable, what: "another tag" },
  { actual: { errors: [gone] }, expected: { errors: [unavailable] }, what: "another message, inside an object" },
  { actual: Exit.fail(gone), expected: Exit.fail(unavailable), what: "another message, inside an exit" },
  {
    actual: Refused.make({ ...full, cause: gone }),
    expected: Refused.make({ ...full, cause: unavailable }),
    what: "another message, inside its cause",
  },
];

function tracked(pattern: string): readonly string[] {
  return execFileSync("git", ["ls-files", pattern], { encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "");
}

async function projectsWithoutSetup(config: string): Promise<readonly string[]> {
  const runner = await createVitest({ config: path.resolve(config), root: path.dirname(config), watch: false });
  const without = runner.projects.filter((project) => !project.config.setupFiles.includes(SETUP));
  await runner.close();
  return without.map((project) => `${config} ${project.name}`);
}

it.each(differing)(
  "a tagged error isn't equal to one with $what",
  { timeout: 30_000 },
  ({ actual, expected }: Compared) => {
    expect.hasAssertions();

    expect(actual).not.toStrictEqual(expected);
    expect({ actual }).not.toMatchObject({ actual: expected });
    expect([actual]).not.toContainEqual(expected);
    expect({ actual }).not.toStrictEqual(expect.objectContaining({ actual: expected }));
  },
);

it("a call with a tagged error isn't a call with one with another message", { timeout: 30_000 }, () => {
  expect.hasAssertions();

  const report = vi.fn<(error: unknown) => void>();
  report(gone);

  expect(report).not.toHaveBeenCalledWith(unavailable);
  expect(report).toHaveBeenCalledWith(StorageUnavailable.make({ message: gone.message }));
});

it("a tagged error equals one with the same tag, message, cause and fields", { timeout: 30_000 }, () => {
  expect.hasAssertions();

  const same = Refused.make(full);

  expect(same).toStrictEqual(Refused.make(full));
  expect({ same }).toMatchObject({ same: Refused.make(full) });
});

it("every Vitest project in the repo compares tagged errors whole", { timeout: 30_000 }, async () => {
  expect.hasAssertions();

  const configs = tracked("*vitest.config.*");
  const without: string[] = [];
  await Promise.all(
    configs.map(async (config) => {
      without.push(...(await projectsWithoutSetup(config)));
    }),
  );

  expect(configs).toContain("vitest.config.ts");
  expect(without).toStrictEqual([]);
});

it("no Playwright test handles Effect's errors, which Playwright's expect compares in part", {
  timeout: 30_000,
}, () => {
  expect.hasAssertions();

  const browserTests = tracked("*.browser.test.ts");
  const withEffect = browserTests.filter((file) => /from "(?:@effect\/|effect["/])/u.test(readFileSync(file, "utf8")));

  expect(browserTests).not.toStrictEqual([]);
  expect(withEffect).toStrictEqual([]);
});
