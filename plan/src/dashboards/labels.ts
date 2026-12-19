import { TEXT } from "../ui/text.ts";

const CHANNEL = "dashboards";
const words = {
  chart: "Chart",
  dashboards: TEXT.dashboards,
  empty: `Create #${CHANNEL} if needed, then post a message with dashboard data.`,
  example: `cookout message post ${CHANNEL} "Queue report" --data '{"dashboard":{"version":1,"title":"Queue","blocks":[{"type":"stat","label":"Open","value":3}]}}'`,
  loading: "Loading…",
  missing: "No valid dashboard in this thread.",
  none: "No points yet",
  older: "Load older threads",
  open: "Open thread",
  rejected: "Update rejected",
  tasks: "Tasks",
};
export { CHANNEL, words };
