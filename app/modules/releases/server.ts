/**
 * The seam every read of a Release track's version goes through (mattpocock/cookout#1263): `releaseRegistryLive`
 * reads the dist-tag of `@ai-hero/cookout` that names the track from the npm registry `NPM_CONFIG_REGISTRY` names,
 * failing with a reason when the registry can't be reached or names no version. The board's update check reads it.
 * Tests swap in their own. `RunningVersion` is the version the board runs, its package's unless a test sets another.
 */
export {
  ReleaseRegistry,
  RunningVersion,
  releaseRegistryLive,
} from "./lib/server/registry.ts";

/**
 * The update check (mattpocock/cookout#1263, ADR 0202): from when the board starts, and once a day, it reads its Release
 * track's version from the `ReleaseRegistry` and, when that is newer than the board's, gives each admin one update
 * alert. `COOKOUT_UPDATE_CHECK=false` turns it off.
 */
export { updateCheckLayer } from "./lib/server/update-check.ts";
