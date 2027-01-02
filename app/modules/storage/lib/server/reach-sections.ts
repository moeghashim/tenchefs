import { memoryLanguages, sqlLanguages } from "./languages.ts";
import { memoryPresence, sqlPresence } from "./presence.ts";
import { memoryTriggers, sqlTriggers } from "./triggers.ts";
import { Effect } from "effect";
import type { IdentityName } from "../../../identities/index.ts";
import type { LanguagesSection } from "./languages.ts";
import type { MemoryState } from "./memory-state.ts";
import type { PresenceSection } from "./presence.ts";
import type { SealingDatabase } from "./sealed-secrets.ts";
import type { TriggersSection } from "./triggers.ts";

type ReachSections = PresenceSection & TriggersSection & LanguagesSection;

type MemoryReachSections = ReachSections & {
  readonly dropPresence: (identity: IdentityName) => Effect.Effect<void>;
};

function memoryReach(state: MemoryState): MemoryReachSections {
  const { dropPresence, ...presence } = memoryPresence(state);
  const { dropTrigger, ...triggers } = memoryTriggers(state);
  const { forgetLanguage, ...languages } = memoryLanguages(state);
  return {
    ...languages,
    ...presence,
    ...triggers,
    dropPresence: (identity) =>
      Effect.all([dropPresence(identity), dropTrigger(identity), forgetLanguage(identity)], {
        concurrency: 1,
        discard: true,
      }),
  };
}

function sqlReach(sealing: SealingDatabase): ReachSections {
  return { ...sqlLanguages(sealing.db), ...sqlPresence(sealing.db), ...sqlTriggers(sealing) };
}

export { type ReachSections, memoryReach, sqlReach };
