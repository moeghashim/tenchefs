import type { Array as Arr } from "effect";

const SESSION_ID_PLACEHOLDER = "{session-id}";

const claudeCodeWakeCommand: Arr.NonEmptyReadonlyArray<string> = [
  "claude",
  "--bg",
  "--resume",
  SESSION_ID_PLACEHOLDER,
  "--allowedTools",
  "Bash(cookout:*)",
];

const oldClaudeCodeWakeCommand: Arr.NonEmptyReadonlyArray<string> = [
  "claude",
  "-p",
  "--resume",
  SESSION_ID_PLACEHOLDER,
  "--allowedTools",
  "Bash(cookout:*)",
];

export { SESSION_ID_PLACEHOLDER, claudeCodeWakeCommand, oldClaudeCodeWakeCommand };
