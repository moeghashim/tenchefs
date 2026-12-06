import { expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { GITHUB_PROJECTS_URL } from "../../brand/index.ts";
import { adminClient } from "./identities.ts";
import { inSidebar } from "./regions.ts";
import { openAt } from "./render.tsx";

const EXPECTED_PROJECTS_URL = "https://github.com/users/moeghashim/projects/2";

it("the sidebar links to the GitHub Projects board (BRD-19)", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const close = openAt({ client: adminClient(), hash: "#/" });

  await screen.findByRole("heading", { level: 1, name: "Inbox" });
  const link = await waitFor(() => inSidebar().getByRole("link", { name: "GitHub Projects" }));

  expect([
    GITHUB_PROJECTS_URL,
    link.getAttribute("href"),
    link.getAttribute("target"),
    link.getAttribute("rel"),
  ]).toStrictEqual([EXPECTED_PROJECTS_URL, EXPECTED_PROJECTS_URL, "_blank", "noopener noreferrer"]);

  close();
});
