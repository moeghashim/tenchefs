import { getJson, send } from "./request.ts";
import type { ClientConnection } from "./request.ts";
import type { LanguageCalls } from "../../language/index.ts";
import { isLanguageResponse } from "./generated/validators.js";
import { languagePath } from "../../language/index.ts";

function languageCalls(server: ClientConnection): LanguageCalls {
  return {
    chooseLanguage: async (language) => {
      const body = { language };
      const chosen = await send(server, { body, isExpected: isLanguageResponse, method: "PUT", path: languagePath });
      return chosen;
    },
    getLanguage: async () => {
      const found = await getJson(server, languagePath, isLanguageResponse);
      return found;
    },
  };
}

export { languageCalls };
