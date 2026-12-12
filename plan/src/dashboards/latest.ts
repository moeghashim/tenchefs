import { Array as Arr, pipe } from "effect";
import type { Dashboard } from "./spec.ts";
import { parseDashboard } from "./spec.ts";

interface Post {
  readonly author: { readonly name: string };
  readonly createdAt: string;
  readonly data?: unknown;
}
interface Current {
  readonly dashboard: Dashboard;
  readonly createdAt: string;
  readonly reason: string | null;
}

interface Thread {
  readonly parent: Post;
  readonly replies: readonly Post[];
}
function latestDashboard({ parent, replies }: Thread): Current | null {
  let reason: string | null = null;
  const messages = pipe(
    replies,
    Arr.reverse,
    Arr.append(parent),
    Arr.filter((message) => message.author.name === parent.author.name && "data" in message),
  );
  for (const message of messages) {
    const parsed = parseDashboard(message.data);
    if ("dashboard" in parsed) {
      return { createdAt: message.createdAt, dashboard: parsed.dashboard, reason };
    }
    reason ??= parsed.reason;
  }
  return null;
}

export { latestDashboard, type Current };
