import { clientWith, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import type { EventStream } from "../../sdk/index.ts";
import type { RunnerRecovery } from "../../presence/index.ts";
import { createTestAgent } from "../../testing/index.ts";
import { inPane } from "./regions.ts";
import { openAt } from "./render.tsx";

interface Reported {
  readonly name: string;
  readonly recovery: RunnerRecovery;
}

async function inboxAfter({ name, recovery }: Reported): Promise<EventStream> {
  const { client: owner } = await newIdentity({ kind: "human", name });
  const { token } = await createTestAgent({ by: owner, name: `${name}-agent` });
  const agent = clientWith(token);
  const events = await agent.watch({ runner: true });
  await agent.reportRecovery({ step: "unreachable" });
  await agent.reportRecovery({ step: recovery });
  openAt({ client: owner, hash: "#/inbox" });
  return events;
}

it.each<{ readonly back: string; readonly recovery: RunnerRecovery; readonly says: string }>([
  {
    back: "just now · Back online just now",
    recovery: "resumed",
    says: "was unreachable: the runner stopped its session and resumed it",
  },
  {
    back: "just now · Still offline",
    recovery: "not recovered",
    says: "is unreachable: the runner couldn't recover its session",
  },
])(
  "an owner's inbox says what the runner did about an agent it couldn't reach: $recovery",
  {
    timeout: 5000,
  },
  async ({ back, recovery, says }) => {
    expect.hasAssertions();

    const name = `web-recovery-${recovery.replace(" ", "-")}`;
    const events = await inboxAfter({ name, recovery });

    await expect(inPane().findByText(`@${name}-agent ${says}`)).resolves.toBeDefined();
    await expect(inPane().findByText(back)).resolves.toBeDefined();

    await events.close();
  },
);
