import { Effect, Predicate, Schema } from "effect";
import { isIdentityName, plainNamePattern } from "../../../identities/index.ts";
import type { Message } from "../../../messages/index.ts";
import type { ScheduledMessageMarker } from "../../../scheduled-messages/index.ts";
import type { StorageUnavailable } from "./errors.ts";
import { isScheduledMessageId } from "../../../scheduled-messages/index.ts";
import { unreadable } from "./errors.ts";

const ScheduledMessageIdColumn = Schema.Int.pipe(Schema.refine(isScheduledMessageId));
const IdentityNameCell = Schema.String.pipe(Schema.refine(isIdentityName));
const RoleMentionCell = Schema.Struct({
  reached: Schema.Array(IdentityNameCell),
  role: Schema.String.check(Schema.isPattern(plainNamePattern)),
});
const RoleMentionsColumn = Schema.fromJsonString(Schema.Array(RoleMentionCell));

const NO_SCHEDULE = {};
const NO_ROLE_MENTIONS = {};

interface ScheduledCells {
  readonly scheduled_message_deleted_at: string | null;
  readonly scheduled_message_id: typeof ScheduledMessageIdColumn.Type | null;
}

function scheduledOf(row: ScheduledCells): { readonly scheduledMessage?: ScheduledMessageMarker } {
  if (Predicate.isNull(row.scheduled_message_id)) {
    return NO_SCHEDULE;
  }
  return { scheduledMessage: { deleted: row.scheduled_message_deleted_at !== null, id: row.scheduled_message_id } };
}

function roleMentionsOf(cell: typeof RoleMentionsColumn.Type | null): Pick<Message, "roleMentions"> {
  if (Predicate.isNull(cell)) {
    return NO_ROLE_MENTIONS;
  }
  return { roleMentions: cell };
}

function roleMentionsText({ roleMentions }: Message): Effect.Effect<string | null, StorageUnavailable> {
  if (Predicate.isUndefined(roleMentions)) {
    return Effect.succeed(null);
  }
  return Schema.encodeEffect(RoleMentionsColumn)(roleMentions).pipe(Effect.mapError(unreadable));
}

export { RoleMentionsColumn, ScheduledMessageIdColumn, roleMentionsOf, roleMentionsText, scheduledOf };
