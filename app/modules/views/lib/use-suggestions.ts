import type { Command, Draft, MentionSuggestion } from "../../composer/index.ts";
import { countedText, textOf } from "../../text/index.ts";
import { useCallback, useMemo } from "react";
import type { ChannelName } from "../../sdk/index.ts";
import type { MentionOption } from "./mention-option.ts";
import type { PlainTextKey } from "../../text/index.ts";
import type { Presences } from "../../board/index.ts";
import type { WebhookCommand } from "../../webhook-commands/index.ts";
import { mentionOptionOf } from "./mention-option.ts";
import { usePresences } from "./use-presence.ts";

const NONE = 0;
const SIGN = 1;

interface SuggestionsOf {
  readonly draft: Draft;
  readonly suggestions: readonly MentionSuggestion[];
  readonly channels: readonly ChannelName[];
  readonly commands: readonly Command[];
  readonly webhookCommands: readonly WebhookCommand[];
}

interface Shown {
  readonly label: string;
  readonly options: readonly MentionOption[];
  readonly onChoose: (option: string) => void;
}

interface Handlers {
  readonly mention: (option: string) => void;
  readonly command: (option: string) => void;
  readonly channel: (option: string) => void;
}

interface Named {
  readonly name: string;
  readonly description?: string;
}

const COMMANDS = { schedule: "suggestions.schedule" } as const satisfies Readonly<
  Record<Command["name"], PlainTextKey>
>;

function slashOption(named: Named): MentionOption {
  return {
    detail: named.description ?? null,
    identity: null,
    option: `/${named.name}`,
    presence: null,
    role: false,
    spoken: `/${named.name}`,
  };
}

function channelOption(name: ChannelName): MentionOption {
  return { detail: null, identity: null, option: `#${name}`, presence: null, role: false, spoken: `#${name}` };
}

interface Suggesting {
  readonly suggestion: MentionSuggestion;
  readonly presences: Presences;
}

function suggestionOption({ presences, suggestion }: Suggesting): MentionOption {
  if (suggestion.kind === "identity") {
    return mentionOptionOf({ identity: suggestion.identity, presences });
  }
  if (suggestion.kind === "here") {
    return {
      detail: textOf("suggestions.here"),
      identity: null,
      option: `@${suggestion.name}`,
      presence: null,
      role: true,
      spoken: textOf("suggestions.hereSpoken", { name: suggestion.name }),
    };
  }
  const members = countedText({ count: suggestion.members, key: "roleRows.members" });
  return {
    detail: textOf("suggestions.role", { members }),
    identity: null,
    option: `@${suggestion.name}`,
    presence: null,
    role: true,
    spoken: textOf("suggestions.roleSpoken", { members, name: suggestion.name }),
  };
}

function shownFor(
  { channels, commands, webhookCommands, suggestions }: SuggestionsOf,
  handlers: Handlers,
  presences: Presences,
): Shown {
  if (commands.length + webhookCommands.length > NONE) {
    const options = [
      ...commands.map(({ name }) => slashOption({ description: textOf(COMMANDS[name]), name })),
      ...webhookCommands.map((named) => slashOption(named)),
    ];
    return { label: textOf("suggestions.commands"), onChoose: handlers.command, options };
  }
  if (channels.length > NONE) {
    return {
      label: textOf("suggestions.channels"),
      onChoose: handlers.channel,
      options: channels.map((name) => channelOption(name)),
    };
  }
  const options = suggestions.map((suggestion) => suggestionOption({ presences, suggestion }));
  return { label: textOf("suggestions.mentions"), onChoose: handlers.mention, options };
}

function useSuggestions(of: SuggestionsOf): Shown {
  const { channels, commands, draft, suggestions, webhookCommands } = of;
  const channel = useCallback(
    (option: string) => {
      draft.chooseChannel(option.slice(SIGN));
    },
    [draft],
  );
  const mention = useCallback(
    (option: string) => {
      draft.choose(option.slice(SIGN));
    },
    [draft],
  );
  const command = useCallback(
    (option: string) => {
      const name = option.slice(SIGN);
      if (commands.some((listed) => listed.name === name)) {
        draft.pickCommand(name);
        return;
      }
      draft.pickWebhookCommand(name);
    },
    [commands, draft],
  );
  const presences = usePresences();
  return useMemo(
    () =>
      shownFor({ channels, commands, draft, suggestions, webhookCommands }, { channel, command, mention }, presences),
    [channel, channels, command, commands, draft, mention, presences, suggestions, webhookCommands],
  );
}

export { useSuggestions };
