/**
 * The routes: the web UI's one tested interface (ADR 0015). `CookoutApp`
 * reads the page's location hash and draws the view for it. Until the session
 * is logged in, every route shows the login view, alone on the page. Once it
 * is, every route is drawn in the workspace, with the sidebar beside it:
 * `#/` (or no hash) and `#/inbox` the inbox, so the app opens on it, also
 * right after logging in; `#/login` who is logged in; `#/people` the
 * directory of every identity, and `#/people/<name>` the same with that
 * identity's profile open beside it; `#/channels/<name>` the channel; and `#/channels/<name>/threads/<id>` the channel with the thread's
 * panel open beside it. Any other hash opens the inbox, the homepage, as the
 * sidebar's "cookout" name does; a channel name that isn't a channel name, or
 * a thread ID that isn't a message ID, says there is nothing here.
 * While the board store says the live stream's link to the server is down, a
 * "Reconnecting…" bar shows at the top of the workspace.
 * `#/approve` is the approval page for a login request or an agent join
 * request, a page of its own outside the workspace (after the login view, if
 * logged out): it opens with an empty code field, and typing the code the new
 * device shows finds its request and shows the details to check before
 * Approve. `#/approve/<anything>` and `#/approve-join/<anything>` open the same
 * empty field, so a link can't choose the request. `#/login-link/<secret>`,
 * the page a login link opens, is a page of its own too, logged in or not: it
 * logs in as the link's person and opens the inbox, asking first (Stay or Switch) while someone else is logged in, and
 * leaving your own link unused. Any
 * workspace route's hash can end in `?profile=<name>`, which opens that
 * identity's profile panel beside it (replacing a thread's panel); Escape or
 * its close link closes it. Clicking a name, a message's author or an
 * `@name`, goes there. `keymap` owns every keyboard shortcut: the app adds its one key listener to the page while
 * drawn, and `?` (off a text box) or Ctrl/Cmd+/ opens the list of every shortcut on any page. After a move
 * that asks for it (logging in, Alt+↑/↓, a Ctrl/Cmd+K jump, a new channel, a sidebar link on a narrow screen, an
 * identity card's View profile), the app's `landing` focuses the new view's element once it is drawn: a profile's
 * panel heading, a thread's reply box, a channel's message box, or else the view's level-1 heading; the login page
 * focuses its Token field. Files dropped on a channel, a thread or an Inbox conversation, its messages or its box,
 * wait in that conversation's box; the page refuses files dropped anywhere else, so the browser never opens them. The
 * `paths` module reads the hash and builds every link's. The `language` store reads the person's language after each
 * login, and a change of language draws the whole app again, since views keep their labels while they are drawn; focus
 * lost with the old page lands as after a move.
 */
import { Fragment, useMemo, useSyncExternalStore } from "react";
import { LandingContext, createLanding } from "../landing/index.ts";
import type { ReactNode } from "react";
import { RouteView } from "./lib/route-view.tsx";
import { ShortcutListView } from "../views/index.tsx";
import type { Stores } from "./lib/stores.ts";
import { boardPageStores } from "./lib/board-page-stores.ts";
import { locationOf } from "../paths/index.ts";
import { useKeymapListener } from "./lib/use-keymap-listener.ts";
import { useLanguageAndLanding } from "./lib/use-language.ts";
import { useStrayDropGuard } from "./lib/use-stray-drop-guard.ts";

function subscribeToHash(listener: () => void): () => void {
  globalThis.addEventListener("hashchange", listener);
  return () => {
    globalThis.removeEventListener("hashchange", listener);
  };
}

function currentHash(): string {
  return globalThis.location.hash;
}

/** What the web UI reads: the stores, each made with the SDK client it talks through. The app makes the new-channel form's, the role dialogs' and Add member box's, the scheduling dialog's, the scheduled messages list's, the Sections' and the Settings sessions list's page-only stores from `boardStore`. */
export type CookoutAppProps = Omit<
  Stores,
  "approvalCode" | "channelCreation" | "roleEditing" | "scheduleList" | "scheduling" | "sectionEditing" | "sessionList"
>;

/**
 * The whole web UI: the view for the page's location hash, redrawn when it changes.
 * @param props The stores.
 * @returns The app.
 */
export function CookoutApp(props: CookoutAppProps): ReactNode {
  const hash = useSyncExternalStore(subscribeToHash, currentHash);
  useStrayDropGuard();
  const page = useMemo(() => boardPageStores(props.boardStore), [props.boardStore]);
  const stores = useMemo(() => ({ ...props, ...page }), [page, props]);
  const landing = useMemo(() => createLanding(), []);
  useKeymapListener({ keymap: props.keymap, landing });
  const spoken = useLanguageAndLanding({ hash, landing, language: props.language, session: props.session });
  return (
    <LandingContext value={landing}>
      <Fragment key={spoken}>
        <RouteView place={locationOf(hash)} stores={stores} />
        <ShortcutListView keymap={props.keymap} />
      </Fragment>
    </LandingContext>
  );
}
