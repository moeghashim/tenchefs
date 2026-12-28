import type { ChangeSectionRequest, ChannelName, CookoutClient, SectionId } from "../../sdk/index.ts";
import type { Part } from "./slice.ts";
import type { Sections } from "./sections-slice.ts";

type SectionCallsClient = Pick<CookoutClient, "changeSection" | "createSection" | "deleteSection" | "placeChannel">;

interface SectionCalls {
  readonly create: (name: string) => Promise<void>;
  readonly change: (id: SectionId, change: ChangeSectionRequest) => Promise<void>;
  readonly delete: (id: SectionId) => Promise<void>;
  readonly place: (channel: ChannelName, section: SectionId | null) => Promise<void>;
}

interface SectionCallsOptions {
  readonly client: SectionCallsClient;
  readonly sections: Pick<Part<Sections>, "apply">;
}

function createSectionCalls({ client, sections: held }: SectionCallsOptions): SectionCalls {
  return {
    change: async (id, change) => {
      const { sections } = await client.changeSection(id, change);
      held.apply({ sections, type: "sections" });
    },
    create: async (name) => {
      const { sections } = await client.createSection({ name });
      held.apply({ sections, type: "sections" });
    },
    delete: async (id) => {
      const { sections } = await client.deleteSection(id);
      held.apply({ sections, type: "sections" });
    },
    place: async (channel, section) => {
      const { sections } = await client.placeChannel(channel, section);
      held.apply({ sections, type: "sections" });
    },
  };
}

export { type SectionCalls, type SectionCallsClient, createSectionCalls };
