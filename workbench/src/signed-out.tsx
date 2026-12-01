import type { ReactNode } from "react";

const TEXT = {
  logIn: "Log in on the board",
  why: "The workbench reads the live board as you. Log in on the board first, then come back here.",
} as const;

export function SignedOut(): ReactNode {
  return (
    <div className="flex flex-col gap-3 p-8">
      <p className="text-muted-foreground">{TEXT.why}</p>
      <a className="underline" href="/">
        {TEXT.logIn}
      </a>
    </div>
  );
}
