import { DeleteIcon } from "./delete-icon.tsx";
import type { DeleteIconButtonParts } from "./delete-icon-button-parts.ts";
import { ICON_BUTTON } from "./icon-button-style.ts";
import type { ReactNode } from "react";

export function DeleteIconButton(parts: DeleteIconButtonParts): ReactNode {
  const { onClick } = parts;
  return (
    <button aria-label={parts.label} className={ICON_BUTTON} onClick={onClick} title={parts.label} type="button">
      <DeleteIcon />
    </button>
  );
}
