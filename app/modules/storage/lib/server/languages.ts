import { Effect, Predicate, Schema } from "effect";
import type { Fails } from "./errors.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { LanguageTag } from "../../../language/index.ts";
import type { MemoryState } from "./memory-state.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { isLanguageTag } from "../../../language/index.ts";
import { unreadable } from "./errors.ts";

interface LanguagesSection {
  readonly languageOf: (person: IdentityName) => Fails<LanguageTag | null>;
  readonly chooseLanguage: (person: IdentityName, language: LanguageTag | null) => Fails<void>;
}

interface MemoryLanguages extends LanguagesSection {
  readonly forgetLanguage: (person: IdentityName) => Effect.Effect<void>;
}

const LanguageColumn = Schema.String.pipe(Schema.refine(isLanguageTag));

const LanguageRow = Schema.Struct({ language: Schema.NullOr(LanguageColumn) });

function memoryLanguages(state: MemoryState): MemoryLanguages {
  const chosen = new Map<IdentityName, LanguageTag | null>();
  return {
    chooseLanguage: (person, language) =>
      Effect.andThen(
        state.ensureOpen,
        Effect.sync(() => {
          chosen.set(person, language);
        }),
      ),
    forgetLanguage: (person) =>
      Effect.sync(() => {
        chosen.delete(person);
      }),
    languageOf: (person) =>
      Effect.andThen(
        state.ensureOpen,
        Effect.sync(() => chosen.get(person) ?? null),
      ),
  };
}

function sqlLanguages(db: SqlDatabase): LanguagesSection {
  return {
    chooseLanguage: (person, language) => db.run("UPDATE identities SET language = ? WHERE name = ?", language, person),
    languageOf: (person) =>
      Effect.flatMap(db.get("SELECT language FROM identities WHERE name = ?", person), (row) => {
        if (Predicate.isUndefined(row)) {
          return Effect.succeed(null);
        }
        return Effect.mapBoth(Schema.decodeUnknownEffect(LanguageRow)(row), {
          onFailure: unreadable,
          onSuccess: ({ language }) => language,
        });
      }),
  };
}

export { type LanguagesSection, memoryLanguages, sqlLanguages };
