import type { CookoutClient, CookoutEvent, Section } from "../../sdk/index.ts";
import type { Slice } from "./slice.ts";

type Sections = readonly Section[] | null;

type SectionsClient = Pick<CookoutClient, "listSections">;

const LOADING: Sections = null;

function applied(state: Sections, event: CookoutEvent): Sections {
  if (event.type !== "sections" || JSON.stringify(event.sections) === JSON.stringify(state)) {
    return state;
  }
  return event.sections;
}

const sectionsSlice: Slice<Sections, SectionsClient> = {
  apply: applied,
  empty: LOADING,
  read: async (client, held) => {
    try {
      const { sections } = await client.listSections();
      return sections;
    } catch {
      return held ?? [];
    }
  },
};

export { type Sections, type SectionsClient, sectionsSlice };
