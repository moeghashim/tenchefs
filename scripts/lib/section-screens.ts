const SECTION_SCREENS = [
  { hash: "#/channels/general", name: "sections", sections: true, text: "Projects" },
  {
    click: "More actions",
    clickIn: 'nav h2:has(button[data-section="1"])',
    focus: 'nav button[data-section="1"]',
    hash: "#/channels/general",
    name: "section-menu",
    sections: true,
    text: "Move down",
  },
  {
    focus: 'nav a[href="#/channels/deploys"]',
    hash: "#/channels/general",
    name: "section-move",
    press: "m",
    sections: true,
    text: "No Section",
  },
] as const;

export { SECTION_SCREENS };
