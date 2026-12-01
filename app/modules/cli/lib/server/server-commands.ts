import { openRoutes, routes } from "./route-list.ts";
import { serveCommand, serveSyntax } from "./serve.ts";
import { Array as Arr } from "effect";
import type { ServeLayers } from "./serve-stores.ts";
import { adminCommand } from "./admin.ts";
import { healthPath } from "../../../http/index.ts";

export function serverCommands(layers: ServeLayers): readonly [ReturnType<typeof serveCommand>, typeof adminCommand] {
  return [serveCommand(layers), adminCommand];
}

export const serverSyntax = [serveSyntax, adminCommand] as const;

export { cookoutServer, type ServeLayers } from "./serve.ts";

export const routeNames: readonly { readonly method: string; readonly path: string }[] = [
  { method: "GET", path: healthPath },
  ...Arr.map([...routes, ...openRoutes], ({ method, path }) => ({ method, path })),
];
