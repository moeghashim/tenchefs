import { Array as Arr, pipe } from "effect";
import type { Person } from "../board-reads.ts";

const TEXT = { agent: "agent", person: "person" } as const;

interface Author {
  readonly people: readonly Person[];
  readonly name: string;
}

export function kindOf({ people, name }: Author): string {
  const human = pipe(
    people,
    Arr.some((person) => person.name === name && person.kind === "human"),
  );
  if (human) {
    return TEXT.person;
  }
  return TEXT.agent;
}
