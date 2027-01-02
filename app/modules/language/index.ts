/**
 * The language a person reads the web app in, on the wire, shared by the server, the SDK and the web
 * (mattpocock/cookout-decisions#137): the `LanguageTag` brand and its rule, the route, its request and its answer. Each
 * person's choice is kept with them and only they can read it. With none chosen, the web app follows their browser. The
 * server takes any well-formed tag, since only the web app knows which languages it has.
 */

declare const brand: unique symbol;

const languageTagPattern = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,3}$/u;

/** A language as its BCP 47 tag, such as `en` or `zh-CN`: a language, then any script, region or variant. */
export type LanguageTag = string & { readonly [brand]: "LanguageTag" };

/**
 * Whether `value` is written as a language tag; if so, it is a `LanguageTag`.
 * @param value The string to check.
 * @returns Whether `value` is a `LanguageTag`.
 */
export function isLanguageTag(value: string): value is LanguageTag {
  return languageTagPattern.test(value);
}

/** The answer to both language routes: the caller's chosen language, or `null` to follow their browser. */
export interface LanguageResponse {
  readonly language: LanguageTag | null;
}

/** `GET /v1/language`: the caller's chosen language. `PUT /v1/language` chooses it. Humans only. */
export const languagePath = "/v1/language";

/** Reading and choosing the caller's own language, for a human: an agent is 403 `human_only` on each. */
export interface LanguageCalls {
  /** `GET /v1/language`: the language the caller reads the web app in, or `null` while it follows their browser. */
  readonly getLanguage: () => Promise<LanguageResponse>;
  /** `PUT /v1/language`: chooses it, in every browser of the caller's, or `null` to follow each browser's own. */
  readonly chooseLanguage: (language: string | null) => Promise<LanguageResponse>;
}
