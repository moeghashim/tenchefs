type ServiceState = "live" | "code" | "planned";

interface Service {
  readonly name: string;
  readonly state: ServiceState;
  readonly lines: readonly string[];
  readonly goesTo: readonly string[];
}

interface Environment {
  readonly name: string;
  readonly services: readonly Service[];
}

const ENVIRONMENTS: readonly Environment[] = [
  {
    name: "Development",
    services: [
      {
        goesTo: ["GitHub: pushes code", "Render: deploys the board"],
        lines: [
          "T3 Code and Claude Code agents",
          "@tenchefs-keeper and the 12-hour pull from cookout",
          "Node 26, Render CLI, gh",
        ],
        name: "Dev VPS · srv1369850",
        state: "live",
      },
      {
        goesTo: ["Dev VPS: linked in T3 Code"],
        lines: ["T3 Code, linked to the dev VPS", "Its 12-hour pull is paused"],
        name: "Moe's Mac mini",
        state: "live",
      },
      {
        goesTo: [],
        lines: ["Not in the plan yet: an open question"],
        name: "Staging",
        state: "planned",
      },
    ],
  },
  {
    name: "Build and track",
    services: [
      {
        goesTo: ["Render: the board's deploys", "boat.dev: platform deploys (planned)"],
        lines: [
          "Repos: tenchefs, tensquads-platform",
          "Issues are the task list",
          "Actions CI: Check on v1, make verify",
        ],
        name: "GitHub",
        state: "live",
      },
      {
        goesTo: [],
        lines: ["tenchefs-board.onrender.com", "The board and this Plan page", "Deployed by hand after a green Check"],
        name: "Render · tenchefs board",
        state: "live",
      },
      {
        goesTo: ["GitHub: merged into tenchefs every 12 hours"],
        lines: ["mattpocock/cookout, the board's original", "Fetched only, never pushed to"],
        name: "Upstream cookout",
        state: "live",
      },
    ],
  },
  {
    name: "Production",
    services: [
      {
        goesTo: ["Neon", "Claude Sonnet 5.5 and Jev"],
        lines: ["Runs Petra and the bots on Node (decision 36)", "Not tested yet"],
        name: "boat.dev · platform server",
        state: "planned",
      },
      {
        goesTo: ["boat.dev: once it is set up"],
        lines: ["Cordis plugins with PiDurable (#43)", "Petra's request path, demo Machu, the panel"],
        name: "The platform's code",
        state: "code",
      },
      {
        goesTo: [],
        lines: ["Shared Postgres for companies and counts (#17)", "Not tested yet"],
        name: "Neon · Postgres",
        state: "planned",
      },
      {
        goesTo: [],
        lines: ["Petra's language model and decision model", "Not tested yet"],
        name: "Claude Sonnet 5.5 and Jev",
        state: "planned",
      },
      {
        goesTo: [],
        lines: ["Chat and panel, in English and Arabic (#22)", "Where it is hosted isn't decided"],
        name: "Owner web app",
        state: "code",
      },
    ],
  },
];

export type { Environment, Service, ServiceState };
export { ENVIRONMENTS };
