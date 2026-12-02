import Markdown from "react-markdown";
import type { ReactNode } from "react";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

interface PostTextProps {
  readonly text: string;
}

const PLUGINS = [remarkGfm, remarkBreaks];

export function PostText(props: PostTextProps): ReactNode {
  return (
    <div className="prose-sm max-w-none text-[13.5px] break-words [&_a]:underline [&_code]:font-mono [&_li]:ml-4 [&_ol]:list-decimal [&_p]:my-1 [&_pre]:overflow-x-auto [&_ul]:list-disc">
      <Markdown remarkPlugins={PLUGINS}>{props.text}</Markdown>
    </div>
  );
}
