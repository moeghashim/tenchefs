import { answer, stillJson } from "./output.ts";
import { Command } from "effect/cli";

const checkCommand = Command.make("check", {}, () =>
  answer({ call: (client) => client.checkAssetStore(), text: stillJson }),
).pipe(
  Command.withDescription(
    "Compare the database with the asset store, on disk or S3 (admin only): list the attachments and avatars whose bytes are missing, and what the store holds that nothing names. It changes nothing.",
  ),
);

const usageCommand = Command.make("usage", {}, () =>
  answer({ call: (client) => client.assetStoreUsage(), text: stillJson }),
).pipe(
  Command.withDescription(
    "Show how much space the asset store takes (admin only): in total, by channel, and the largest attachments. It changes nothing.",
  ),
);

const assetStoreCommand = Command.make("asset-store").pipe(
  Command.withDescription("Check the asset store, where attachments' and avatars' bytes are kept, and its size."),
  Command.withSubcommands([checkCommand, usageCommand]),
);

export { assetStoreCommand };
