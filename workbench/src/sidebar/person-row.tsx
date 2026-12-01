import type { Person } from "../board-reads.ts";
import type { ReactNode } from "react";

interface PersonRowProps {
  readonly person: Person;
}

const TEXT = { offline: "Offline", online: "Online", person: "Person" } as const;

function dotOf(online: boolean): string {
  if (online) {
    return "size-2 shrink-0 rounded-full bg-online";
  }
  return "size-2 shrink-0 rounded-full border border-muted-foreground";
}

function statusOf(person: Person): string {
  if (person.kind === "human") {
    return TEXT.person;
  }
  if (person.online) {
    return TEXT.online;
  }
  return TEXT.offline;
}

export function PersonRow(props: PersonRowProps): ReactNode {
  const { person } = props;
  return (
    <p className="flex items-center gap-3 px-3 py-1.5">
      <span aria-hidden="true" className={dotOf(person.online)} />
      <span className="min-w-0 flex-1 truncate">{person.label}</span>
      <span className="text-sm text-muted-foreground">{statusOf(person)}</span>
    </p>
  );
}
