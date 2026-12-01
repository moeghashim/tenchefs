import type { ReactNode } from "react";

interface DetailItemProps {
  readonly label: string;
  readonly children: ReactNode;
}

export function DetailItem(props: DetailItemProps): ReactNode {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm text-muted-foreground">{props.label}</h3>
      {props.children}
    </div>
  );
}
