import { Config, Schema } from "effect";

const releaseTrack = Config.schema(Schema.Literals(["latest", "next"]), "COOKOUT_RELEASE_TRACK").pipe(
  Config.withDefault("latest" as const),
);

const updateCheck = Config.Boolean("COOKOUT_UPDATE_CHECK").pipe(Config.withDefault(true));

const boardInstalled = Config.Boolean("COOKOUT_BOARD_INSTALLED").pipe(Config.withDefault(false));

export { boardInstalled, releaseTrack, updateCheck };
