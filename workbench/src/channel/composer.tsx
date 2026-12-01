import type { ChangeEvent, ReactNode } from "react";
import { useCallback, useState } from "react";
import type { Board } from "../board.ts";
import { String as Str } from "effect";

interface ComposerProps {
  readonly board: Board;
  readonly channel: string;
}

const TEXT = {
  label: "Message",
  live: "Messages go to the live board.",
  placeholder: (channel: string): string => `Message #${channel}. Use @Builder or @Reviewer.`,
  send: "Send",
} as const;

export function Composer(props: ComposerProps): ReactNode {
  const { board, channel } = props;
  const [text, setText] = useState("");
  const handleChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
  }, []);
  const handleSend = useCallback(() => {
    if (Str.isNonEmpty(Str.trim(text))) {
      board.send(channel, text);
      setText("");
    }
  }, [board, channel, text]);
  return (
    <div className="flex flex-col gap-2 border-t border-border px-8 py-4">
      <div className="flex items-end gap-3">
        <textarea
          aria-label={TEXT.label}
          className="min-h-20 flex-1 resize-y rounded-lg border border-border bg-card p-3"
          onChange={handleChange}
          placeholder={TEXT.placeholder(channel)}
          value={text}
        />
        <button
          className="rounded-lg bg-foreground px-6 py-3 font-medium text-background"
          onClick={handleSend}
          type="button"
        >
          {TEXT.send}
        </button>
      </div>
      <p className="text-sm text-muted-foreground">{TEXT.live}</p>
    </div>
  );
}
