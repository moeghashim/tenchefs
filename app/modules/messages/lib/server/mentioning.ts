import { Array as Arr, Effect, Option, String as Str, pipe } from "effect";
import type { Identity, IdentityName } from "../../../identities/index.ts";
import type { Storage, StorageUnavailable } from "../../../storage/server.ts";
import type { Message } from "../../index.ts";
import type { RoleMention } from "../../../roles/index.ts";
import { isIdentityName } from "../../../identities/index.ts";
import { mentionPattern } from "../../index.ts";
import { roleMentionsIn } from "../../../roles/server.ts";

interface Mentions {
  readonly mentions: readonly IdentityName[];
  readonly roleMentions?: readonly RoleMention[];
}

interface Asking {
  readonly author: Identity;
  readonly storage: Storage["Service"];
  readonly text: string;
}

function mentionedNames(text: string): readonly string[] {
  return pipe(text, Str.match(mentionPattern), Option.map(Arr.dedupe), Option.getOrElse(Arr.empty));
}

function unknownMentionsIn({ mentions, roleMentions = [], text }: Message): readonly string[] {
  return Arr.filter(
    mentionedNames(text),
    (name) =>
      !Arr.some(mentions, (mentioned) => mentioned === name) && !Arr.some(roleMentions, ({ role }) => role === name),
  );
}

function withRoles(direct: readonly IdentityName[], roleMentions: readonly RoleMention[]): Mentions {
  if (!Arr.isReadonlyArrayNonEmpty(roleMentions)) {
    return { mentions: direct };
  }
  const reached = Arr.flatMap(roleMentions, ({ reached: names }) => names);
  return { mentions: Arr.dedupe([...direct, ...reached]), roleMentions };
}

function mentionsOf({ author, storage, text }: Asking): Effect.Effect<Mentions, StorageUnavailable> {
  const names = mentionedNames(text);
  return Effect.map(roleMentionsIn({ author, names, storage }), (roleMentions) =>
    withRoles(Arr.filter(names, isIdentityName), roleMentions),
  );
}

export { type Mentions, mentionsOf, unknownMentionsIn };
