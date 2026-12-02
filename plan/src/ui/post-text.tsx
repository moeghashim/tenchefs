import { MarkdownText } from "../../../app/modules/views/markdown.tsx";
import type { ReactNode } from "react";
import { useMemo } from "react";

interface PostTextProps {
  readonly text: string;
}

const NO_MENTIONS: readonly [] = [];

export function PostText(props: PostTextProps): ReactNode {
  const { text } = props;
  const message = useMemo(() => ({ mentions: NO_MENTIONS, text }), [text]);
  return (
    <div className="prose-sm max-w-none text-[13.5px] break-words [&_a]:underline [&_code]:font-mono [&_li]:ml-4 [&_ol]:list-decimal [&_p]:my-1 [&_pre]:overflow-x-auto [&_ul]:list-disc">
      <MarkdownText me="" message={message} />
    </div>
  );
}
