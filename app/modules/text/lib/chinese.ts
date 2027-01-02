import { channelsText } from "./chinese/channels.ts";
import { inboxText } from "./chinese/inbox.ts";
import { keymapText } from "./chinese/keymap.ts";
import { loginText } from "./chinese/login.ts";
import { messagesText } from "./chinese/messages.ts";
import { pageText } from "./chinese/page.ts";
import { peopleText } from "./chinese/people.ts";

export const chinese = {
  ...channelsText,
  ...inboxText,
  ...keymapText,
  ...loginText,
  ...messagesText,
  ...pageText,
  ...peopleText,
} as const;
