import { Config } from "effect";

export const npmRegistry = Config.String("NPM_CONFIG_REGISTRY").pipe(Config.withDefault("https://registry.npmjs.org"));
