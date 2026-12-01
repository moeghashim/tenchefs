import { DeleteIcon } from "./delete-icon.tsx";
import { LogOutIcon } from "./log-out-icon.tsx";

export const SESSION_MENU_ICONS = {
  "log-out": LogOutIcon,
  revoke: DeleteIcon,
} as const;
