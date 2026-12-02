import { expect, it } from "vitest";
import { parseVerifyArgs } from "../lib/verify-result.ts";

it("parseVerifyArgs reads channel, status, summary, commit and run url from flags and github env (BRD-14)", {
  timeout: 1000,
}, () => {
  expect.hasAssertions();

  const parsed = parseVerifyArgs({
    args: ["--channel=petra", "--status=pass", "--summary=all checks green"],
    env: {
      GITHUB_REPOSITORY: "moeghashim/tensquads-platform",
      GITHUB_RUN_ID: "99",
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_SHA: "1234567890abcdef",
    },
  });

  expect(parsed).toStrictEqual({
    channel: "petra",
    commit: "1234567890abcdef",
    runUrl: "https://github.com/moeghashim/tensquads-platform/actions/runs/99",
    status: "pass",
    summary: "all checks green",
  });
});

it("parseVerifyArgs accepts explicit --commit and --run-url flags (BRD-14)", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const parsed = parseVerifyArgs({
    args: ["--channel", "machu", "--status", "fail", "--commit", "deadbeef", "--run-url", "https://ci.example/runs/7"],
    env: {},
  });

  expect(parsed).toStrictEqual({
    channel: "machu",
    commit: "deadbeef",
    runUrl: "https://ci.example/runs/7",
    status: "fail",
  });
});

it("parseVerifyArgs rejects missing channel or invalid status (BRD-14)", { timeout: 1000 }, () => {
  expect.hasAssertions();

  expect(() => parseVerifyArgs({ args: ["--status=pass"], env: {} })).toThrow(/channel/u);
  expect(() => parseVerifyArgs({ args: ["--channel=petra", "--status=maybe"], env: {} })).toThrow(/status/u);
});
