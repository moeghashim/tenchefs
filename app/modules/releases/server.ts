/**
 * The seam every read of a Release track's version goes through (mattpocock/cookout#1263): `releaseRegistryLive`
 * reads the dist-tag of `@ai-hero/cookout` that names the track from the npm registry `NPM_CONFIG_REGISTRY` names,
 * failing with a reason when the registry can't be reached or names no version. The board's update check reads it.
 * Tests swap in their own. `RunningVersion` is the version the board runs, its package's unless a test sets another.
 */
export { ReleaseRegistry, releaseRegistryLive } from "./lib/server/registry.ts";
export { RunningVersion } from "../http/server.ts";

/**
 * The update check (mattpocock/cookout#1263, ADR 0202): from when the board starts, and once a day, it reads its Release
 * track's version from the `ReleaseRegistry` and, when that is newer than the board's, gives each admin one update
 * alert. `COOKOUT_UPDATE_CHECK=false` turns it off.
 */
export { updateCheckLayer } from "./lib/server/update-check.ts";

/**
 * Updating a board in place (mattpocock/cookout#1264): `boardUpdateRoutes` serves `POST /v1/board/update`, which
 * starts the updater through `BoardUpdates`. `BoardUpdates.start` starts the updater on a version, outside the board's
 * service, failing with why it didn't; `takeFailure` hands the board, once, the `FailedUpdate` the last updater left,
 * the version it tried and how it failed. `BoardUpdates` starts the updater and hands the board the failure the last update left; its default, for a board not installed
 * with `cookout board install`, starts nothing.
 */
export { BoardUpdates, type FailedUpdate } from "./lib/server/board-updates.ts";
export { boardUpdateRoutes } from "./lib/server/update-route.ts";
