const OWN_ARROWS = '[role="menu"], [role="menubar"], [role="listbox"]';

interface Leaving {
  readonly target: EventTarget | null;
  readonly panel: string;
}

function leavesPanel({ panel, target }: Leaving): boolean {
  return target instanceof Element && target.closest(panel) !== null && target.closest(OWN_ARROWS) === null;
}

export { leavesPanel };
