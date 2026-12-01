import type { ReactNode } from "react";

const TEXT = { sample: "Sample data. No company uses the system yet." } as const;

export function SampleNote(): ReactNode {
  return (
    <p className="ml-auto rounded-full bg-mention-bg px-4 py-1 text-sm font-medium text-mention-bar">{TEXT.sample}</p>
  );
}
