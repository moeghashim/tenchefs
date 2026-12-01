import { Array as Arr, Option, pipe } from "effect";
import type { Helper } from "../sample.ts";
import { HelperHeader } from "./helper-header.tsx";
import { HelperHome } from "./helper-home.tsx";
import type { ReactNode } from "react";
import { helpers } from "../sample.ts";

interface HelperPageProps {
  readonly name: string;
}

const TEXT = { master: "master", unknown: "No bot has this name.", worker: "worker" } as const;

const MASTER = "petra";

function roleOf(helper: Helper): string {
  if (helper.channel === MASTER) {
    return TEXT.master;
  }
  return TEXT.worker;
}

export function HelperPage(props: HelperPageProps): ReactNode {
  const helper = pipe(
    helpers,
    Arr.findFirst((found) => found.channel === props.name),
  );
  if (Option.isNone(helper)) {
    return <p className="p-8 text-muted-foreground">{TEXT.unknown}</p>;
  }
  return (
    <>
      <HelperHeader helper={helper.value} role={roleOf(helper.value)} />
      <HelperHome helper={helper.value} />
    </>
  );
}
