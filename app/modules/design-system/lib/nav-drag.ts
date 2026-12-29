import type { DragEvent } from "react";

const CARRIED = "application/x-cookout-nav-link";
const FROM = "application/x-cookout-nav-from-";

interface Starting {
  readonly carried: string;
  readonly event: DragEvent;
}

interface Over {
  readonly event: DragEvent;
  readonly zone: string;
}

function startNavDrag({ carried, event }: Starting): void {
  event.dataTransfer.clearData();
  event.dataTransfer.setData(CARRIED, carried);
  event.dataTransfer.effectAllowed = "move";
}

function carriesNavLink(event: DragEvent): boolean {
  return event.dataTransfer.types.includes(CARRIED);
}

function markNavDragFrom({ event, zone }: Over): void {
  if (carriesNavLink(event)) {
    event.dataTransfer.setData(`${FROM}${zone}`, zone);
  }
}

function comesFromElsewhere({ event, zone }: Over): boolean {
  return carriesNavLink(event) && !event.dataTransfer.types.includes(`${FROM}${zone}`);
}

function carriedNavLink(event: DragEvent): string {
  return event.dataTransfer.getData(CARRIED);
}

export { carriedNavLink, comesFromElsewhere, markNavDragFrom, startNavDrag };
