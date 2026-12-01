import type { ReactNode } from "react";

interface ActionsHeaderProps {
  readonly label: string;
}

export function ActionsHeader(props: ActionsHeaderProps): ReactNode {
  return (
    <th className="w-0 px-3 py-2" scope="col">
      <span className="sr-only">{props.label}</span>
    </th>
  );
}
