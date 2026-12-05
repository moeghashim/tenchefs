import { Caller, CredentialSent, issueToken, sessionMade } from "./auth.ts";
import { Effect, Option, Predicate } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import type { Identity, Token } from "../../index.ts";
import type { IdentityChanges, IssuedToken } from "./auth.ts";
import type { IssuedLoginCredential, StorageUnavailable } from "../../../storage/server.ts";
import { clientAddress, siteCookieOptions } from "../../../http/server.ts";
import { loginCookieLifetime, now, webSessionWhere } from "./login-support.ts";
import { sessionCookieName, sessionPath, token, whoamiPath } from "../../index.ts";
import { IdentityResponseSchema } from "./wire.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import { Secrets } from "../../../secrets/server.ts";
import { Storage } from "../../../storage/server.ts";

const FORBIDDEN = 403;

function humanOnly({ kind, name }: Identity): Refusal {
  return {
    code: "human_only",
    details: { kind },
    message: `Only a human identity can log in to the web UI, and ${name} is an ${kind}.`,
    status: FORBIDDEN,
  };
}

const identityResponse = HttpServerResponse.schemaJson(IdentityResponseSchema);

const callerResponse = Effect.gen(function* answerWithCaller() {
  const identity = yield* Caller;
  return yield* identityResponse({ identity });
});

const sessionCookieUsed = Effect.map(HttpServerRequest.HttpServerRequest, ({ cookies, headers }) =>
  Option.fromUndefinedOr(cookies[sessionCookieName]).pipe(
    Option.filter((sent) => sent !== "" && Predicate.isUndefined(headers["authorization"])),
  ),
);

const whoamiRoute: Route<Caller> = {
  handle: () =>
    Effect.gen(function* answerWhoami() {
      const response = yield* callerResponse;
      const used = yield* sessionCookieUsed;
      if (Option.isNone(used)) {
        return response;
      }
      const options = yield* siteCookieOptions;
      return yield* HttpServerResponse.setCookie(response, sessionCookieName, used.value, {
        ...options,
        ...loginCookieLifetime,
      }).pipe(Effect.orDie);
    }),
  method: "GET",
  path: whoamiPath,
};

type WebSessionNeeds = HttpServerRequest.HttpServerRequest | Secrets | Storage | IdentityChanges;

function announcedWebSession(
  made: IssuedLoginCredential | undefined,
  where: string,
): Effect.Effect<void, never, HttpServerRequest.HttpServerRequest | IdentityChanges> {
  return Effect.forEach(
    Option.toArray(Option.fromUndefinedOr(made)),
    ({ identity, session }) =>
      Effect.flatMap(clientAddress, (clientIp) =>
        sessionMade({ clientIp, identity: identity.name, session, sessionKind: "web", where }),
      ),
    { concurrency: 1, discard: true },
  );
}

function issueWebSession(
  identity: Identity,
): Effect.Effect<IssuedToken, Refusal | StorageUnavailable, WebSessionNeeds> {
  return Effect.gen(function* issueWebSessionCredential() {
    const storage = yield* Storage;
    const request = yield* HttpServerRequest.HttpServerRequest;
    const sent = yield* CredentialSent;
    const issued = yield* issueToken;
    const at = yield* now;
    const where = webSessionWhere(request.headers["user-agent"]);
    const made = yield* storage.issueLoginCredential({
      credentialHash: issued.hash,
      host: where,
      identity: identity.name,
      now: at,
      parent: Option.getOrUndefined(sent),
    });
    yield* announcedWebSession(made, where);
    return issued;
  });
}

interface SignedIn {
  readonly identity: Identity;
  readonly token: Token;
}

type Answering<Needs> = Effect.Services<ReturnType<Route<Needs>["handle"]>>;

interface SignInRoute<Needs, Failure> {
  readonly method: Route<Needs>["method"];
  readonly path: string;
  readonly signIn: Effect.Effect<SignedIn, Failure, Answering<Needs>>;
}

function signedInRoute<Needs, Failure>({ method, path, signIn }: SignInRoute<Needs, Failure>): Route<Needs> {
  return {
    handle: () =>
      Effect.gen(function* answerSignedIn() {
        const signedIn = yield* signIn;
        const response = yield* identityResponse({ identity: signedIn.identity });
        const options = yield* siteCookieOptions;
        return yield* HttpServerResponse.setCookie(response, sessionCookieName, signedIn.token, {
          ...options,
          ...loginCookieLifetime,
        });
      }),
    method,
    path,
  };
}

const loginRoute: Route<Caller | Storage | Secrets | IdentityChanges> = signedInRoute({
  method: "POST",
  path: sessionPath,
  signIn: Effect.gen(function* logIn() {
    const identity = yield* Caller;
    if (identity.kind !== "human") {
      return yield* Effect.fail(humanOnly(identity));
    }
    const issued = yield* issueWebSession(identity);
    return { identity, token: issued.token };
  }),
});

const revokeSessionCookie = Effect.gen(function* revokeSessionCookie() {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const sent = Option.fromUndefinedOr(request.cookies[sessionCookieName]).pipe(Option.filter((value) => value !== ""));
  if (Option.isSome(sent)) {
    const secrets = yield* Secrets;
    const storage = yield* Storage;
    const hash = yield* secrets.hashToken(token(sent.value));
    const at = yield* now;
    yield* storage.revokeLoginCredential(hash, at);
  }
});

const logoutRoute: Route<Caller | Storage | Secrets> = {
  handle: () =>
    Effect.gen(function* logOut() {
      yield* revokeSessionCookie;
      const response = yield* callerResponse;
      const options = yield* siteCookieOptions;
      return yield* HttpServerResponse.expireCookie(response, sessionCookieName, options);
    }),
  method: "DELETE",
  path: sessionPath,
};

export const callerRoutes: readonly Route<Caller | Storage | Secrets | IdentityChanges>[] = [
  whoamiRoute,
  loginRoute,
  logoutRoute,
];

export { signedInRoute };
