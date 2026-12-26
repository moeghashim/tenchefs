import { Array as Arr, Effect, Option, Order, Predicate } from "effect";
import type { RoleMention, RoleName } from "../../index.ts";
import type { Storage, StorageUnavailable } from "../../../storage/server.ts";
import { hereName, isRoleName, reservedRoleName } from "../../index.ts";
import type { Identity } from "../../../identities/index.ts";
import type { MessageId } from "../../../messages/index.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

interface Asked {
  readonly role: RoleName;
  readonly reaches: (identity: Identity) => boolean;
}

interface Reaching {
  readonly storage: Storage["Service"];
  readonly author: Identity;
  readonly names: readonly string[];
  readonly replyTo: MessageId | undefined;
}

type Asking = Omit<Reaching, "names">;

const ONE_AT_A_TIME = { concurrency: 1 } as const;

const byName: Order.Order<Identity> = Order.mapInput(Order.String, (identity: Identity) => identity.name);

function mentionable(author: Identity, identity: Identity): boolean {
  return (
    identity.name !== author.name &&
    identity.deactivated !== true &&
    !(identity.kind === "agent" && identity.noReply === true)
  );
}

function ownedByAuthor(author: Identity, identity: Identity): boolean {
  return author.kind === "human" && identity.kind === "agent" && identity.owner === author.name;
}

function ownAgent(author: Identity, identity: Identity): boolean {
  return ownedByAuthor(author, identity) && identity.kind === "agent" && Predicate.isUndefined(identity.broughtInBy);
}

function memberReached(author: Identity, members: readonly string[], identity: Identity): boolean {
  return members.includes(identity.name) && (identity.kind === "human" || ownedByAuthor(author, identity));
}

function askedHere({ author, replyTo, storage }: Asking, role: RoleName): Fails<Option.Option<Asked>> {
  if (author.kind !== "human" || Predicate.isUndefined(replyTo)) {
    return Effect.succeedNone;
  }
  return Effect.map(storage.listThreadFollowers(replyTo), (followers) =>
    Option.some({ reaches: (identity) => followers.includes(identity.name), role }),
  );
}

function askedOf(asking: Asking, role: RoleName): Fails<Option.Option<Asked>> {
  const { author, storage } = asking;
  if (role === reservedRoleName) {
    return Effect.succeedSome({ reaches: (identity) => ownAgent(author, identity), role });
  }
  if (role === hereName) {
    return askedHere(asking, role);
  }
  return Effect.map(storage.findRole(role), (found) =>
    Option.map(Option.fromUndefinedOr(found), ({ members }) => ({
      reaches: (identity) => memberReached(author, members, identity),
      role,
    })),
  );
}

function reachedBy(identities: readonly Identity[], author: Identity, asked: Asked): RoleMention {
  const reached = Arr.filter(identities, (identity) => mentionable(author, identity) && asked.reaches(identity));
  return { reached: Arr.map(Arr.sort(reached, byName), ({ name }) => name), role: asked.role };
}

function roleMentionsIn({ names, ...asking }: Reaching): Fails<readonly RoleMention[]> {
  return Effect.gen(function* reachAtPostTime() {
    const roles = yield* Effect.forEach(Arr.filter(names, isRoleName), (role) => askedOf(asking, role), ONE_AT_A_TIME);
    const asked = Arr.getSomes(roles);
    if (!Arr.isReadonlyArrayNonEmpty(asked)) {
      return [];
    }
    const identities = yield* asking.storage.listIdentities();
    return Arr.map(asked, (role) => reachedBy(identities, asking.author, role));
  });
}

export { roleMentionsIn };
