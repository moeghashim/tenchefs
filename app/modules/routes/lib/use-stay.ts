import { useCallback, useContext } from "react";
import { LandingContext } from "../../landing/index.ts";
import { toInbox } from "./use-login-link.ts";

export function useStay(): () => void {
  const { ask: land } = useContext(LandingContext);
  return useCallback(() => {
    toInbox();
    land();
  }, [land]);
}
