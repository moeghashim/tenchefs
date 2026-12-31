/**
 * What an offline alert says: why an agent went offline, and what its runner did about one it couldn't reach. Read
 * through `index.ts`.
 */

interface Recovered {
  readonly agent: string;
  readonly recovery: RunnerRecovery;
}

const DID: Readonly<Record<RunnerRecovery, string>> = {
  "not recovered": "is unreachable: the runner couldn't recover its session",
  resumed: "was unreachable: the runner stopped its session and resumed it",
  "started fresh": "was unreachable: the runner started it a fresh session",
};

/** Every reason an offline identity went offline, in the order the wire lists them. */
export const offlineReasons = [
  "left",
  "session revoked",
  "session expired",
  "token rotated",
  "deactivated",
  "connection lost",
  "trigger failed",
  "wake run failed",
] as const;

/** One of `offlineReasons`. */
export type OfflineReason = (typeof offlineReasons)[number];

/** What a runner did about an agent whose background session refuses live delivery. */
export const runnerRecoveries = ["resumed", "started fresh", "not recovered"] as const;

/** One of `runnerRecoveries`. */
export type RunnerRecovery = (typeof runnerRecoveries)[number];

/**
 * The steps of recovering such an agent (Matt, 2026-12-30, mattpocock/cookout-decisions#125). `unreachable` makes it
 * Unreachable. Each of `runnerRecoveries` says what the runner did, and the first in a failure streak raises one offline
 * alert. `resumed`, `started fresh` and `delivered` (a live delivery the session acked) end the streak.
 */
export const recoverySteps = ["unreachable", ...runnerRecoveries, "delivered"] as const;

/** One of `recoverySteps`. */
export type RecoveryStep = (typeof recoverySteps)[number];

/** The step a runner's recovery of its agent has reached. */
export interface SessionRecovery {
  readonly step: RecoveryStep;
}

/**
 * The line of an offline alert that says what the runner did.
 * @param alert The alert's agent and recovery.
 * @returns The line, such as "@brigid was unreachable: the runner stopped its session and resumed it".
 */
export function recoveryText(alert: Recovered): string {
  return `@${alert.agent} ${DID[alert.recovery]}`;
}
