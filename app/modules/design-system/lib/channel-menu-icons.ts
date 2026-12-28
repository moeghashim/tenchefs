import { ArrowDownIcon } from "./arrow-down-icon.tsx";
import { ArrowUpIcon } from "./arrow-up-icon.tsx";
import { BellIcon } from "./bell-icon.tsx";
import { BellOffIcon } from "./bell-off-icon.tsx";
import { ClockIcon } from "./clock-icon.tsx";
import { DeleteIcon } from "./delete-icon.tsx";
import { HashIcon } from "./hash-icon.tsx";
import { PencilIcon } from "./pencil-icon.tsx";
import { SectionIcon } from "./section-icon.tsx";

export const CHANNEL_MENU_ICONS = {
  "delete-section": DeleteIcon,
  "move-down": ArrowDownIcon,
  "move-to-section": SectionIcon,
  "move-up": ArrowUpIcon,
  "open-in-channel": HashIcon,
  "rename-section": PencilIcon,
  schedule: ClockIcon,
  subscribe: BellIcon,
  unsubscribe: BellOffIcon,
} as const;
