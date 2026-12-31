import { isOfflineAlertId, offlineReasons, runnerRecoveries, updateFailures } from "../../../presence/index.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import { Schema } from "effect";
import type { UpdateAlert } from "../../../presence/index.ts";
import { matchesWire } from "../../../http/index.ts";
import { releaseTracks } from "../../../releases/index.ts";

const OfflineAlertIdSchema = Schema.Int.pipe(Schema.refine(isOfflineAlertId, { identifier: "OfflineAlertId" }));

const OfflineReasonSchema = Schema.Literals(offlineReasons);

const RunnerRecoverySchema = Schema.optionalKey(Schema.Literals(runnerRecoveries));

const UpdateAlertReleaseSchema = Schema.Struct({
  command: Schema.String,
  database: Schema.Literals(["sqlite", "postgres"]),
  failed: Schema.optionalKey(Schema.Literals(updateFailures)),
  inPlace: Schema.Boolean,
  running: Schema.String,
  track: Schema.Literals(releaseTracks),
  version: Schema.String,
  whatsNew: Schema.String,
});

const UpdateAlertSchema = matchesWire<UpdateAlert>()(
  Schema.Struct({
    id: OfflineAlertIdSchema,
    raisedAt: IsoTimeSchema,
    read: Schema.Boolean,
    update: UpdateAlertReleaseSchema,
  }),
);

export { OfflineAlertIdSchema, OfflineReasonSchema, RunnerRecoverySchema, UpdateAlertSchema };
