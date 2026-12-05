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
    name: "Production",
    services: [
      {
        goesTo: [],
        lines: ["chatat-board-bbiv.onrender.com", "The Shirtat board, with its data on a 1 GB disk"],
        name: "Render · Shirtat board",
        state: "live",
      },
    ],
  },
];

export type { Environment, Service };
export { ENVIRONMENTS };
