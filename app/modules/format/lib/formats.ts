import { spoken } from "../../text/index.ts";

interface Locales {
  readonly clock: string;
  readonly dates: string;
}

interface Formats {
  readonly ago: Intl.RelativeTimeFormat;
  readonly clock: Intl.DateTimeFormat;
  readonly date: Intl.DateTimeFormat;
  readonly dateTime: Intl.DateTimeFormat;
  readonly dayMonth: Intl.DateTimeFormat;
  readonly full: Intl.DateTimeFormat;
  readonly hourMinute: Intl.DateTimeFormat;
  readonly isoDay: Intl.DateTimeFormat;
  readonly weekday: Intl.DateTimeFormat;
}

const ENGLISH = "en";
const IN_ENGLISH: Locales = { clock: "en-US", dates: "en-GB" };
const DAY_MONTH = { day: "numeric", month: "short" } as const;
const HOUR_MINUTE = { hour: "2-digit", hourCycle: "h23", minute: "2-digit" } as const;
const ISO_DAY = { day: "2-digit", month: "2-digit", year: "numeric" } as const;

const made = new Map<string, Formats>();

function localesOf(tag: string): Locales {
  if (tag === ENGLISH) {
    return IN_ENGLISH;
  }
  return { clock: tag, dates: tag };
}

function formatsIn(tag: string): Formats {
  const { clock, dates } = localesOf(tag);
  return {
    ago: new Intl.RelativeTimeFormat(tag),
    clock: new Intl.DateTimeFormat(clock, { hour: "numeric", minute: "2-digit" }),
    date: new Intl.DateTimeFormat(dates, { day: "numeric", month: "long" }),
    dateTime: new Intl.DateTimeFormat(dates, { ...DAY_MONTH, ...HOUR_MINUTE }),
    dayMonth: new Intl.DateTimeFormat(dates, DAY_MONTH),
    full: new Intl.DateTimeFormat(dates, { dateStyle: "full", timeStyle: "short" }),
    hourMinute: new Intl.DateTimeFormat(dates, HOUR_MINUTE),
    isoDay: new Intl.DateTimeFormat("en-CA", ISO_DAY),
    weekday: new Intl.DateTimeFormat(dates, { weekday: "long" }),
  };
}

function formats(): Formats {
  const { tag } = spoken();
  const found = made.get(tag) ?? formatsIn(tag);
  made.set(tag, found);
  return found;
}

function datesIn(shape: Readonly<Intl.DateTimeFormatOptions>): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(localesOf(spoken().tag).dates, shape);
}

export { datesIn, formats };
