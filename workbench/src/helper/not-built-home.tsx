import type { Helper } from "../sample.ts";
import type { ReactNode } from "react";
import { channelHref } from "../route.ts";

interface NotBuiltHomeProps {
  readonly helper: Helper;
}

const TEXT = {
  channel: (channel: string): string => `Follow the work in #${channel}`,
  empty: (name: string): string =>
    `${name} has no merged step yet. Its home fills in from the code after its first merge.`,
} as const;

export function NotBuiltHome(props: NotBuiltHomeProps): ReactNode {
  const { helper } = props;
  return (
    <div className="flex flex-col gap-3 px-8 py-6">
      <p className="text-muted-foreground">{TEXT.empty(helper.name)}</p>
      <a className="underline" href={channelHref(helper.channel)}>
        {TEXT.channel(helper.channel)}
      </a>
    </div>
  );
}
