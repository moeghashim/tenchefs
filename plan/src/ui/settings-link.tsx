import { FooterLink } from "../../../app/modules/design-system/layout.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";
import { boardHref } from "./board-href.ts";

const SETTINGS = boardHref("settings");

export function SettingsLink(): ReactNode {
  return (
    <FooterLink active={false} href={SETTINGS}>
      {TEXT.settings}
    </FooterLink>
  );
}
