import { Alert } from "../../design-system/content.tsx";
import type { ChannelMessagesState } from "../../board/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

type ReadState = Extract<ChannelMessagesState, { readonly status: "loaded" }>["read"];

interface ReadRefusalProps {
  readonly read: ReadState;
}

export function ReadRefusal(props: ReadRefusalProps): ReactNode {
  const { read } = props;
  if (read.status !== "failed") {
    return null;
  }
  return <Alert>{textOf("readRefusal.couldntMarkTheChannelRead", { code: read.code, message: read.message })}</Alert>;
}
