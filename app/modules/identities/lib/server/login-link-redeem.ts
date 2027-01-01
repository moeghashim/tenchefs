import { AddressLimit, now, webSessionWhere } from "./login-support.ts";
import { Effect, Predicate, Schema } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import type { IdentityChanges, Secrets, SessionMade } from "./auth.ts";
import { hashOf, issueToken, sessionMade } from "./auth.ts";
import { loginLinkNotFound, redeemLoginLinkPath, showLoginLinkPath } from "../../../logins/index.ts";
import { IdentityResponseSchema } from "./wire.ts";
import type { Route } from "../../../http/server.ts";
import { Storage } from "../../../storage/server.ts";
import { clientAddress } from "../../../http/server.ts";
import { signedInRoute } from "./session.ts";
import { token } from "../../index.ts";

const NOT_FOUND = 404;

const linkNotFound = {
  code: loginLinkNotFound,
  message: "There is no such login link: it was used, it expired, or it never existed. Ask an admin for a new one.",
  status: NOT_FOUND,
};

const SentLoginLinkSchema = Schema.Struct({ secret: Schema.String });

const sentLinkHash = Effect.flatMap(HttpServerRequest.schemaBodyJson(SentLoginLinkSchema), ({ secret }) =>
  hashOf(token(secret)),
);

const admitted = Effect.gen(function* admitAddress() {
  const limit = yield* AddressLimit;
  const address = yield* clientAddress;
  yield* limit.admit(address);
});

const admittedLinkHash = Effect.andThen(admitted, sentLinkHash);

type LinkNeeds = HttpServerRequest.HttpServerRequest | IdentityChanges;

type LinkSession = Pick<SessionMade, "identity" | "session" | "where">;

function announcedLinkSession({ identity, session, where }: LinkSession): Effect.Effect<void, never, LinkNeeds> {
  return Effect.flatMap(clientAddress, (clientIp) =>
    sessionMade({ clientIp, identity, session, sessionKind: "web", via: "login link", where }),
  );
}

const redeemed = Effect.gen(function* redeemLoginLink() {
  const linkHash = yield* admittedLinkHash;
  const request = yield* HttpServerRequest.HttpServerRequest;
  const storage = yield* Storage;
  const issued = yield* issueToken;
  const at = yield* now;
  const host = webSessionWhere(request.headers["user-agent"]);
  const redemption = yield* storage.redeemLoginLink({ credentialHash: issued.hash, host, linkHash, now: at });
  if (redemption.status === "gone") {
    return yield* Effect.fail(linkNotFound);
  }
  return yield* Effect.as(
    announcedLinkSession({ identity: redemption.identity.name, session: redemption.session, where: host }),
    { identity: redemption.identity, token: issued.token },
  );
});

const redeemRoute: Route<Storage | Secrets | AddressLimit | IdentityChanges> = signedInRoute({
  method: "POST",
  path: redeemLoginLinkPath,
  signIn: redeemed,
});

const showRoute: Route<Storage | Secrets | AddressLimit> = {
  handle: () =>
    Effect.gen(function* showLoginLink() {
      const linkHash = yield* admittedLinkHash;
      const storage = yield* Storage;
      const at = yield* now;
      const identity = yield* storage.findLoginLinkPerson({ linkHash, now: at });
      if (Predicate.isUndefined(identity)) {
        return yield* Effect.fail(linkNotFound);
      }
      return yield* HttpServerResponse.schemaJson(IdentityResponseSchema)({ identity });
    }),
  method: "POST",
  path: showLoginLinkPath,
};

export const openLoginLinkRoutes: readonly Route<Storage | Secrets | AddressLimit | IdentityChanges>[] = [
  redeemRoute,
  showRoute,
];
