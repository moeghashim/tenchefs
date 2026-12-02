import { PlanApp } from "./ui/plan-app.tsx";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { createLayout } from "../../app/modules/layout/index.ts";
import { createPlanStore } from "./plan-store.ts";
import { createRoot } from "react-dom/client";

const root = globalThis.document.querySelector("#root");

if (root !== null) {
  const client = createCookoutClient({ env: {}, url: globalThis.location.origin });
  const layout = createLayout({ root: globalThis.document.documentElement, storage: globalThis.localStorage });
  createRoot(root).render(<PlanApp layout={layout} store={createPlanStore(client)} />);
}
