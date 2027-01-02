import type { TextKey } from "./english.ts";
import { chinese } from "./chinese.ts";
import { english } from "./english.ts";

interface Language {
  readonly tag: string;
  readonly name: string;
  readonly text: Readonly<Partial<Record<TextKey, string>>>;
}

const languages: readonly [Language, ...(readonly Language[])] = [
  { name: "English", tag: "en", text: english },
  { name: "简体中文", tag: "zh-CN", text: chinese },
];

export { type Language, languages };
