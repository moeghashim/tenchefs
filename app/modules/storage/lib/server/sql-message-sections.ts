import { appenderOf, sqlMessages } from "./messages-sqlite.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { sqlChannelPages } from "./channel-pages-sqlite.ts";
import { sqlChannels } from "./channels.ts";
import { sqlReactions } from "./reactions-sqlite.ts";
import { sqlRoles } from "./roles-sql.ts";
import { sqlSidebarSections } from "./sidebar-sections-sql.ts";
import { sqlThreadFollowers } from "./thread-followers.ts";
import { sqlWebhookCommandCalls } from "./command-calls.ts";

type SqlMessageSections = ReturnType<typeof sqlChannels> &
  ReturnType<typeof sqlChannelPages> &
  ReturnType<typeof sqlMessages> &
  ReturnType<typeof sqlReactions> &
  ReturnType<typeof sqlRoles> &
  ReturnType<typeof sqlSidebarSections> &
  ReturnType<typeof sqlThreadFollowers> &
  ReturnType<typeof sqlWebhookCommandCalls>;

function sqlMessageSections(db: SqlDatabase): SqlMessageSections {
  return {
    ...sqlChannels(db),
    ...sqlChannelPages(db),
    ...sqlMessages(db),
    ...sqlReactions(db),
    ...sqlRoles(db),
    ...sqlSidebarSections(db),
    ...sqlThreadFollowers(db),
    ...sqlWebhookCommandCalls({ appendMessage: appenderOf(db), db }),
  };
}

export { sqlMessageSections };
