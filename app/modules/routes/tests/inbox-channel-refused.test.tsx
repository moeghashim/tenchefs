import { adminClient, anonymousClient, sessionOf } from "./identities.ts";
import { expect, it } from "vitest";
import { inConversation } from "./regions.ts";
import { openWithClockStopped } from "./clock.ts";

it("a channel conversation for someone whose inbox can't be read says there is nothing there", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const unmount = openWithClockStopped({
    client: anonymousClient(),
    hash: "#/inbox/general",
    session: sessionOf(adminClient()),
  });
  const nothing = await inConversation().findByText("Nothing here");

  expect(nothing.textContent).toBe("Nothing here");

  unmount();
});
