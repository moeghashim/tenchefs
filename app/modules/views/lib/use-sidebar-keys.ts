import { focusEnd, moveFocus, roving, sidebar } from "./sidebar-roving.ts";
import { markRead, markShownRead, moveToSection, openSchedules, stepTo, toggleSubscription } from "./channel-keys.ts";
import type { SidebarKeys } from "./use-channel-keys.ts";
import { sectionActions } from "./section-keys.ts";
import { useChannelKeys } from "./use-channel-keys.ts";
import { useEffect } from "react";

function useSidebarKeys(props: SidebarKeys): void {
  const { keymap } = props;
  const keys = useChannelKeys(props);
  useEffect(() => roving(), []);
  useEffect(() => {
    const unbind = [
      keymap.bind({
        actions: {
          markShownChannelRead: markShownRead(keys),
          nextChannel: stepTo({ keys, step: "next", unreadOnly: false }),
          nextUnreadChannel: stepTo({ keys, step: "next", unreadOnly: true }),
          previousChannel: stepTo({ keys, step: "previous", unreadOnly: false }),
          previousUnreadChannel: stepTo({ keys, step: "previous", unreadOnly: true }),
        },
        scope: "everywhere",
      }),
      keymap.bind({
        actions: {
          firstLink: focusEnd("first"),
          lastLink: focusEnd("last"),
          nextLink: moveFocus("next"),
          previousLink: moveFocus("previous"),
        },
        scope: "sidebar",
        within: sidebar,
      }),
      keymap.bind({
        actions: {
          markChannelRead: markRead(keys),
          moveToSection: moveToSection(keys),
          openSchedules: openSchedules(keys),
          toggleSubscription: toggleSubscription(keys),
        },
        scope: "channel row",
        within: sidebar,
      }),
      keymap.bind({ actions: sectionActions(keys), scope: "Section", within: sidebar }),
    ];
    return (): void => {
      for (const each of unbind) {
        each();
      }
    };
  }, [keymap, keys]);
}

export { useSidebarKeys };
