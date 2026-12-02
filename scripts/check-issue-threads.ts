import {
  formatIssueThreadReport,
  readBoardThreads,
  readGitHubIssues,
  runIssueThreadCheck,
} from "./lib/issue-threads.ts";
import { createCookoutClient } from "../app/modules/sdk/index.ts";

const DEFAULT_REPO = "moeghashim/tensquads-platform";
const FAILED = 1;

function repoFromArgv(): string {
  const prefix = "--repo=";
  const found = process.argv.find((arg) => arg.startsWith(prefix)) ?? "";
  const value = found.slice(prefix.length);
  if (value === "") {
    return DEFAULT_REPO;
  }
  return value;
}

const repo = repoFromArgv();
const client = createCookoutClient();

const result = await runIssueThreadCheck({
  readIssues: async () => {
    const issues = await readGitHubIssues({ repo });
    return issues;
  },
  readThreads: async () => {
    const threads = await readBoardThreads(client);
    return threads;
  },
  repo,
});

console.log(formatIssueThreadReport(result));
if (!result.ok) {
  process.exitCode = FAILED;
}
