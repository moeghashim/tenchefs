import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const RELEASE_YML = ".github/workflows/release.yml";
const APP_TOKEN = `\${{ steps.app-token.outputs.token }}`;
const APP_ID = `\${{ secrets.RELEASE_APP_ID }}`;
const APP_PRIVATE_KEY = `\${{ secrets.RELEASE_APP_PRIVATE_KEY }}`;

function releaseJob(): string {
  const text = readFileSync(RELEASE_YML, "utf8");
  return text.slice(text.indexOf("\n  release:\n"));
}

function step(job: string, name: string): string {
  return job.split("\n      - ").find((piece) => piece.startsWith(`name: ${name}\n`)) ?? "";
}

it("the Version Packages pull request is opened with the Release App's token, so its Check isn't held for approval", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const changesets = step(releaseJob(), "Open or update the Version Packages pull request");

  expect(changesets).toContain(`          GITHUB_TOKEN: ${APP_TOKEN}\n`);
  expect(changesets).not.toContain("secrets.GITHUB_TOKEN");
});

it("only the changesets step gets the Release App's token: moving main and deploying keep the workflow's own", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const text = readFileSync(RELEASE_YML, "utf8");

  expect(text).toContain(APP_TOKEN);
  expect(text.indexOf(APP_TOKEN)).toBe(text.lastIndexOf(APP_TOKEN));
});

it("the release job's checkout keeps no credentials, so changesets pushes its branch with the App's token", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();
  expect(releaseJob()).toMatch(
    /- uses: actions\/checkout@v4\n {8}with:\n(?: {10}.+\n)*? {10}persist-credentials: false\n/u,
  );
});

it("the token is minted by create-github-app-token pinned to a commit, from the two Release App secrets, for this repository only", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const mint = step(releaseJob(), "Mint the Release App's token");

  expect(mint).toMatch(/uses: actions\/create-github-app-token@[0-9a-f]{40} # v\d/u);
  expect(mint).toContain("        id: app-token\n");
  expect(mint).toContain(`client-id: ${APP_ID}`);
  expect(mint).toContain(`private-key: ${APP_PRIVATE_KEY}`);
  expect(mint).toContain(`repositories: \${{ github.event.repository.name }}`);
});

it("a missing Release App secret fails the release job naming it, never falling back to the workflow's token", {
  timeout: 10_000,
}, () => {
  expect.hasAssertions();

  const job = releaseJob();
  const guard = step(job, "Check the Release App's secrets");

  expect(guard).toContain(`RELEASE_APP_ID: ${APP_ID}`);
  expect(guard).toContain(`RELEASE_APP_PRIVATE_KEY: ${APP_PRIVATE_KEY}`);
  expect(guard).toContain(`echo "::error::the repository secret $name is not set`);
  expect(guard).toContain(`exit "$missing"`);
  expect(job.indexOf("Check the Release App's secrets")).toBeLessThan(job.indexOf("Mint the Release App's token"));
});
