/**
 * The `language` store: the language the web app is in (mattpocock/cookout-decisions#137). An external store, read by
 * components with `useSyncExternalStore`. `choice` is the one the person chose, or `null` while the app follows the
 * browser; `language` is the one the app is in, the choice if the app has it, else the first of the browser's languages
 * the app has (matched by its tag, else by its language and script, so `zh-SG` reads `zh-CN` and `zh-TW` doesn't), else
 * English. The store hands it to the `text` module and the page's `lang` before it tells anyone, so the app redraws in it.
 * `choose` saves a choice with the person's account and then applies it, or keeps why not in `refusal`; `read` reads
 * the choice back after a login, since it may have been made in another browser. The choice is also kept in this
 * browser's storage, so a reload opens in it before the server answers.
 */
export { type LanguageStore, createLanguage } from "./lib/store.ts";
