import type { ChannelName, SectionId } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";

const SIDEBAR = 'nav[aria-label="Sidebar"]';

interface Placed {
  readonly channel: ChannelName;
  readonly section: SectionId | null;
}

export function placedChannel({ channel, section }: Placed): () => unknown {
  return () =>
    globalThis.document.querySelector(`${SIDEBAR} a[href="${hrefOf({ channel, name: "channel" })}"]`) ??
    globalThis.document.querySelector(`${SIDEBAR} button[data-section="${String(section)}"]`);
}
