import { Array as Arr, DateTime, Effect, Option, Predicate, Record as Rec } from "effect";
import type { IsoTime } from "../../../time/index.ts";
import { TestClock } from "effect/testing";
import { isIsoTime } from "../../../time/index.ts";
import { isoTimeOf } from "../../../time/server.ts";

function isoTime(value: string): IsoTime {
  return Option.getOrThrow(Option.liftPredicate(value, isIsoTime));
}

const testStartTime: IsoTime = isoTime("2026-01-01T00:00:00.000Z");

const fixtureTime: IsoTime = testStartTime;

const startTestClock: Effect.Effect<void> = TestClock.setTime(
  DateTime.toEpochMillis(DateTime.makeUnsafe(testStartTime)),
);

const currentTime: Effect.Effect<IsoTime> = Effect.map(DateTime.now, isoTimeOf);

function printedTime(time: IsoTime): string {
  return DateTime.formatIsoOffset(DateTime.setZone(DateTime.makeUnsafe(time), DateTime.zoneMakeLocal()));
}

function asPrinted(answer: unknown): unknown {
  if (Predicate.isString(answer)) {
    return Option.match(Option.liftPredicate(answer, isIsoTime), { onNone: () => answer, onSome: printedTime });
  }
  if (Arr.isArray(answer)) {
    return Arr.map(answer, asPrinted);
  }
  if (Predicate.isObject(answer)) {
    return Rec.map(answer, asPrinted);
  }
  return answer;
}

export { asPrinted, currentTime, fixtureTime, isoTime, startTestClock, testStartTime };
