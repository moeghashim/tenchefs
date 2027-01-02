import type { ListedAgentSession } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";
import { timeOf } from "../../format/index.ts";

function joinedOf(session: ListedAgentSession): string {
  const host = session.host ?? null;
  if (host === null) {
    return textOf("sessionText.joined");
  }
  return textOf("sessionText.joinedFrom", { host });
}

function usedOf(session: ListedAgentSession): string {
  const used = session.lastUsedAt ?? null;
  if (used === null) {
    return textOf("sessionText.unused");
  }
  return textOf("sessionText.lastUsed", { time: timeOf(used).full });
}

function sessionText(sessions: readonly ListedAgentSession[]): string {
  const lines = sessions.map((session) =>
    textOf("sessionText.session", {
      joined: joinedOf(session),
      time: timeOf(session.expiresAt).full,
      used: usedOf(session),
    }),
  );
  return lines.join("; ") || textOf("sessionText.none");
}

export { sessionText };
