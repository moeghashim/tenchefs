import type { Plugin } from "vite";
import path from "node:path";

const IMPORTED = "./lib/languages.ts";
const IMPORTER = path.join("app", "modules", "text", "index.ts");
const WITH_PSEUDO = "\0languages-with-pseudo";

function pseudoLanguagePlugin(root: string): Plugin {
  const shipped = JSON.stringify(path.join(root, "app", "modules", "text", "lib", "languages.ts"));
  const pseudo = JSON.stringify(path.join(root, "app", "modules", "testing", "pseudo-language.ts"));
  return {
    enforce: "pre",
    load: (id) => {
      if (id !== WITH_PSEUDO) {
        return null;
      }
      return [
        `import { languages as shipped } from ${shipped};`,
        `import { pseudoLanguage } from ${pseudo};`,
        "const [english] = shipped;",
        "export const languages = [...shipped, pseudoLanguage(english)];",
      ].join("\n");
    },
    name: "cookout-pseudo-language",
    resolveId: (source, importer = "") => {
      if (source === IMPORTED && importer === path.join(root, IMPORTER)) {
        return WITH_PSEUDO;
      }
      return null;
    },
  };
}

export { pseudoLanguagePlugin };
