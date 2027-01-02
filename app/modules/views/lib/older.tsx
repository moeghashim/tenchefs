import { Alert } from "../../design-system/content.tsx";
import type { ChannelMessagesState } from "../../board/index.ts";
import { QuietButton } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

type OlderState = Extract<ChannelMessagesState, { readonly status: "loaded" }>["older"];

interface OlderProps {
  readonly older: OlderState;
  readonly onLoad: () => void;
  readonly feed: string;
}

export function Older(props: OlderProps): ReactNode {
  const { older } = props;
  const loading = older.status === "loading";
  return (
    <>
      <QuietButton controls={props.feed} disabled={loading} onClick={props.onLoad}>
        {loading && textOf("older.loading")}
        {!loading && textOf("older.idle")}
      </QuietButton>
      {older.status === "failed" && (
        <Alert>{textOf("older.couldntLoadOlderMessages", { code: older.code, message: older.message })}</Alert>
      )}
    </>
  );
}
