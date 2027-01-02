import { Alert, Muted } from "../../design-system/content.tsx";
import { Button, ButtonRow, TokenText } from "../../design-system/controls.tsx";
import type { IdentityActions } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { timeOf } from "../../format/index.ts";
import { useSyncExternalStore } from "react";

interface LoginLinkShownProps {
  readonly actions: IdentityActions;
  readonly name: IdentityName;
  readonly own?: boolean;
}

interface Warned {
  readonly expiresAt: string;
  readonly name: IdentityName;
  readonly own: boolean;
}

function warningOf({ expiresAt, name, own }: Warned): string {
  const at = timeOf(expiresAt).full;
  if (own) {
    return textOf("loginLinkShown.itLogsYouInOnce", { at });
  }
  return textOf("loginLinkShown.itLogsInOnceAnd", { at, name });
}

export function LoginLinkShown(props: LoginLinkShownProps): ReactNode {
  const { actions } = props;
  const { loginLink } = useSyncExternalStore(actions.subscribe, actions.snapshot);
  const handleCopy = actions.copyLoginLink;
  const handleDone = actions.forgetLoginLink;
  if (loginLink.status === "failed") {
    return (
      <Alert>
        {textOf("loginLinkShown.couldntSendALoginLink", { code: loginLink.code, message: loginLink.message })}
      </Alert>
    );
  }
  if (loginLink.status !== "shown") {
    return null;
  }
  return (
    <>
      <TokenText label={textOf("loginLinkShown.label")} token={loginLink.link} />
      <Muted>{warningOf({ expiresAt: loginLink.expiresAt, name: props.name, own: props.own ?? false })}</Muted>
      <ButtonRow>
        <Button focused onClick={handleCopy}>
          {textOf("loginLinkShown.copy")}
        </Button>
        <Button onClick={handleDone}>{textOf("loginLinkShown.done")}</Button>
      </ButtonRow>
    </>
  );
}
