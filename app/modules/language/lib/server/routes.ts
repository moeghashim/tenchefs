import { ChooseLanguageRequestSchema, LanguageResponseSchema } from "./wire.ts";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { Caller } from "../../../identities/server.ts";
import { Effect } from "effect";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import { Storage } from "../../../storage/server.ts";
import { languagePath } from "../../index.ts";

const FORBIDDEN = 403;

const humanOnly: Refusal = {
  code: "human_only",
  message: "Only a human identity has a language for the web app.",
  status: FORBIDDEN,
};

const callingPerson = Effect.flatMap(Caller, ({ kind, name }) => {
  if (kind === "human") {
    return Effect.succeed(name);
  }
  return Effect.fail(humanOnly);
});

const answered = HttpServerResponse.schemaJson(LanguageResponseSchema);

export const languageRoutes: readonly Route<Caller | Storage>[] = [
  {
    handle: () =>
      Effect.gen(function* getLanguageRoute() {
        const person = yield* callingPerson;
        const storage = yield* Storage;
        const language = yield* storage.languageOf(person);
        return yield* answered({ language });
      }),
    method: "GET",
    path: languagePath,
  },
  {
    handle: () =>
      Effect.gen(function* chooseLanguageRoute() {
        const person = yield* callingPerson;
        const { language } = yield* HttpServerRequest.schemaBodyJson(ChooseLanguageRequestSchema, { errors: "all" });
        const storage = yield* Storage;
        yield* storage.chooseLanguage(person, language);
        return yield* answered({ language });
      }),
    method: "PUT",
    path: languagePath,
  },
];
