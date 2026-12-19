import { boardStoreOwner } from "./rules/board-store-owner.js";
import { cliOutputOwner } from "./rules/cli-output-owner.js";
import { keymapOwner } from "./rules/keymap-owner.js";
import { pageFocusOwner } from "./rules/page-focus-owner.js";
import { pageTitleOwner } from "./rules/page-title-owner.js";

const webRules = {
  meta: { name: "web-rules" },
  rules: {
    "board-store-owner": boardStoreOwner,
    "cli-output-owner": cliOutputOwner,
    "keymap-owner": keymapOwner,
    "page-focus-owner": pageFocusOwner,
    "page-title-owner": pageTitleOwner,
  },
};

export { webRules as default };
