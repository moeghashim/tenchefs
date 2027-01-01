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

export { PERSON_SCREENS };
