import type { MessageResponse } from "../../app/modules/sdk/index.ts";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { readCookoutConnection } from "../../app/modules/config/index.ts";

type VerifyStatus = "pass" | "fail";

interface VerifyResult {
  readonly channel: string;
  readonly status: VerifyStatus;
  readonly summary?: string | undefined;
  readonly commit?: string | undefined;
  readonly runUrl?: string | undefined;
}

type VerifyEnv = Readonly<Record<string, string | undefined>>;

interface ParseVerifyInput {
  readonly args: readonly string[];
  readonly env?: VerifyEnv | undefined;
}

interface PostVerifyInput {
  readonly result: VerifyResult;
  readonly env?: VerifyEnv | undefined;
}

const SHORT_SHA_LENGTH = 7;
const FIRST = 0;
const NEXT = 1;
const FLAG_PREFIX = "--";
const EMPTY_ENV: VerifyEnv = {};

function trimmed(value: string | undefined): string {
  return (value ?? "").trim();
}

function isVerifyStatus(value: string): value is VerifyStatus {
  return value === "pass" || value === "fail";
}

function optionAt(args: readonly string[], index: number, name: string): string | null {
  const inlinePrefix = `${FLAG_PREFIX}${name}=`;
  const current = args[index] ?? "";
  if (current.startsWith(inlinePrefix)) {
    return current.slice(inlinePrefix.length);
  }
  if (current === `${FLAG_PREFIX}${name}`) {
    return args[index + NEXT] ?? "";
  }
  return null;
}

function readOption(args: readonly string[], name: string): string {
  for (let index = FIRST; index < args.length; index += NEXT) {
    const found = optionAt(args, index, name);
    if (found !== null) {
      return found;
    }
  }
  return "";
}

function githubRunUrl(env: VerifyEnv): string {
  const server = trimmed(env["GITHUB_SERVER_URL"]);
  const repository = trimmed(env["GITHUB_REPOSITORY"]);
  const runId = trimmed(env["GITHUB_RUN_ID"]);
  if (server === "" || repository === "" || runId === "") {
    return "";
  }
  return `${server}/${repository}/actions/runs/${runId}`;
}

function withOptional(
  base: VerifyResult,
  fields: { readonly commit: string; readonly runUrl: string; readonly summary: string },
): VerifyResult {
  const result: {
    channel: string;
    status: VerifyStatus;
    commit?: string;
    runUrl?: string;
    summary?: string;
  } = { channel: base.channel, status: base.status };
  if (fields.commit !== "") {
    result.commit = fields.commit;
  }
  if (fields.runUrl !== "") {
    result.runUrl = fields.runUrl;
  }
  if (fields.summary !== "") {
    result.summary = fields.summary;
  }
  return result;
}

function firstNonEmpty(primary: string, fallback: string): string {
  if (primary !== "") {
    return primary;
  }
  return fallback;
}

function optionalFrom(
  args: readonly string[],
  env: VerifyEnv,
): { readonly commit: string; readonly runUrl: string; readonly summary: string } {
  return {
    commit: firstNonEmpty(trimmed(readOption(args, "commit")), trimmed(env["GITHUB_SHA"])),
    runUrl: firstNonEmpty(trimmed(readOption(args, "run-url")), githubRunUrl(env)),
    summary: trimmed(readOption(args, "summary")),
  };
}

function parseVerifyArgs(input: ParseVerifyInput): VerifyResult {
  const { args, env = EMPTY_ENV } = input;
  const channel = trimmed(readOption(args, "channel"));
  if (channel === "") {
    throw new Error("Missing required --channel <building-block> option.");
  }
  const status = trimmed(readOption(args, "status"));
  if (!isVerifyStatus(status)) {
    throw new Error('Missing or invalid --status option: expected "pass" or "fail".');
  }
  return withOptional({ channel, status }, optionalFrom(args, env));
}

function statusLabel(status: VerifyStatus): string {
  if (status === "pass") {
    return "PASS";
  }
  return "FAIL";
}

function commitSuffix(commit: string): string {
  if (commit === "") {
    return "";
  }
  return ` (${commit.slice(FIRST, SHORT_SHA_LENGTH)})`;
}

function formatVerifyMessage(result: VerifyResult): string {
  const header = `verify: ${statusLabel(result.status)}${commitSuffix(trimmed(result.commit))}`;
  const parts: string[] = [header];
  const summary = trimmed(result.summary);
  if (summary !== "") {
    parts.push(summary);
  }
  const runUrl = trimmed(result.runUrl);
  if (runUrl !== "") {
    parts.push(runUrl);
  }
  return parts.join(" — ");
}

function connectionFrom(env: VerifyEnv | undefined): { readonly token: string; readonly url: string } {
  const connection = readCookoutConnection(env);
  const url = trimmed(connection.url);
  if (url === "") {
    throw new Error("COOKOUT_URL is required to post a verify result.");
  }
  const token = trimmed(connection.token);
  if (token === "") {
    throw new Error("COOKOUT_TOKEN is required to post a verify result.");
  }
  return { token, url };
}

async function postVerifyResult(input: PostVerifyInput): Promise<MessageResponse> {
  const { env, result } = input;
  const { token, url } = connectionFrom(env);
  const client = createCookoutClient({ env: EMPTY_ENV, token, url });
  const response = await client.createMessage({
    channel: result.channel,
    text: formatVerifyMessage(result),
  });
  return response;
}

export { parseVerifyArgs, postVerifyResult };
