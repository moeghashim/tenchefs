import { parseVerifyArgs, postVerifyResult } from "./lib/verify-result.ts";

const ARGV_START = 2;

const result = parseVerifyArgs({ args: process.argv.slice(ARGV_START) });
const posted = await postVerifyResult({ result });
console.log(
  `Posted verify result (${result.status}) to #${result.channel} as ${posted.message.author.name} (${posted.message.id})`,
);
