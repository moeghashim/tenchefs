import { Array as Arr, pipe } from "effect";
import type { Person } from "../board-reads.ts";
import { PersonRow } from "./person-row.tsx";
import type { ReactNode } from "react";
import { SideSection } from "./side-section.tsx";

interface SidebarPeopleProps {
  readonly people: readonly Person[];
}

const TEXT = { label: "Agents and people" } as const;

export function SidebarPeople(props: SidebarPeopleProps): ReactNode {
  return (
    <SideSection label={TEXT.label}>
      {pipe(
        props.people,
        Arr.map((person) => <PersonRow key={person.name} person={person} />),
      )}
    </SideSection>
  );
}
