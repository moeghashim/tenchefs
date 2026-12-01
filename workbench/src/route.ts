import { String as Str } from "effect";
import { useSyncExternalStore } from "react";

type Overview = "architecture" | "live" | "template";

type Route =
  | { readonly page: "channel"; readonly channel: string }
  | { readonly page: "helper"; readonly name: string }
  | { readonly page: Overview };

const FIRST: Route = { channel: "petra", page: "channel" };

const PAGES: Readonly<Partial<Record<string, (name: string) => Route>>> = {
  architecture: () => ({ page: "architecture" }),
  channels: (name) => ({ channel: name, page: "channel" }),
  helpers: (name) => ({ name, page: "helper" }),
  live: () => ({ page: "live" }),
  template: () => ({ page: "template" }),
};

function routeOf(hash: string): Route {
  const [, page = "", name = ""] = Str.split(hash, "/");
  const made = PAGES[page];
  if (typeof made !== "function") {
    return FIRST;
  }
  return made(decodeURIComponent(name));
}

function subscribeToHash(listener: () => void): () => void {
  globalThis.addEventListener("hashchange", listener);
  return () => {
    globalThis.removeEventListener("hashchange", listener);
  };
}

function currentHash(): string {
  return globalThis.location.hash;
}

function useRoute(): Route {
  return routeOf(useSyncExternalStore(subscribeToHash, currentHash));
}

function channelHref(channel: string): string {
  return `#/channels/${encodeURIComponent(channel)}`;
}

function helperHref(name: string): string {
  return `#/helpers/${encodeURIComponent(name)}`;
}

export type { Overview, Route };
export { channelHref, helperHref, useRoute };
