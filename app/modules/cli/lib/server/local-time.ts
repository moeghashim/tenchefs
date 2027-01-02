import { Array as Arr, DateTime, Option, Predicate, Record as Rec, String as Str, pipe } from "effect";
import type { IsoTime } from "../../../time/index.ts";
import { isIsoTime } from "../../../time/index.ts";

const MINUTE_LENGTH = "YYYY-MM-DDTHH:MM".length;
const OFFSET_LENGTH = "+HH:MM".length;
const TIME_IN_A_SENTENCE = /(?<time>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)/u;
const WRITTEN_BY_PEOPLE: ReadonlySet<string> = new Set([
  "data",
  "description",
  "displayName",
  "schema",
  "text",
  "title",
]);

function localTime(time: IsoTime): string {
  return DateTime.formatIsoOffset(DateTime.setZone(DateTime.makeUnsafe(time), DateTime.zoneMakeLocal()));
}

function timeText(time: IsoTime): string {
  const local = localTime(time);
  const minute = pipe(local, Str.takeLeft(MINUTE_LENGTH), Str.replace("T", " "));
  return `${minute} ${Str.takeRight(OFFSET_LENGTH)(local)}`;
}

function sentenceText(sentence: string): string {
  const parts = Arr.map(Str.split(TIME_IN_A_SENTENCE)(sentence), (part) =>
    Option.match(Option.liftPredicate(part, isIsoTime), { onNone: () => part, onSome: timeText }),
  );
  return Arr.join(parts, "");
}

function localField(localize: (value: unknown) => unknown): (value: unknown, key: string) => unknown {
  return (value, key) => {
    if (WRITTEN_BY_PEOPLE.has(key)) {
      return value;
    }
    if (key === "message" && Predicate.isString(value)) {
      return sentenceText(value);
    }
    return localize(value);
  };
}

function withLocalTimes(value: unknown): unknown {
  if (Predicate.isString(value)) {
    return Option.match(Option.liftPredicate(value, isIsoTime), { onNone: () => value, onSome: localTime });
  }
  if (Arr.isArray(value)) {
    return Arr.map(value, withLocalTimes);
  }
  if (Predicate.isObject(value)) {
    return Rec.map(value, localField(withLocalTimes));
  }
  return value;
}

export { sentenceText, timeText, withLocalTimes };
