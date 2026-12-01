import type { ReactNode } from "react";

interface SideSectionProps {
  readonly label: string;
  readonly children: ReactNode;
}

export function SideSection(props: SideSectionProps): ReactNode {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-3 pb-1 text-sm text-muted-foreground">{props.label}</h2>
      {props.children}
    </section>
  );
}
