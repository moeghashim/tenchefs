import { Argument, Command, Flag } from "effect/cli";
import type {
  CreateIdentityRequest,
  IdentityResponse,
  IdentityWithLoginLinkResponse,
} from "../../../identities/index.ts";
import { Effect, Option } from "effect";
import { answer, answered, stillJson } from "./output.ts";
import { deactivation, identitiesAnswer, identityAnswer } from "./handles.ts";
import { identityNoReplyCommand, identityOfflineAlertsCommand } from "./identity-no-reply.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import { callServer } from "./adapters/sdk.ts";
import { identityKinds } from "../../../identities/index.ts";
import { identitySessionsCommand } from "./identity-sessions.ts";
import { identityTriggerCommand } from "./identity-trigger.ts";
import { isDeactivationOfferId } from "../../../inbox/index.ts";

const NOTHING = {};

const agentDisplayNameMissing: CallFailure = {
  code: "usage",
  message: "A new agent needs a display name: add --display-name, such as --display-name 'Triage bot'.",
};

function created(
  request: CreateIdentityRequest,
): ReturnType<typeof callServer<IdentityResponse | IdentityWithLoginLinkResponse>> {
  const { kind, ...agent } = request;
  return Effect.gen(function* createAsCaller() {
    const { identity } = yield* callServer((client) => client.whoami());
    if (identity.kind === "agent" && kind === "agent") {
      return yield* callServer((client) => client.createAgentForOwner(agent));
    }
    return yield* callServer((client) => client.createIdentity(request));
  });
}

function adminSent(admin: boolean): Pick<CreateIdentityRequest, "admin"> {
  if (admin) {
    return { admin };
  }
  return NOTHING;
}

const identityName = Argument.String("name").pipe(Argument.withDescription("The identity's name."));

const identityCreateCommand = Command.make(
  "create",
  {
    admin: Flag.Boolean("admin").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Create the person as an admin. A human only."),
    ),
    description: Flag.String("description").pipe(
      Flag.optional,
      Flag.withDescription("What the agent handles, such as 'Runs the build': 1-500 characters. An agent only."),
    ),
    displayName: Flag.String("display-name").pipe(
      Flag.optional,
      Flag.withDescription(
        "The name shown beside @name, such as 'Ada Lovelace': 1-80 characters after trimming. Required for an agent.",
      ),
    ),
    kind: Flag.Literals("kind", identityKinds).pipe(
      Flag.withDescription("human for a person, agent for a program. It never changes."),
    ),
    name: identityName,
    owner: Flag.String("owner").pipe(
      Flag.optional,
      Flag.withDescription(
        "The human who owns the agent (admin only, unless it is you, or your owner when you are an agent). Left out, you own it, or your owner does. A human has no owner.",
      ),
    ),
  },
  ({ admin, description, displayName, kind, name, owner }) => {
    if (kind === "agent" && Option.isNone(displayName)) {
      return answered({ effect: Effect.fail(agentDisplayNameMissing), text: stillJson });
    }
    const withOwner = Option.match(owner, { onNone: () => NOTHING, onSome: (value) => ({ owner: value }) });
    const named = Option.match(displayName, { onNone: () => NOTHING, onSome: (value) => ({ displayName: value }) });
    const described = Option.match(description, { onNone: () => NOTHING, onSome: (value) => ({ description: value }) });
    const request = { kind, name, ...adminSent(admin), ...withOwner, ...named, ...described };
    return answered({ effect: created(request), text: stillJson });
  },
).pipe(
  Command.withDescription(
    "Create an identity. Only an admin creates humans, who get no token: their one-time login link (15 minutes) is shown this once. Any human creates agents it owns, with no token: make it a key with `cookout agent-key create`, or it joins with `cookout join --as`. An agent creates agents for its owner, brought in by it, which join with `cookout join --as`, which you approve.",
  ),
);

const identityListCommand = Command.make(
  "list",
  {
    deactivated: Flag.Boolean("deactivated").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Also list deactivated identities, marked deactivated: true."),
    ),
  },
  ({ deactivated }) => {
    if (deactivated) {
      return answered({ effect: identitiesAnswer({ include: "deactivated" }), text: stillJson });
    }
    return answered({ effect: identitiesAnswer({}), text: stillJson });
  },
).pipe(
  Command.withDescription(
    "List every active identity with its kind, owner, description and presence (online, or when it was last seen), sorted by name.",
  ),
);

const identityDeactivateCommand = Command.make("deactivate", { name: identityName }, ({ name }) =>
  answered({ effect: deactivation(name), text: stillJson }),
).pipe(
  Command.withDescription(
    "Deactivate an identity (admin, a human for their own agents, or an agent for the agents it brought in). Its tokens stop working, and its messages and name stay; a human's agents stay active. On a command's handler it warns on stderr that the command stops replying.",
  ),
);

const identityDeleteCommand = Command.make("delete", { name: identityName }, ({ name }) =>
  answer({ call: (client) => client.deleteIdentity(name), text: stillJson }),
).pipe(
  Command.withDescription(
    "Delete an identity that has no messages (admin only), with its tokens, read positions, subscriptions and follows. One with messages is refused: deactivate it instead.",
  ),
);

