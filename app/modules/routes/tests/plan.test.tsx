import { expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { adminClient } from "./identities.ts";
import { inSidebar } from "./regions.ts";
import { openAt } from "./render.tsx";

it("#/plan opens the plan inside the board, highlighted in the sidebar", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const close = openAt({ client: adminClient(), hash: "#/plan" });

  const heading = await screen.findByRole("heading", { level: 1, name: "Plan" });
  const link = await waitFor(() => inSidebar().getByRole("link", { name: "Plan" }));

  expect([heading.textContent, link.getAttribute("aria-current")]).toStrictEqual(["Plan", "page"]);

  close();
});
