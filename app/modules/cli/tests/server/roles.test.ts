import { Effect, Layer } from "effect";
import { TestCookout, answer, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const TIME = String.raw`\d{4}-\d{2}-\d{2} \d{2}:\d{2} [+\-]\d{2}:\d{2}`;

const services = Layer.merge(testCookout(), commandLineServices);

const steps: readonly (readonly string[])[] = [
  ["role", "create", "proposal-reviewers"],
  ["role", "add", "proposal-reviewers", "ada"],
  ["role", "add", "proposal-reviewers", "reviewer"],
  ["role", "remove", "proposal-reviewers", "reviewer"],
  ["role", "rename", "proposal-reviewers", "reviewers"],
  ["role", "list"],
  ["role", "get", "reviewers"],
  ["role", "delete", "reviewers"],
];

it.effect("cookout role takes the role first and the identity second, and prints each change as text", () =>
  Effect.gen(function* manageRoles() {
    const cookout = yield* TestCookout;
    yield* cookout.createIdentity("ada", { kind: "human" });
    yield* cookout.createIdentity("reviewer");
    const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
    const printed = yield* Effect.forEach(
      steps,
      (args) => Effect.map(runCookout({ args, env, stdoutTerminal: true }), ({ stdout }) => stdout),
      ONE_AT_A_TIME,
    );

    const [created, added, addedSecond, removed, renamed, listed, got, deleted] = printed;

    expect([created, added, addedSecond, removed, renamed]).toStrictEqual([
      "Created @proposal-reviewers: none.",
      "Updated @proposal-reviewers: @ada.",
      "Updated @proposal-reviewers: @ada, @reviewer.",
      "Updated @proposal-reviewers: @ada.",
      "Renamed @reviewers: @ada.",
    ]);
    expect(listed).toMatch(/^ROLE\s+MEMBERS\n@reviewers\s+@ada$/v);
    expect(got).toMatch(
      new RegExp(String.raw`^Role:\s+@reviewers\nMembers:\s+@ada\nCreated by:\s+@admin\nCreated:\s+${TIME}$`, "v"),
    );
    expect(deleted).toBe("Deleted @reviewers: @ada.");
  }).pipe(Effect.provide(services)),
);

it.effect("cookout identity get lists the roles the identity is in", () =>
  Effect.gen(function* identityRoles() {
    const cookout = yield* TestCookout;
    yield* cookout.createIdentity("ada", { kind: "human" });
    yield* cookout.createIdentity("reviewer");
    yield* Effect.forEach(
      ["reviewers", "proposal-reviewers"],
      (name) =>
        Effect.andThen(
          answer(() => cookout.client.createRole({ name })),
          answer(() => cookout.client.addRoleMember(name, "ada")),
        ),
      ONE_AT_A_TIME,
    );
    const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
    const [ada, reviewer] = yield* Effect.forEach(
      ["ada", "reviewer"],
      (name) => runCookout({ args: ["identity", "get", name], env }),
      ONE_AT_A_TIME,
    );

    expect(ada).toMatchObject({
      exitCode: 0,
      stdoutJson: { identity: { name: "ada", roles: ["proposal-reviewers", "reviewers"] } },
    });
    expect(reviewer).toMatchObject({ exitCode: 0, stdoutJson: { identity: { name: "reviewer", roles: [] } } });
  }).pipe(Effect.provide(services)),
);
