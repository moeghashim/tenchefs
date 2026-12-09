import { expect, it } from "vitest";
import { handClock, handFocus } from "../../testing/web.ts";
import type { PageFocus } from "../../page-focus/index.ts";
import { createPageFocus } from "../../page-focus/index.ts";

const TWO_MINUTES = 120_000;
const A_MOMENT = 1;
const JUST_SHORT = TWO_MINUTES - A_MOMENT;

interface Watched {
  readonly answers: readonly boolean[];
  readonly page: PageFocus;
  readonly hand: ReturnType<typeof handFocus>;
  readonly advance: (millis: number) => void;
}

function watched(): Watched {
  const time = handClock();
  const hand = handFocus(time.clock);
  const page = createPageFocus(hand.adapter);
  const answers: boolean[] = [];
  page.subscribe(() => {
    answers.push(page.focused());
  });
  return { advance: time.advance, answers, hand, page };
}

it("a focused page with no input for 2 minutes is idle, so nobody can be looking", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { advance, answers, page } = watched();
  advance(JUST_SHORT);
  const atShort = page.focused();
  advance(A_MOMENT);

  expect([atShort, page.focused(), answers]).toStrictEqual([true, false, [false]]);
});

it("input before 2 minutes are up starts the 2 minutes again", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { advance, hand, page } = watched();
  advance(JUST_SHORT);
  hand.input();
  advance(JUST_SHORT);
  const atShort = page.focused();
  advance(A_MOMENT);

  expect([atShort, page.focused()]).toStrictEqual([true, false]);
});

it("input on an idle page makes it active again, and 2 minutes on with none it is idle again", {
  timeout: 5000,
}, () => {
  expect.hasAssertions();

  const { advance, answers, hand, page } = watched();
  advance(TWO_MINUTES);
  hand.input();
  const active = page.focused();
  advance(TWO_MINUTES);

  expect([active, page.focused(), answers]).toStrictEqual([true, false, [false, true, false]]);
});

it("input on an active page tells no subscriber", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { answers, hand } = watched();
  hand.input();
  hand.input();

  expect(answers).toStrictEqual([]);
});

it("an idle page that is blurred and focused again stays idle until input", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { advance, hand, page } = watched();
  advance(TWO_MINUTES);
  hand.blur();
  hand.focus();
  const idle = page.focused();
  hand.input();

  expect([idle, page.focused()]).toStrictEqual([false, true]);
});

it("a blurred or hidden page is not focused, whatever its input", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { hand, page } = watched();
  hand.blur();
  hand.input();
  const blurred = page.focused();
  hand.focus();
  hand.hide();
  hand.input();

  expect([blurred, page.focused()]).toStrictEqual([false, false]);
});
