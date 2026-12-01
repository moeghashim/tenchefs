import type { ReactNode } from "react";

interface PageHeaderProps {
  readonly title: string;
  readonly children?: ReactNode;
}

export function PageHeader(props: PageHeaderProps): ReactNode {
  return (
    <header className="flex min-h-20 flex-wrap items-center gap-4 border-b border-border px-8 py-4">
      <h1 className="text-xl font-semibold">{props.title}</h1>
      {props.children}
    </header>
  );
}
