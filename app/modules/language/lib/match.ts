import type { Language } from "../../text/index.ts";

interface Matching {
  readonly languages: readonly [Language, ...(readonly Language[])];
  readonly wanted: readonly string[];
}

function spokenAndWritten(tag: string): string | null {
  try {
    const { language, script } = new Intl.Locale(tag).maximize();
    return `${language}-${script ?? ""}`;
  } catch {
    return null;
  }
}

function matching(languages: readonly Language[], tag: string): Language | null {
  const exact = languages.find((language) => language.tag.toLowerCase() === tag.toLowerCase()) ?? null;
  if (exact !== null) {
    return exact;
  }
  const asked = spokenAndWritten(tag);
  return languages.find((language) => asked !== null && spokenAndWritten(language.tag) === asked) ?? null;
}

function firstMatching({ languages, wanted }: Matching): Language {
  const [english] = languages;
  for (const tag of wanted) {
    const found = matching(languages, tag);
    if (found !== null) {
      return found;
    }
  }
  return english;
}

export { firstMatching };
