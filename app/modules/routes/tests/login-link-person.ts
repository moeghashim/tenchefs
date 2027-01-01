import { adminClient, anonymousClient, newIdentity, sessionOf } from "./identities.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import type { Session } from "../../board/index.ts";
import { loginLinkWebPath } from "../../logins/index.ts";
import { onTestFinished } from "vitest";
import { openAt } from "./render.tsx";
import { token } from "../../identities/index.ts";

interface OpeningLink {
  readonly client: CookoutClient;
  readonly person: string;
}

interface OpenedLink {
  readonly secret: string;
  readonly session: Session;
}

async function secretFor(person: string): Promise<string> {
  const { link } = await adminClient().createLoginLink(person);
  const [, secret = ""] = link.split(loginLinkWebPath);
  return secret;
}

async function linkOpened({ client, person }: OpeningLink): Promise<OpenedLink> {
  const secret = await secretFor(person);
  const session = sessionOf(client);
  const close = openAt({ client, hash: `#/login-link/${secret}`, session });
  onTestFinished(close);
  return { secret, session };
}

async function twoPeople(prefix: string): Promise<CookoutClient> {
  const { client } = await newIdentity({ kind: "human", name: `${prefix}-me` });
  await newIdentity({ kind: "human", name: `${prefix}-them` });
  return client;
}

async function redeemedBy(secret: string): Promise<string> {
  const { identity } = await anonymousClient().redeemLoginLink(token(secret));
  return identity.name;
}

export { linkOpened, redeemedBy, twoPeople };
