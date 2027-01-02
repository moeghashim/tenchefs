import type { DevCookout } from "./dev-cookout.ts";
import { startDevCookout } from "./dev-cookout.ts";

const A_YEAR_IN_SECONDS = "31536000";

const SCREEN_COOKOUT_ENV = {
  COOKOUT_PRESENCE_GRACE_SECONDS: "1",
  COOKOUT_WEBHOOK_RETRY_DELAY_SECONDS: A_YEAR_IN_SECONDS,
};

export async function startScreenCookout(): Promise<DevCookout> {
  const server = await startDevCookout({ env: SCREEN_COOKOUT_ENV });
  return server;
}
