import { Array as Arr, Effect, Predicate, Schema } from "effect";
import type { ChannelName, Section, SectionId } from "../../../channels/index.ts";
import { FALSE, TRUE } from "./adapters/sql-database.ts";
import type { Placed, SectionChange, SidebarSectionsSection } from "./sidebar-sections.ts";
import { isChannelName, isSectionId } from "../../../channels/index.ts";
import type { Fails } from "./errors.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { movedTo } from "./sidebar-sections.ts";
import { unreadable } from "./errors.ts";

const NOT_COLLAPSED = 0;
const COLLAPSED = 1;
const ONE_AT_A_TIME = { concurrency: 1 } as const;

const SectionIdColumn = Schema.Int.pipe(Schema.refine(isSectionId));

const SectionRow = Schema.Struct({
  collapsed: Schema.Union([Schema.Boolean, Schema.Literals([NOT_COLLAPSED, COLLAPSED])]),
  id: SectionIdColumn,
  name: Schema.String,
});

const PlacedRow = Schema.Struct({
  channel: Schema.String.pipe(Schema.refine(isChannelName)),
  section: SectionIdColumn,
});

const LIST = "SELECT id, name, collapsed FROM sections WHERE person = ? ORDER BY position, id";

const LIST_PLACED = `SELECT section_channels.channel, section_channels.section FROM section_channels
  JOIN channels ON channels.name = section_channels.channel AND channels.deleted_at IS NULL
  WHERE section_channels.person = ? ORDER BY section_channels.channel`;

const CREATE = `INSERT INTO sections (person, name, position)
  VALUES (?1, ?2, (SELECT coalesce(max(position) + 1, 0) FROM sections WHERE person = ?1))`;

const PLACE = `INSERT INTO section_channels (person, channel, section) VALUES (?, ?, ?)
  ON CONFLICT (person, channel) DO UPDATE SET section = excluded.section`;

function decoded<Row extends Schema.Decoder<unknown>>(schema: Row): (row: unknown) => Fails<Row["Type"]> {
  return (row) => Effect.mapError(Schema.decodeUnknownEffect(schema)(row), unreadable);
}

function listed(db: SqlDatabase, person: IdentityName): Fails<readonly Section[]> {
  return Effect.gen(function* listSections() {
    const rows = yield* db.all(LIST, person);
    const sections = yield* Effect.forEach(rows, decoded(SectionRow), ONE_AT_A_TIME);
    const placedRows = yield* db.all(LIST_PLACED, person);
    const placed = yield* Effect.forEach(placedRows, decoded(PlacedRow), ONE_AT_A_TIME);
    return Arr.map(sections, ({ collapsed, id, name }) => ({
      channels: Arr.map(
        Arr.filter(placed, ({ section }) => section === id),
        ({ channel }) => channel,
      ),
      collapsed: Boolean(collapsed),
      id,
      name,
    }));
  });
}

interface Moving {
  readonly id: SectionId;
  readonly position: number;
  readonly sections: readonly Section[];
}

function moved(db: SqlDatabase, { id, position, sections }: Moving): Fails<void> {
  const ids = Arr.map(sections, (section) => section.id);
  return Effect.forEach(
    movedTo({ item: id, items: ids, position }),
    (each, at) => db.run("UPDATE sections SET position = ? WHERE id = ?", at, each),
    { concurrency: 1, discard: true },
  );
}

interface Changing {
  readonly change: SectionChange;
  readonly id: SectionId;
  readonly sections: readonly Section[];
}

function changed(db: SqlDatabase, { change, id, sections }: Changing): Fails<void> {
  const { collapsed, name, position } = change;
  return Effect.gen(function* changeSection() {
    if (Predicate.isNotUndefined(name)) {
      yield* db.run("UPDATE sections SET name = ? WHERE id = ?", name, id);
    }
    if (Predicate.isNotUndefined(collapsed)) {
      const flag = { false: FALSE, true: TRUE }[`${collapsed}`][db.dialect];
      yield* db.run(`UPDATE sections SET collapsed = ${flag} WHERE id = ?`, id);
    }
    if (Predicate.isNotUndefined(position)) {
      yield* moved(db, { id, position, sections });
    }
  });
}

interface Own {
  readonly db: SqlDatabase;
  readonly person: IdentityName;
  readonly id: SectionId;
}

function changingOwn(
  { db, id, person }: Own,
  change: (sections: readonly Section[]) => Fails<void>,
): Fails<readonly Section[] | undefined> {
  return db.transaction(
    Effect.gen(function* changeOwn() {
      const sections = yield* listed(db, person);
      if (!Arr.some(sections, (section) => section.id === id)) {
        return yield* Effect.undefined;
      }
      yield* change(sections);
      return yield* listed(db, person);
    }),
  );
}

function hasLiveChannel(db: SqlDatabase, channel: ChannelName): Fails<boolean> {
  return Effect.map(
    db.get("SELECT 1 AS found FROM channels WHERE name = ? AND deleted_at IS NULL", channel),
    Predicate.isNotUndefined,
  );
}

function hasSection(db: SqlDatabase, person: IdentityName, id: SectionId): Fails<boolean> {
  return Effect.map(
    db.get("SELECT 1 AS found FROM sections WHERE id = ? AND person = ?", id, person),
    Predicate.isNotUndefined,
  );
}

interface Placing {
  readonly db: SqlDatabase;
  readonly person: IdentityName;
  readonly channel: ChannelName;
  readonly section: SectionId | null;
}

function place({ channel, db, person, section }: Placing): Fails<Placed> {
  return db.transaction(
    Effect.gen(function* placeChannel() {
      if (!(yield* hasLiveChannel(db, channel))) {
        return "channel_not_found" as const;
      }
      if (section === null) {
        yield* db.run("DELETE FROM section_channels WHERE person = ? AND channel = ?", person, channel);
        return yield* listed(db, person);
      }
      if (!(yield* hasSection(db, person, section))) {
        return "section_not_found" as const;
      }
      yield* db.run(PLACE, person, channel, section);
      return yield* listed(db, person);
    }),
  );
}

function sqlSidebarSections(db: SqlDatabase): SidebarSectionsSection {
  return {
    changeSection: (person, id, change) =>
      changingOwn({ db, id, person }, (sections) => changed(db, { change, id, sections })),
    createSection: (person, name) => db.transaction(Effect.andThen(db.run(CREATE, person, name), listed(db, person))),
    deleteSection: (person, id) =>
      changingOwn({ db, id, person }, () =>
        Effect.andThen(
          db.run("DELETE FROM section_channels WHERE person = ? AND section = ?", person, id),
          db.run("DELETE FROM sections WHERE id = ?", id),
        ),
      ),
    listSections: (person) => listed(db, person),
    placeChannel: (person, channel, section) => place({ channel, db, person, section }),
  };
}

export { sqlSidebarSections };
