import { MarkdownCode } from "./markdown-code.tsx";
import { MarkdownLink } from "./markdown-link.tsx";
import { MarkdownMention } from "./markdown-mention.tsx";
import { MarkdownShortlink } from "./markdown-shortlink.tsx";
import { SHORTLINK } from "./markdown-tree.ts";

const LINK = "a";

const MESSAGE_COMPONENTS = {
  [LINK]: MarkdownLink,
  [SHORTLINK]: MarkdownShortlink,
  code: MarkdownCode,
  h1: "strong",
  h2: "strong",
  h3: "strong",
  h4: "strong",
  h5: "strong",
  h6: "strong",
  span: MarkdownMention,
} as const;

export { MESSAGE_COMPONENTS };
