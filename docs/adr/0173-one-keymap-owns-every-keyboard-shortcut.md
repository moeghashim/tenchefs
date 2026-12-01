# One keymap owns every keyboard shortcut

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0087, ADR 0090, ADR 0091 and ADR 0094, which it replaces. Matt asked on the board on 2026-11-24 for every web UI action to work from the keyboard alone, and called it a priority (mattpocock/cookout#418, spec #417). The rest are the chief of staff's choices of 2026-11-24, pending Matt: one keymap for every shortcut (#418), no lint exemption for tests (#419), a binding that gives some of its scope's actions (#423), and, decided on #425, that on a Mac only Cmd+K opens the search box and Ctrl+K stays the text box's delete-to-end-of-line, while on other platforms Ctrl+K opens it, as before.

## Decision

- **One table.** `app/modules/keymap/lib/keys.ts` holds every shortcut as a row in `KEYS`: a key chord, the action it does and the scope it applies in. A new key is a new row, never a new listener. One key may sit in several scopes (Escape in the search box, a text box, the profile panel and the Inbox), and one action may have several chords (j and ↓).
- **One listener.** The keymap is a plain `.ts` module, made once in `app/web.tsx` for the browser's platform and passed down through `CookoutApp`'s props, which adds its one `keydown` listener to the document while drawn. It listens in the bubble phase and skips a key a widget already handled (`defaultPrevented`), a key mid-composition, and a key event without a key (autofill), so a widget's own keys come first.
- **Views bind actions, not keys.** A view calls `bind` with a scope, what some or all of that scope's actions do there, and optionally the element the scope covers; without one it covers the page while bound. Several views may each bind their own actions of one scope: in `everywhere` the search box binds Ctrl/Cmd+K and the sidebar's channel keys bind Alt+↑/↓ and Alt+Shift+↑/↓. An action no view has bound does nothing. An action returns whether it acted: if it didn't, the key goes on outward, and if it did, the keymap stops the browser's own handling.
- **The scope rule.** `SCOPES` lists the scopes innermost first. On a key, the keymap walks them in that order, takes the bound ones that cover the focused element (most recently bound first), and runs the first action whose chord matches and that acts. Scopes take their place in that order by how they nest on the page: the search box and a text box come before the profile panel, and a channel row and the sidebar come before the Inbox, since the Inbox's keys (↑/↓, e) cover the whole page while it shows. So with focus in the sidebar, ↑/↓ move between its links, and e marks the focused channel read instead of an Inbox row. `everywhere` is last. Later scopes, such as a message, the thread panel and the image viewer, joined the list by the same rule ([ADR 0100](0100-escape-goes-out-one-level-and-ctrl-brackets-move-between-regions.md) and later tickets).
- **Text fields keep their letters.** Off a text field every row fires. In a text field only chords held with Ctrl, Cmd or Alt fire, plus the rows of the text scopes (the search box and a text box), which fire only in a text field. A letter typed or dictated into a box is always typed. ([ADR 0100](0100-escape-goes-out-one-level-and-ctrl-brackets-move-between-regions.md) lets Escape fire there too, since nothing types it.)
- **Labels come from the table.** `shortcutOf(action)` names an action's chords for `aria-keyshortcuts` and for people. The design system's shortcut controls (`PanelActionButton`, `ShortcutLink` and the rest) take that `Shortcut` instead of a string, and the search box's placeholder and `aria-keyshortcuts` come from it, so no view writes a key by hand.
- **`Mod` is Cmd on a Mac and Ctrl elsewhere.** A chord written with `Mod` matches one key per platform: Cmd (`Meta`) on a Mac and Ctrl (`Control`) elsewhere. Holding the other one doesn't match it, so on a Mac Ctrl+K reaches the text box, and elsewhere Cmd+K (the Windows or Super key) does nothing in the cookout. It is named for the one key that works: ⌘K and `Meta+K` on a Mac, Ctrl+K and `Control+K` elsewhere. On a Mac, Alt shows as ⌥, Shift as ⇧ and Control as ⌃.
- **The lint rule.** `web-rules/keymap-owner` fails a `keydown`, `keyup` or `keypress` listener (or `onkey…` handler) on the page (`document`, `window`, `self` or `globalThis`). It is off only inside `app/modules/keymap/`, the rule's one owner; test files get no exemption. Two canaries hold it: one listener outside the keymap must be reported, one inside it must not.
- **Tests dispatch, not listen.** A test that needs to know whether the page handled a key dispatches a cancelable key event itself, through the browser tests' shared `pressedPrevented` helper, and reads `dispatchEvent`'s result, instead of adding its own key listener to the page.
- **Keys the browser keeps are never bound:** F6, and Ctrl or Cmd with T, W, N, L, D or P.
- **What stays on its widget.** Keys that are a widget's own behaviour rather than shortcuts stay with the widget: the message box's Enter and Shift+Enter, its suggestion list's keys, a panel edge's arrows, the identity card's focus trap and Radix's menu and dialog keys. The lint rule looks only at the page, so these element listeners pass it.
- **The sidebar is one Tab stop.** Its links rove one `tabindex`: the last one focused, else the current page's, else the first. Its rows' More actions buttons leave the tab order, since Shift+F10 and the context-menu key open the same menu on the row. The roving runs in the sidebar's own view code, not in the keymap, which owns keys and not focus.

## Why

Before the keymap, each view kept its own document listener, ordered by capture phase and `defaultPrevented`. Nothing listed the keys, labels drifted from the keys that worked, and every new key risked a clash nobody saw. One table makes the keys listable and the labels true, and the fixed scope order settles which binding wins without each view knowing the others.

Matching `Mod` to either key on every platform took Ctrl+K, a standard text-editing key, from every text box on a Mac. Matching one key per platform gives it back, and a label always names the one key that works.

A test exemption from the lint rule was the only thing tests needed it for, recording keys with a page listener, and dispatching the event answers the same question without one.

## Considered options

- **Keep each view's own document listener**: rejected, for the reasons above.
- **Mark scopes on the page with data attributes**: rejected. A binding's own element (or none, for the whole page) says what it covers, and the fixed scope order says which comes first, without markup only the keymap reads.
- **React context for the keymap**: rejected. The frontend passes its stores down through `CookoutApp`'s props (`docs/web-components.md`), and the keymap is one more.
- **Match `Mod` to Ctrl or Cmd on every platform**: rejected, as it took Ctrl+K from a Mac's text boxes.
- **Cmd only on a Mac, Ctrl or Cmd elsewhere**: rejected. Outside a Mac the Cmd position is the system's key, and a chord that matches two keys on one platform but one on another is harder to explain in the shortcut list.
- **Keep the test exemption so a test can record keys with a page listener**: rejected. Dispatching the event answers the same question.
- **One view binds every `everywhere` action**: rejected. It would have to know about the search box, the channel list and every later global key, and every ticket adding one would edit it.
- **A scope per owner** (`search`, `channels`): rejected. Scopes say where a key applies, not who handles it.

## Consequences

- Adding a shortcut is a row in `KEYS` and a `bind` in the view that owns the action; its label follows from the row.
- Because several bindings share a scope and no single `bind` call knows the others, an action nobody binds is not a type error. A test of the key, which every new key has, catches it instead.
- On a Mac, Ctrl+K in a text box deletes to the end of the line; off a Mac, Cmd+K does nothing. `app/modules/routes/tests/browser/keymap.browser.test.ts` and `app/modules/routes/tests/search-keys.test.tsx` pin both.
