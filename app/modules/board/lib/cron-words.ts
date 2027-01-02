import { listText, textOf } from "../../text/index.ts";
import type { PlainTextKey } from "../../text/index.ts";

const DAYS = [
  "cronWords.sun",
  "cronWords.mon",
  "cronWords.tue",
  "cronWords.wed",
  "cronWords.thu",
  "cronWords.fri",
  "cronWords.sat",
] as const;
const WEEK = 7;
const TWO = 2;
const FIELDS = 5;
const MINUTE = 0;
const HOUR = 1;
const DAY = 2;
const MONTH = 3;
const WEEKDAY = 4;
const WHOLE = /^\d+$/u;
const STEP = "*/";
const NAMED_DAYS: Readonly<Record<string, PlainTextKey>> = {
  "*": "cronWords.everyDay",
  "0,6": "cronWords.weekends",
  "1-5": "cronWords.weekdays",
};

interface Fields {
  readonly minute: string;
  readonly hour: string;
  readonly day: string;
  readonly month: string;
  readonly weekday: string;
}

function fieldAt(parts: readonly string[], index: number): string {
  return parts[index] ?? "";
}

function fieldsOf(cron: string): Fields | null {
  const parts = cron.trim().split(/\s+/u);
  if (parts.length !== FIELDS) {
    return null;
  }
  return {
    day: fieldAt(parts, DAY),
    hour: fieldAt(parts, HOUR),
    minute: fieldAt(parts, MINUTE),
    month: fieldAt(parts, MONTH),
    weekday: fieldAt(parts, WEEKDAY),
  };
}

function clockOf({ hour, minute }: Fields): string | null {
  if (!WHOLE.test(hour) || !WHOLE.test(minute)) {
    return null;
  }
  return `${hour.padStart(TWO, "0")}:${minute.padStart(TWO, "0")}`;
}

function dayName(part: string): string | null {
  if (!WHOLE.test(part)) {
    return null;
  }
  const day = DAYS[Number(part) % WEEK] ?? null;
  return day && textOf(day);
}

function weekdaysOf(weekday: string): string | null {
  const named = NAMED_DAYS[weekday] ?? null;
  if (named !== null) {
    return textOf(named);
  }
  const parts = weekday.split(",");
  const names = parts.map((part) => dayName(part)).filter((name) => name !== null);
  if (names.length < parts.length) {
    return null;
  }
  return listText(names);
}

function daysOf({ day, month, weekday }: Fields): string | null {
  if (month !== "*") {
    return null;
  }
  if (day === "*") {
    return weekdaysOf(weekday);
  }
  if (WHOLE.test(day) && weekday === "*") {
    return textOf("cronWords.dayOfMonth", { day });
  }
  return null;
}

function repeatingOf(fields: Fields): string | null {
  const rest = [fields.hour, fields.day, fields.month, fields.weekday];
  if (!rest.every((part) => part === "*")) {
    return null;
  }
  const minutes = fields.minute.slice(STEP.length);
  if (fields.minute.startsWith(STEP) && WHOLE.test(minutes)) {
    return textOf("cronWords.everyMinutes", { minutes });
  }
  if (WHOLE.test(fields.minute)) {
    return textOf("cronWords.everyHour", { minute: fields.minute.padStart(TWO, "0") });
  }
  return null;
}

export function cronWords(cron: string): string | null {
  const fields = fieldsOf(cron);
  if (fields === null) {
    return null;
  }
  const clock = clockOf(fields);
  const days = daysOf(fields);
  if (clock === null || days === null) {
    return repeatingOf(fields);
  }
  return textOf("cronWords.at", { clock, days });
}
