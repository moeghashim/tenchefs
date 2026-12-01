import { createCookoutClient } from "../../app/modules/sdk/index.ts";

function cookoutClientCalls(): readonly string[] {
  return Object.keys(createCookoutClient({ token: "placeholder", url: "http://localhost" })).toSorted();
}

export { cookoutClientCalls };
