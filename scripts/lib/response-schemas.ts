import { agentSessionResponseSchemas, joinCodeResponseSchemas } from "../../app/modules/agent-sessions/server.ts";
import {
  assetStoreResponseSchemas,
  channelResponseSchemas,
  languageResponseSchemas,
} from "../../app/modules/asset-store/server.ts";
import { identityResponseSchemas, loginResponseSchemas } from "../../app/modules/identities/server.ts";
import { inboxResponseSchemas, inboxSummaryResponseSchemas } from "../../app/modules/inbox/server.ts";
import {
  messageClientResponseSchemas,
  messageResponseSchemas,
  scheduledMessageResponseSchemas,
  searchResponseSchemas,
} from "../../app/modules/scheduled-messages/server.ts";
import { eventResponseSchemas } from "../../app/modules/events/server.ts";
import { httpResponseSchemas } from "../../app/modules/http/server.ts";
import { roleResponseSchemas } from "../../app/modules/roles/server.ts";
import { triggerResponseSchemas } from "../../app/modules/triggers/server.ts";
import { webhookCommandResponseSchemas } from "../../app/modules/webhook-commands/server.ts";

const responseSchemas = {
  "agent-sessions": agentSessionResponseSchemas,
  "agent-sessions/join-codes.ts": joinCodeResponseSchemas,
  "asset-store": assetStoreResponseSchemas,
  channels: channelResponseSchemas,
  events: eventResponseSchemas,
  http: httpResponseSchemas,
  identities: identityResponseSchemas,
  inbox: inboxResponseSchemas,
  "inbox/client.ts": inboxSummaryResponseSchemas,
  language: languageResponseSchemas,
  logins: loginResponseSchemas,
  messages: messageResponseSchemas,
  "messages/client.ts": messageClientResponseSchemas,
  roles: roleResponseSchemas,
  "scheduled-messages": scheduledMessageResponseSchemas,
  search: searchResponseSchemas,
  triggers: triggerResponseSchemas,
  "webhook-commands": webhookCommandResponseSchemas,
};

export { responseSchemas };