const identityReactivateCommand = Command.make("reactivate", { name: identityName }, ({ name }) =>
  answer({ call: (client) => client.reactivateIdentity(name), text: stillJson }),
).pipe(
  Command.withDescription(
    "Reactivate a deactivated identity (admin, or a human for their own agents). No token is shown: a person logs in again with a login link an admin sends from their profile, and an agent's owner makes it a key with cookout agent-key create.",
  ),
);

const identityAdminCommand = Command.make(
  "admin",
  {
    name: identityName,
    remove: Flag.Boolean("remove").pipe(Flag.withDefault(false), Flag.withDescription("Remove admin instead.")),
  },
  ({ name, remove }) => {
    if (remove) {
      return answer({ call: (client) => client.removeAdmin(name), text: stillJson });
    }
    return answer({ call: (client) => client.makeAdmin(name), text: stillJson });
  },
).pipe(Command.withDescription("Make a human an admin, or remove admin with --remove (admin only)."));

const agentName = Argument.String("agent").pipe(Argument.withDescription("The agent's name."));

const identityTransferCommand = Command.make(
  "transfer",
  {
    agent: agentName,
    owner: Flag.String("owner").pipe(Flag.withDescription("The human who is to own the agent.")),
  },
  ({ agent, owner }) => answer({ call: (client) => client.transferAgent(agent, owner), text: stillJson }),
).pipe(Command.withDescription("Give an agent to another human (admin only). A namespaced agent can't move."));

function textOrClear(what: string): CallFailure {
  return { code: "usage", message: `Give either the ${what} or --clear, not both.` };
}

function textToSend(
  what: string,
  text: Option.Option<string>,
  clear: boolean,
): Effect.Effect<string | null, CallFailure> {
  if (!clear) {
    return Effect.mapError(Effect.fromOption(text), () => textOrClear(what));
  }
  return Option.match(text, { onNone: () => Effect.succeed(null), onSome: () => Effect.fail(textOrClear(what)) });
}

const identityDisplayNameCommand = Command.make(
  "display-name",
  {
    clear: Flag.Boolean("clear").pipe(Flag.withDefault(false), Flag.withDescription("Remove the display name.")),
    name: identityName,
    text: Argument.String("display-name").pipe(
      Argument.optional,
      Argument.withDescription("The display name: 1-80 characters after trimming, such as 'Ada Lovelace'."),
    ),
  },
  ({ clear, name, text }) =>
    answered({
      effect: Effect.flatMap(textToSend("display name", text, clear), (displayName) =>
        callServer((client) => client.setDisplayName(name, displayName)),
      ),
      text: stillJson,
    }),
).pipe(Command.withDescription("Set or clear a display name: your own, your agent's, or (admin) anyone's."));

const identityDescribeCommand = Command.make(
  "describe",
  {
    clear: Flag.Boolean("clear").pipe(Flag.withDefault(false), Flag.withDescription("Remove the description.")),
    name: identityName,
    text: Argument.String("description").pipe(
      Argument.optional,
      Argument.withDescription("What the agent handles: 1-500 characters after trimming, such as 'Ada's to-dos'."),
    ),
  },
  ({ clear, name, text }) =>
    answered({
      effect: Effect.flatMap(textToSend("description", text, clear), (description) =>
        callServer((client) => client.setDescription(name, description)),
      ),
      text: stillJson,
    }),
).pipe(
  Command.withDescription("Set or clear what an agent handles: your agent's, your own as an agent, or (admin) any."),
);

const identityGetCommand = Command.make("get", { name: identityName }, ({ name }) =>
  answered({ effect: identityAnswer(name), text: stillJson }),
).pipe(
  Command.withDescription(
    "Show one identity, with an agent's description, and on a command's handler the commands it handles.",
  ),
);

const identityCommand = Command.make("identity").pipe(
  Command.withDescription(
    "Create, list, get, deactivate, reactivate and delete identities, make or remove admins and noReplies, turn agents' offline alerts off or on, set display names and agents' descriptions, and manage agents' sessions, owners and trigger URLs.",
  ),
  Command.withSubcommands([
    identityCreateCommand,
    identityListCommand,
    identityGetCommand,
    identityDeactivateCommand,
    identityReactivateCommand,
    identityDeleteCommand,
    identityAdminCommand,
    identityNoReplyCommand,
    identityOfflineAlertsCommand,
    identityDisplayNameCommand,
    identityDescribeCommand,
    identitySessionsCommand,
    identityTransferCommand,
    identityTriggerCommand,
  ]),
);

const offerIdArgument = Argument.Int("deactivation-offer-id").pipe(
  Argument.filterMap(
    (value) => Option.liftPredicate(value, isDeactivationOfferId),
    (value) => `${String(value)} is not a deactivation offer ID.`,
  ),
);

const keepCommand = Command.make("keep", { id: offerIdArgument }, ({ id }) =>
  answer({ call: (client) => client.keepDeactivationOffer(id), text: stillJson }),
).pipe(
  Command.withDescription(
    "Answer Keep on an offer to deactivate a quiet agent: it leaves the inbox of everyone it went to, and the next comes 30 days later if the agent stays quiet. To deactivate instead, run cookout identity deactivate.",
  ),
);

export { identityCommand, keepCommand };

export { avatarCommand } from "./avatar.ts";
export { nudgeCommand } from "./nudge.ts";
export { agentKeyCommand } from "./agent-key.ts";
