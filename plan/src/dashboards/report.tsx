import type { Current } from "./latest.ts";
import { DASHBOARDS } from "../selection.ts";
import { DashboardBlocks } from "./dashboard-blocks.tsx";
import type { MessageId } from "../../../app/modules/sdk/index.ts";
import type { ReactNode } from "react";
import { boardThreadHref } from "../ui/board-href.ts";
import { dateTimeOf } from "../../../app/modules/format/index.ts";
import { words } from "./labels.ts";

interface Props {
  readonly current: Current;
  readonly place: { readonly channel: string; readonly id: MessageId };
  readonly detail: boolean;
  readonly starter: string;
}
function heading({ detail, current: { dashboard }, place }: Props): ReactNode {
  if (detail) {
    return (
      <>
        <h2 className="text-xl font-semibold">{dashboard.title}</h2>
        {typeof dashboard.description === "string" && <p>{dashboard.description}</p>}
      </>
    );
  }
  return (
    <a className="font-semibold text-link hover:underline" href={`${DASHBOARDS}/${String(place.id)}`}>
      {dashboard.title}
    </a>
  );
}
export function Report(props: Props): ReactNode {
  const {
    detail,
    starter,
    place,
    current: { dashboard, createdAt, reason },
  } = props;
  return (
    <article className="flex flex-col gap-3 rounded-lg border bg-surface p-4">
      {heading(props)}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{`@${starter}`}</span>
        <time dateTime={createdAt}>{dateTimeOf(createdAt)}</time>
        {detail && (
          <a className="ml-auto text-link hover:underline" href={boardThreadHref(place)}>
            {words.open}
          </a>
        )}
      </div>
      {reason !== null && <p className="text-xs text-destructive">{`${words.rejected}: ${reason}`}</p>}
      {detail && <DashboardBlocks dashboard={dashboard} />}
    </article>
  );
}
