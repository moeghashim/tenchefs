import { Array as Arr, Effect, Option, Order, Predicate } from "effect";
import type { RoleMention, RoleName } from "../../index.ts";
import type { Storage, StorageUnavailable } from "../../../storage/server.ts";
import { isRoleName, reservedRoleName } from "../../index.ts";
import type { Identity } from "../../../identities/index.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

interface Asked {
  readonly role: RoleName;
  readonly members: readonly string[] | "own-agents";
}

interface Reaching {
  readonly storage: Storage["Service"];
  readonly author: Identity;
  readonly names: readonly string[];
}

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

function reaches(author: Identity, { members }: Asked, identity: Identity): boolean {
  if (members === "own-agents") {
    return ownAgent(author, identity);
  }
  return members.includes(identity.name) && (identity.kind === "human" || ownedByAuthor(author, identity));
}

function askedOf(storage: Storage["Service"], role: RoleName): Fails<Option.Option<Asked>> {
  if (role === reservedRoleName) {
    return Effect.succeedSome({ members: "own-agents", role });
  }
  return Effect.map(storage.findRole(role), (found) =>
    Option.map(Option.fromUndefinedOr(found), ({ members }) => ({ members, role })),
  );
}

function reachedBy(identities: readonly Identity[], author: Identity, asked: Asked): RoleMention {
  const reached = Arr.filter(
    identities,
    (identity) => mentionable(author, identity) && reaches(author, asked, identity),
  );
  return { reached: Arr.map(Arr.sort(reached, byName), ({ name }) => name), role: asked.role };
}

function roleMentionsIn({ author, names, storage }: Reaching): Fails<readonly RoleMention[]> {
  return Effect.gen(function* reachAtPostTime() {
    const roles = yield* Effect.forEach(Arr.filter(names, isRoleName), (role) => askedOf(storage, role), ONE_AT_A_TIME);
    const asked = Arr.getSomes(roles);
    if (!Arr.isReadonlyArrayNonEmpty(asked)) {
      return [];
    }
    const identities = yield* storage.listIdentities();
    return Arr.map(asked, (role) => reachedBy(identities, author, role));
  });
}

export { roleMentionsIn };
