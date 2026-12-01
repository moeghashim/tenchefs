import type { Helper } from "../sample.ts";
import { NotBuiltHome } from "./not-built-home.tsx";
import { PetraHome } from "./petra-home.tsx";
import type { ReactNode } from "react";

interface HelperHomeProps {
  readonly helper: Helper;
}

const MASTER = "petra";

export function HelperHome(props: HelperHomeProps): ReactNode {
  if (props.helper.channel === MASTER) {
    return <PetraHome />;
  }
  return <NotBuiltHome helper={props.helper} />;
}
