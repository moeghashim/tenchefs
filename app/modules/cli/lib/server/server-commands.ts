import { boardCommand, boardSyntax } from "./board-command.ts";
import { openRoutes, routes } from "./route-list.ts";
import { Array as Arr } from "effect";
import type { ServeLayers } from "./serve-stores.ts";
import { healthPath } from "../../../http/index.ts";
import { updateCommand } from "./update.ts";

export function serverCommands(layers: ServeLayers): readonly [ReturnType<typeof boardCommand>, typeof updateCommand] {
  return [boardCommand(layers), updateCommand];
}

export const serverSyntax = [boardSyntax, updateCommand] as const;

export { withUpdateNotice } from "./update-notice.ts";

export { cookoutServer, type ServeLayers } from "./serve.ts";

export const routeNames: readonly { readonly method: string; readonly path: string }[] = [
  { method: "GET", path: healthPath },
  ...Arr.map([...routes, ...openRoutes], ({ method, path }) => ({ method, path })),
];
