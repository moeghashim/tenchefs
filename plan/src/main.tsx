import { PlanPage } from "./plan-page.tsx";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { createPlanStore } from "./plan-store.ts";
import { createRoot } from "react-dom/client";

const root = globalThis.document.querySelector("#root");

if (root !== null) {
  const client = createCookoutClient({ env: {}, url: globalThis.location.origin });
  createRoot(root).render(<PlanPage store={createPlanStore(client)} />);
}
