/**
 * The language each person reads the web app in, on the backend (`index.ts` has its wire types and path).
 * `languageRoutes` read and choose the caller's own. Only a human has one: an agent gets 403 `human_only`. They sit
 * behind the server's token gate. `languageResponseSchemas` are the response Schemas the SDK's validators are
 * generated from, by their wire type's name.
 */
import { LanguageResponseSchema } from "./lib/server/wire.ts";

export { languageRoutes } from "./lib/server/routes.ts";

export const languageResponseSchemas = { LanguageResponse: LanguageResponseSchema } as const;
