import type { Identity, IdentityName } from "../../sdk/index.ts";
import { useCallback, useMemo } from "react";
import type { ReactNode } from "react";
import { Suggestions } from "../../design-system/controls.tsx";
import { mentionOptionOf } from "./mention-option.ts";
import { textOf } from "../../text/index.ts";
import { usePresences } from "./use-presence.ts";

function kindWordOf(identity: Identity): string {
  if (identity.kind === "agent") {
    return textOf("memberSuggestions.agent");
  }
  return textOf("memberSuggestions.person");
}

function suggestedDetailOf(identity: Identity): string {
  const displayName = identity.displayName ?? null;
  if (displayName === null) {
    return kindWordOf(identity);
  }
  return `${displayName} · ${kindWordOf(identity)}`;
}

interface MemberSuggestionsProps {
  readonly highlighted: number;
  readonly list: string;
  readonly options: readonly Identity[];
  readonly onAdd: (identity: IdentityName) => void;
}

export function MemberSuggestions(props: MemberSuggestionsProps): ReactNode {
  const { onAdd, options } = props;
  const presences = usePresences();
  const shown = useMemo(
    () =>
      options.map((identity) => ({ ...mentionOptionOf({ identity, presences }), detail: suggestedDetailOf(identity) })),
    [options, presences],
  );
  const handleChoose = useCallback(
    (option: string) => {
      for (const identity of options.filter((each) => `@${each.name}` === option)) {
        onAdd(identity.name);
      }
    },
    [onAdd, options],
  );
  return (
    <Suggestions
      highlighted={props.highlighted}
      label={textOf("memberSuggestions.label")}
      list={props.list}
      onChoose={handleChoose}
      options={shown}
      place="below"
    />
  );
}
