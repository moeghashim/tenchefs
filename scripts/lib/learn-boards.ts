import type { CookoutClient, MessageId } from "../../app/modules/sdk/index.ts";
import type { DevCookout } from "./dev-cookout.ts";
import type { Lesson } from "./screens.ts";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { sessionFromLoginLink } from "./login-link-session.ts";

interface Person {
  readonly client: CookoutClient;
  readonly token: string;
}

interface Started {
  readonly ada: Person;
  readonly grace: Person;
}

interface Named {
  readonly displayName: string;
  readonly name: string;
}

interface LessonBoard {
  readonly lesson: Lesson;
  readonly server: DevCookout;
}

type Reply = readonly [author: CookoutClient, text: string];

const LAUNCH = "launch";

function clientAt(url: string, token: string): CookoutClient {
  return createCookoutClient({ env: {}, token, url });
}

async function replies(replyTo: MessageId, [reply, ...rest]: readonly Reply[]): Promise<void> {
  if (typeof reply !== "object") {
    return;
  }
  const [author, text] = reply;
  const { message } = await author.createMessage({ channel: LAUNCH, replyTo, text });
  await replies(message.id, rest);
}

async function createPerson(admin: CookoutClient, url: string, who: Named): Promise<Person> {
  const created = await admin.createIdentity({ ...who, kind: "human" });
  const token = await sessionFromLoginLink({ link: created.loginLink.link, url });
  return { client: clientAt(url, token), token };
}

async function startBoard({ adminSession, url }: DevCookout): Promise<Started> {
  const admin = clientAt(url, adminSession);
  const ada = await createPerson(admin, url, { displayName: "Ada Lovelace", name: "ada" });
  await admin.makeAdmin("ada");
  await ada.client.deleteIdentity("admin");
  const grace = await createPerson(ada.client, url, { displayName: "Grace Hopper", name: "grace" });
  return { ada, grace };
}

async function talkInLaunch({ ada, grace }: Started): Promise<MessageId> {
  await ada.client.createChannel({ description: "Getting the landing page live.", name: LAUNCH });
  const { message } = await ada.client.createMessage({
    channel: LAUNCH,
    text: "Who can read the landing page copy before Friday?",
    title: "Landing page copy",
  });
  await replies(message.id, [
    [ada.client, "@grace could you take it?"],
    [grace.client, "On it. Two typos so far, both fixed."],
    [ada.client, "Thanks, Grace."],
  ]);
  return message.id;
}

async function createAgent(owner: Person, url: string, who: Named): Promise<CookoutClient> {
  await owner.client.createIdentity({ ...who, kind: "agent" });
  const { token } = await owner.client.createAgentKey(who.name, { name: "course" });
  return clientAt(url, token);
}

async function finishBoard({ ada }: Started, url: string): Promise<void> {
  const builder = await createAgent(ada, url, { displayName: "Builder", name: "builder" });
  const reviewer = await createAgent(ada, url, { displayName: "Reviewer", name: "reviewer" });
  const { message } = await ada.client.createMessage({
    channel: LAUNCH,
    text: "@builder please take ticket #12: a sign-up form on the landing page.",
    title: "Ticket #12: sign-up form",
  });
  await replies(message.id, [
    [builder, "On it."],
    [builder, "Pull request: https://github.com/example/landing/pull/12. @reviewer can you review it?"],
    [reviewer, "One change: the email field needs a label."],
    [builder, "Done. @reviewer one more look?"],
    [reviewer, "Approved. Ship it."],
  ]);
}

async function lessonBoard({ lesson, server }: LessonBoard): Promise<string> {
  const started = await startBoard(server);
  if (lesson === "lesson-1") {
    return started.ada.token;
  }
  const question = await talkInLaunch(started);
  if (lesson === "lesson-0") {
    await started.ada.client.closeThread(question);
    await finishBoard(started, server.url);
  }
  return started.ada.token;
}

export { lessonBoard };
