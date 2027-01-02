import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Landing } from "../../landing/index.ts";
import type { Place } from "../../paths/index.ts";
import type { Session } from "../../board/index.ts";
import { labelled } from "../../text/index.ts";
import { locationOf } from "../../paths/index.ts";

type Status = ReturnType<Session["snapshot"]>["status"];

const APPROVE = "main button";
const HEADING = "main h1";

interface Landed {
  readonly hash: string;
  readonly landing: Landing;
  readonly session: Session;
}

function threadTarget(route: Place["route"]): string | null {
  if (route.name !== "thread") {
    return null;
  }
  const panel = `aside${labelled("regions.thread")}`;
  if (route.alone === true) {
    return `${panel} h2`;
  }
  return `${panel} textarea`;
}

function targetOf({ profile, route }: Place): string {
  if (profile !== null || route.name === "profile") {
    return `aside${labelled("regions.profile")} h2`;
  }
  const thread = threadTarget(route);
  if (thread !== null) {
    return thread;
  }
  if (route.name === "channel") {
    return `main form${labelled("messageFooter.form")} textarea`;
  }
  return HEADING;
}

function landingTarget(hash: string): string {
  return targetOf(locationOf(hash));
}

interface Settling {
  readonly asked: boolean;
  readonly landing: Landing;
  readonly status: Status;
  readonly target: string;
  readonly was: Status;
}

function settled({ asked, landing, status, target, was }: Settling): void {
  if (status === "logged-out") {
    landing.watch(APPROVE);
    return;
  }
  if (status !== "logged-in") {
    return;
  }
  if (was === "logged-out") {
    landing.watch(target);
  } else if (asked) {
    landing.settle(target);
  }
}

function useLanding({ hash, landing, session }: Landed): void {
  const asked = useSyncExternalStore(landing.subscribe, landing.snapshot);
  const { status } = useSyncExternalStore(session.subscribe, session.snapshot);
  const before = useRef(status);
  const target = landingTarget(hash);
  useEffect(() => {
    const was = before.current;
    before.current = status;
    settled({ asked, landing, status, target, was });
  }, [asked, landing, status, target]);
}

export { landingTarget, useLanding };
