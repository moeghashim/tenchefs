/**
 * The SDK's calls that mark one offline alert or Nudge read, answer Keep on a Deactivation offer and mark an entry about a deactivated
 * quiet agent read. Their wire types and paths are in
 * `index.ts`. Here too, the wire type and path of the inbox's counts, `GET /v1/inbox/summary`, which the
 * `inbox-counts` module makes from an inbox.
 */
import type {
  DeactivatedQuietAgentId,
  DeactivatedQuietAgentResponse,
  DeactivationOfferId,
  DeactivationOfferResponse,
  InboxReason,
  NudgeId,
  NudgeResponse,
  OfflineAlertId,
  OfflineAlertResponse,
} from "./index.ts";

/**
 * `POST /v1/board/update` (an admin), an update alert's Update button: updates a board installed with `cookout board
 * install` in place to its Release track's newest version, starting `cookout board update` in a process of its own
 * and answering 202 before the board restarts (mattpocock/cookout#1264).
 */
export const boardUpdatePath = "/v1/board/update";

/** The answer to `POST /v1/board/update`: the version the updater installs, and the version the board runs now. */
export interface BoardUpdateResponse {
  readonly version: string;
  readonly running: string;
}

/** `GET /v1/inbox/summary`: the caller's inbox, counted, with no messages. */
export const inboxSummaryPath = "/v1/inbox/summary";

/** The unread items' counts: `total` counts each message once, `byReason` counts it once under each of its reasons. */
export interface InboxItemCounts {
  readonly total: number;
  readonly byReason: Readonly<Record<InboxReason, number>>;
}

/**
 * The inbox's counts, with no message in them (#1222, Matt, board msg 13647, 2026-12-13). `forYou` is exactly the web
 * sidebar's Inbox badge number: the items for you (a mention, a reaction on your message, a reply in a thread you
 * started) and every unread alert, Nudge, Deactivation offer, deactivated quiet agent entry and Agent join request.
 * `activity` is the rest of the items, the badge's other number. A message with several reasons counts once in
 * `forYou` or `activity` and in `items.total`, and an item in a closed thread counts like any other, as the web
 * counts it. Each list of notices has its own count.
 */
export interface InboxSummaryResponse {
  readonly forYou: number;
  readonly activity: number;
  readonly items: InboxItemCounts;
  readonly nudges: number;
  readonly alerts: number;
  readonly deactivationOffers: number;
  readonly deactivatedQuietAgents: number;
  readonly agentJoinRequests: number;
}

/** The SDK's call on an offline alert. */
export interface OfflineAlertCalls {
  /**
   * `POST /v1/inbox/alerts/:id/read`: marks the caller's offline alert read, so it leaves the inbox and stays in its
   * history. An alert the caller has none of is 404 `offline_alert_not_found`.
   */
  readonly markOfflineAlertRead: (id: OfflineAlertId) => Promise<OfflineAlertResponse>;
  /**
   * `POST /v1/board/update` (an admin; 403 `admin_only` otherwise), an update alert's Update button: updates a board
   * installed with `cookout board install` in place to the newest version of its Release track, answering with that
   * version and the one it runs before the board restarts. A board installed some other way is 409
   * `board_not_installed`; a track with no newer version 409 `up_to_date`.
   */
  readonly updateBoard: () => Promise<BoardUpdateResponse>;
}

/** The SDK's call on a Nudge. */
export interface NudgeCalls {
  /**
   * `POST /v1/inbox/nudges/:id/read`: marks one of the caller's Nudges read and answers it. Another identity's nudge,
   * or one that doesn't exist, is 404 `nudge_not_found`. A nudge also turns read when its thread is closed or gets a
   * new message, and with `ackAll({ nudgesUpTo })`.
   */
  readonly markNudgeRead: (nudgeId: NudgeId) => Promise<NudgeResponse>;
  /**
   * `POST /v1/inbox/nudges/:id/snooze`: Snoozes one of the caller's Nudges and answers it, read. The thread's quiet
   * spell restarts now, as activity would, so its next nudge is a first one, 3 days on, and a reply restarts it as
   * usual. Another identity's nudge, one that doesn't exist, or one whose thread is closed or deleted, is 404
   * `nudge_not_found`.
   */
  readonly snoozeNudge: (nudgeId: NudgeId) => Promise<NudgeResponse>;
}

/** The SDK's calls on a Deactivation offer and an entry about a deactivated quiet agent. */
export interface DeactivationOfferCalls {
  /**
   * `POST /v1/inbox/deactivation-offers/:id/keep`: answers Keep on one of the caller's Deactivation offers, clearing it
   * for every recipient, and answers it. The next comes 30 days after it if the agent stays quiet. An offer the caller
   * didn't get, or one that doesn't exist, is 404 `deactivation_offer_not_found`. To deactivate instead, call
   * `deactivateIdentity`.
   */
  readonly keepDeactivationOffer: (offerId: DeactivationOfferId) => Promise<DeactivationOfferResponse>;
  /**
   * `POST /v1/inbox/deactivated-quiet-agents/:id/read`: marks one of the caller's entries about deactivated quiet agents read, for every
   * recipient, and answers it. One the caller didn't get, or one that doesn't exist, is 404
   * `deactivated_quiet_agent_not_found`. Reactivating the agent (`reactivateIdentity`) also reads it.
   */
  readonly markDeactivatedQuietAgentRead: (entryId: DeactivatedQuietAgentId) => Promise<DeactivatedQuietAgentResponse>;
}
