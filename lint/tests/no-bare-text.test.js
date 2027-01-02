import { noBareText } from "../rules/no-bare-text.js";
import { ruleTester } from "./rule-tester.js";

const errors = [{ messageId: "bare" }];

ruleTester.run("no-bare-text", noBareText, {
  invalid: [
    { code: "const view = <p>No replies yet.</p>;", errors, filename: "view.tsx" },
    { code: "const view = <p>agent</p>;", errors, filename: "view.tsx" },
    { code: 'const view = <p>{"posted in"}</p>;', errors, filename: "view.tsx" },
    { code: `const view = <p>{\`\${count} unread\`}</p>;`, errors, filename: "view.tsx" },
    { code: 'const view = <p>{"last seen " + ago}</p>;', errors, filename: "view.tsx" },
    { code: 'const view = <p>{open ? "collapse" : name}</p>;', errors, filename: "view.tsx" },
    { code: 'const view = <p>{name ?? "nobody"}</p>;', errors, filename: "view.tsx" },
    { code: 'const view = <nav aria-label="sidebar" />;', errors, filename: "view.tsx" },
    { code: 'const view = <a title="all of it" />;', errors, filename: "view.tsx" },
    { code: 'const view = <input placeholder={"search"} />;', errors, filename: "view.tsx" },
    { code: `const view = <img alt={\`picture of \${name}\`} />;`, errors, filename: "view.tsx" },
    { code: 'const view = <Field label="name" />;', errors, filename: "view.tsx" },
    { code: 'const AGENT = "agent"; const view = <b>{AGENT}</b>;', errors, filename: "view.tsx" },
    {
      code: 'const TEXT = { you: "you", me: "me" } as const; const view = <b>{TEXT.you}</b>;',
      errors,
      filename: "view.tsx",
    },
    {
      code: 'const TEXT = { you: "you", ...more } satisfies Words; const view = <b>{TEXT[which]}</b>;',
      errors,
      filename: "view.tsx",
    },
    { code: 'export const label = "Delete";', errors },
    { code: 'const label = "Mark all as read";', errors },
    { code: 'const label = "(deactivated)";', errors },
    {
      code: 'const TEXT = { nested: { you: "you" } }; const view = <b>{TEXT.nested.you}</b>;',
      errors,
      filename: "view.tsx",
    },
    { code: 'const ended = " · Session ended";', errors },
    { code: `const why = \`Couldn't load it (\${code}): \${message}\`;`, errors },
  ],
  valid: [
    { code: 'const view = <p>{textOf("threadReplies.empty")}</p>;', filename: "view.tsx" },
    { code: 'const view = <nav aria-label={textOf("regions.sidebar")} />;', filename: "view.tsx" },
    { code: `const view = <p>{\`@\${name}\`}</p>;`, filename: "view.tsx" },
    { code: "const view = <p> — </p>;", filename: "view.tsx" },
    { code: "const view = <p>{count - one}</p>;", filename: "view.tsx" },
    { code: "const view = <input title />;", filename: "view.tsx" },
    { code: 'const view = <p className="flex gap-2" role="status" />;', filename: "view.tsx" },
    { code: 'const SEND = "Enter"; const view = <kbd>{SEND}</kbd>;', filename: "view.tsx" },
    { code: 'const isEnter = key === "Enter";' },
    { code: 'const isFiles = types.includes("Files");' },
    { code: 'keymap.bind({ actions, scope: "Section" });' },
    { code: 'throw new Error("A view that reads the board store is drawn inside Authors.");' },
    { code: 'const path = "M8 3v10M4 9l4 4 4-4";' },
    { code: 'const feed = "main [role=feed] article";' },
  ],
});
