const SECTION_SCREENS = [
  { hash: "#/people", name: "sections-collapsed", sections: "collapsed", text: "for you" },
  { hash: "#/channels/general", name: "sections", sections: "expanded", text: "Projects" },
  {
    click: "More actions",
    clickIn: 'nav h2:has(button[data-section="1"])',
    focus: 'nav button[data-section="1"]',
    hash: "#/channels/general",
    name: "section-menu",
    sections: "expanded",
    text: "Move down",
  },
  {
    focus: 'nav a[href="#/channels/deploys"]',
    hash: "#/channels/general",
    name: "section-move",
    press: "m",
    sections: "expanded",
    text: "No Section",
  },
  {
    drag: 'nav a[href="#/channels/general"]',
    dragOver: 'nav button[data-section="1"]',
    hash: "#/channels/general",
    name: "section-drag",
    sections: "expanded",
    text: "Projects",
  },
] as const;

export { SECTION_SCREENS };
