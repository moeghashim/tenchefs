import { expect, it, onTestFinished } from "vitest";
import { languages, listText, speak } from "../../text/index.ts";
import { cronWords } from "../../board/index.ts";

const [ENGLISH] = languages;

function speaking(tag: string): void {
  onTestFinished(() => {
    speak(ENGLISH);
  });
  speak(languages.find((language) => language.tag === tag) ?? ENGLISH);
}

it.each([
  ["0 10 * * 1,3", "周一和周三 · 10:00"],
  ["0 10 * * 1,3,5", "周一、周三和周五 · 10:00"],
])("in Chinese the schedule %s lists its days as %s", { timeout: 5000 }, (cron, words) => {
  expect.hasAssertions();

  speaking("zh-CN");

  expect(cronWords(cron)).toBe(words);
});

it("a list in English has no comma before its last item", { timeout: 5000 }, () => {
  expect.hasAssertions();

  expect(listText(["Mon", "Wed", "Fri"])).toBe("Mon, Wed and Fri");
});
