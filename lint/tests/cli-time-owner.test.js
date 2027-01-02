import { cliTimeOwner } from "../rules/cli-time-owner.js";
import { ruleTester } from "./rule-tester.js";

const utc = [{ messageId: "utc" }];
const format = [{ messageId: "format" }];

ruleTester.run("cli-time-owner", cliTimeOwner, {
  invalid: [
    { code: `const line = \`The code lasts until \${expiresAt}.\`;`, errors: utc },
    { code: `const line = \`last wake run \${run.startedAt}\`;`, errors: utc },
    { code: `const line = \`posts at \${next.due}\`;`, errors: utc },
    { code: `const line = \`now \${isoTimeOf(now)}\`;`, errors: utc },
    { code: 'const line = "until " + expiresAt;', errors: utc },
    { code: 'const line = expiresAt + " is the end";', errors: utc },
    { code: 'const field = ["Created", shown(role.createdAt)];', errors: utc },
    { code: "printText(event.at);", errors: utc },
    { code: 'const column = { cell: ({ madeAt }) => madeAt, header: "MADE" };', errors: utc },
    { code: "const text = DateTime.formatIso(now);", errors: format },
    { code: "const text = pipe(now, DateTime.formatUtc);", errors: format },
    { code: "const text = date.toISOString();", errors: format },
  ],
  valid: [
    { code: `const line = \`The code lasts until \${timeText(expiresAt)}.\`;` },
    { code: 'const field = ["Created", shown(timeText(role.createdAt))];' },
    { code: 'const column = { cell: ({ madeAt }) => timeText(madeAt), header: "MADE" };' },
    { code: "printAnswer({ text, value: { expiresAt } });" },
    { code: "encodeEvent({ ...event, at: isoTimeOf(now) });" },
    { code: `const line = \`\${agent} \${format}\`;` },
    { code: "const since = DateTime.toEpochMillis(now);" },
    { code: "const sum = count + 1;" },
    { code: "const next = args[at + 1];" },
    { code: `const line = \`\${text} \${at}\`;` },
    { code: 'const value = names["at"];' },
    { code: "const text = formatter.format(number);" },
  ],
});
