interface Migration {
  readonly postgres: readonly (readonly string[])[];
  readonly sqlite: readonly string[];
}

export type { Migration };
