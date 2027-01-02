const PERSON_SCREENS = [
  {
    admin: true,
    click: "Add person",
    fill: [
      ["Name", "linus"],
      ["Display name", "Linus Torvalds"],
    ],
    hash: "#/people",
    name: "add-person",
    text: "You get a one-time login link",
  },
  { hash: "#/login-link/a-secret", linkFor: "ada", name: "login-link-question", text: "Log out and log in as @ada?" },
] as const;

const DIRECTORY_SCREENS = [
  { hash: "#/people", name: "people", text: "ada" },
  { hash: "#/agents", name: "agents", text: "release-bot" },
  { hash: "#/roles", name: "roles", text: "Automatic" },
  { hash: "#/roles/my-agents", name: "role", text: "triage-agent" },
  { admin: true, hash: "#/roles/reviewers", name: "admin-role", text: "Rename" },
] as const;

export { DIRECTORY_SCREENS, PERSON_SCREENS };
