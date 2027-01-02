import { Alert, ItemList, ItemRow } from "../../design-system/content.tsx";
import type { CallState, SchemaProblem } from "../../board/index.ts";
import type { PromptField } from "./prompt-fields.ts";
import type { ReactNode } from "react";
import { fieldNamed } from "./prompt-fields.ts";
import { textOf } from "../../text/index.ts";

const NONE = 0;

interface CallRefusalProps {
  readonly call: CallState;
  readonly fields: readonly PromptField[];
}

function problemText(problem: SchemaProblem): string {
  return `${problem.path.join(".")}: ${problem.message}`;
}

export function CallRefusal(props: CallRefusalProps): ReactNode {
  const { call, fields } = props;
  if (call.status !== "failed") {
    return null;
  }
  const problems = call.problems.filter((problem) => fieldNamed({ fields, problem }) === null);
  return (
    <Alert>
      {textOf("callRefusal.couldntCall", {
        code: call.code,
        message: call.message,
        webhookCommand: call.webhookCommand,
      })}
      {problems.length > NONE && (
        <ItemList label={textOf("callRefusal.problems")}>
          {problems.map((problem) => (
            <ItemRow key={problemText(problem)}>{problemText(problem)}</ItemRow>
          ))}
        </ItemList>
      )}
    </Alert>
  );
}
