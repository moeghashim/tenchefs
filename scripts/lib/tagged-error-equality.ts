import { expect } from "vitest";
import { isNativeError } from "node:util/types";

type Testers = Parameters<typeof expect.addEqualityTesters>[number];

const FIRST = 0;
const UNEQUAL = [false];

function isEffectError(value: unknown): value is Error {
  return isNativeError(value) && Symbol.iterator in value;
}

const unregistered: Testers = [
  function unequalMessageOrCause(
    actual: unknown,
    expected: unknown,
    testers: readonly Testers[number][],
  ): boolean | undefined {
    return UNEQUAL.find(
      () =>
        isEffectError(actual) &&
        isEffectError(expected) &&
        !(actual.message === expected.message && this.equals(actual.cause, expected.cause, [...testers])),
    );
  },
];

function compareTaggedErrorsWhole(): void {
  expect.addEqualityTesters(unregistered.splice(FIRST));
}

export { compareTaggedErrorsWhole };
