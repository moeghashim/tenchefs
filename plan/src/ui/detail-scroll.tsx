import type { ReactNode } from "react";

interface DetailScrollProps {
  readonly children: ReactNode;
}

export function DetailScroll(props: DetailScrollProps): ReactNode {
  return <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">{props.children}</div>;
}
