import { expect, it } from "vitest";
import { languages } from "../../app/modules/text/index.ts";
import { parseJson } from "../lib/json.ts";
import { readFileSync } from "node:fs";

interface Translated {
  readonly key: string;
  readonly english: string;
  readonly chinese: string;
}

const TERMS = new URL("../../app/modules/text/lib/chinese/terms.json", import.meta.url);
const SLOTS = /\{\w+\}/gu;
const NOT_PROSE = /\{\w+\}|cookout [a-z]+ [a-z-]+/gu;
const SHOWN_AS: ReadonlyMap<string, string> = new Map([["Ack", "Mark read"]]);
const NONE = 0;

function entriesOf(value: unknown): readonly (readonly [string, unknown])[] {
  if (typeof value !== "object" || value === null) {
    return [];
  }
  return Object.entries(value);
}

const terms = entriesOf(parseJson(readFileSync(TERMS, "utf8")));

function textIn(tag: string): readonly (readonly [string, string])[] {
  return languages.filter((each) => each.tag === tag).flatMap(({ text }) => Object.entries<string>(text));
}

function strings(): readonly Translated[] {
  const text = new Map(textIn("zh-CN"));
  return textIn("en").map(([key, english]) => ({ chinese: text.get(key) ?? "", english, key }));
}

function slotsOf(text: string): string {
  const slots = text.match(SLOTS) ?? [];
  return slots.toSorted((one, other) => one.localeCompare(other)).join(" ");
}

function stringsSaying(term: string): readonly Translated[] {
  const shown = SHOWN_AS.get(term) ?? term;
  const word = new RegExp(String.raw`\b${shown.replace(/y$/u, "(?:y|ies)")}s?\b`, "iu");
  return strings().filter(({ english }) => word.test(english.replaceAll(NOT_PROSE, "")));
}

it("each Chinese string has the slots its English has", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const wrong = strings().filter((each) => slotsOf(each.english) !== slotsOf(each.chinese));

  expect(wrong).toStrictEqual([]);
});

it.each(terms)("%s is %s in every string that says it", { timeout: 5000 }, (term, word) => {
  expect.hasAssertions();

  const saying = stringsSaying(term);

  expect(saying.length).toBeGreaterThan(NONE);
  expect(saying.filter((each) => !each.chinese.includes(String(word)))).toStrictEqual([]);
});
