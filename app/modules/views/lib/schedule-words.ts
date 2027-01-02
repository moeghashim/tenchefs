import type { PlainTextKey } from "../../text/index.ts";
import type { Refusal } from "../../sdk/index.ts";
import { scheduleTiming } from "../../scheduled-messages/index.ts";
import { textOf } from "../../text/index.ts";

const WORDS = {
  at_in_past: "scheduleWords.past",
  cron_invalid: "scheduleWords.invalidCron",
  cron_never_runs: "scheduleWords.neverRuns",
  time_zone_invalid: "scheduleWords.invalidTimeZone",
} as const satisfies Readonly<Partial<Record<Refusal["code"], PlainTextKey>>>;

function hasWords(code: string): code is keyof typeof WORDS {
  return Object.hasOwn(WORDS, code);
}

export function refusalWords(refusal: Refusal): string {
  const { code } = refusal;
  if (code === "cron_too_frequent") {
    return textOf("scheduleWords.tooFrequent", { minutes: scheduleTiming.minimumMinutes });
  }
  if (hasWords(code)) {
    return textOf(WORDS[code]);
  }
  return `${refusal.message} (${code})`;
}
