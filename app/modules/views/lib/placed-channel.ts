import type { ChannelName, SectionId } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { labelled } from "../../text/index.ts";

interface Placed {
  readonly channel: ChannelName;
  readonly section: SectionId | null;
}

export function placedChannel({ channel, section }: Placed): () => unknown {
  return () => {
    const sidebar = `nav${labelled("regions.sidebar")}`;
    return (
      globalThis.document.querySelector(`${sidebar} a[href="${hrefOf({ channel, name: "channel" })}"]`) ??
      globalThis.document.querySelector(`${sidebar} button[data-section="${String(section)}"]`)
    );
  };
}
