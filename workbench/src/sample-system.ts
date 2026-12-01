import type { BuildState, Fact } from "./sample.ts";

export interface Block {
  readonly name: string;
  readonly text: string;
  readonly built: number;
  readonly total: number;
  readonly state: BuildState;
}

export type MachineStateKind = "breaks" | "end" | "rest" | "runs" | "waits";

export interface MachineState {
  readonly name: string;
  readonly kind: MachineStateKind;
}

export interface Transition {
  readonly from: string;
  readonly event: string;
  readonly to: string;
}

export interface TemplateBox {
  readonly name: string;
  readonly text: string;
  readonly note: string;
  readonly state: BuildState;
}

export interface CompanyTemplate {
  readonly name: string;
  readonly owner: string;
  readonly master: string;
  readonly panel: readonly string[];
  readonly helpers: readonly TemplateBox[];
  readonly firstStep: string;
  readonly sets: readonly Fact[];
}

export interface Company {
  readonly name: string;
  readonly template: string;
  readonly requests: number;
  readonly orders: number;
  readonly waits: number;
  readonly failed: number;
  readonly lastActive: string;
}

export interface Share {
  readonly label: string;
  readonly percent: number;
  readonly warn: boolean;
}

export interface Total {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

export interface DayCount {
  readonly day: string;
  readonly count: number;
}

export const blocks: readonly Block[] = [
  {
    built: 2,
    name: "Control panel",
    state: "in-work",
    text: "The record of the business that each decision reads.",
    total: 3,
  },
  {
    built: 3,
    name: "Petra · request path",
    state: "in-work",
    text: "What Petra does when the owner asks for something.",
    total: 6,
  },
  {
    built: 0,
    name: "Petra · trigger path",
    state: "not-built",
    text: "What Petra does when a result arrives.",
    total: 4,
  },
  {
    built: 0,
    name: "Machu · research loop",
    state: "not-built",
    text: "How the research bot does one task.",
    total: 5,
  },
];

export const machineStates: readonly MachineState[] = [
  { kind: "rest", name: "Idle" },
  { kind: "runs", name: "Reading" },
  { kind: "runs", name: "Deciding" },
  { kind: "breaks", name: "Bot working" },
  { kind: "waits", name: "Waiting for owner" },
  { kind: "end", name: "Done" },
  { kind: "end", name: "Declined" },
  { kind: "end", name: "Failed" },
];

export const transitions: readonly Transition[] = [
  { event: "owner.request", from: "Idle", to: "Reading" },
  { event: "request.typed", from: "Reading", to: "Deciding" },
  { event: "goal 1 and inside limits", from: "Deciding", to: "Bot working" },
  { event: "needs a yes, or no goal, or low confidence", from: "Deciding", to: "Waiting for owner" },
  { event: "never allowed", from: "Deciding", to: "Declined" },
  { event: "owner.yes", from: "Waiting for owner", to: "Bot working" },
  { event: "owner.no", from: "Waiting for owner", to: "Done" },
  { event: "bot.result", from: "Bot working", to: "Done" },
  { event: "bot.failed", from: "Bot working", to: "Failed" },
  { event: "crash limit reached", from: "Reading", to: "Failed" },
];

export const templates: readonly CompanyTemplate[] = [
  {
    firstStep: 'The owner asks Petra: "Find out why the place across the road is always full."',
    helpers: [
      {
        name: "Machu · research",
        note: "In the first version",
        state: "in-work",
        text: "Competitor menus, prices and Google Maps reviews",
      },
      {
        name: "Website builder",
        note: "Planned, not designed",
        state: "not-built",
        text: "Builds and updates the website of the company",
      },
      {
        name: "Customer support",
        note: "Planned, not designed",
        state: "not-built",
        text: "Answers customer questions",
      },
    ],
    master: "Decides, gives work, talks to the owner",
    name: "Restaurant",
    owner: "Owns one restaurant. Talks only to Petra.",
    panel: ["Goal 1: More weekday bookings", "Limit: Any spend needs a yes"],
    sets: [
      { label: "Starting goals on the panel", value: "More weekday bookings · Higher average order · Better reviews" },
      { label: "Starting limits", value: "Any spend needs a yes · Fake reviews are never allowed" },
      { label: "Bots that are switched on", value: "Petra, Machu" },
      { label: "What Machu researches first", value: "Competitor menus, prices and Google Maps reviews" },
    ],
  },
  {
    firstStep: 'The owner asks Petra: "Why do customers buy less fruit on Mondays?"',
    helpers: [
      {
        name: "Machu · research",
        note: "In the first version",
        state: "in-work",
        text: "Competitor prices, offers and opening hours",
      },
      {
        name: "Stock planner",
        note: "Planned, not designed",
        state: "not-built",
        text: "Suggests what to order each week",
      },
      {
        name: "Customer support",
        note: "Planned, not designed",
        state: "not-built",
        text: "Answers customer questions",
      },
    ],
    master: "Decides, gives work, talks to the owner",
    name: "Grocer",
    owner: "Owns one grocery shop. Talks only to Petra.",
    panel: ["Goal 1: Less waste of fresh food", "Limit: Any spend needs a yes"],
    sets: [
      { label: "Starting goals on the panel", value: "Less waste · More repeat customers · Better reviews" },
      { label: "Starting limits", value: "Any spend needs a yes · Price changes need a yes" },
      { label: "Bots that are switched on", value: "Petra, Machu" },
      { label: "What Machu researches first", value: "Competitor prices, offers and opening hours" },
    ],
  },
];

export const companies: readonly Company[] = [
  {
    failed: 0,
    lastActive: "2 hours ago",
    name: "[COMPANY 1]",
    orders: 9,
    requests: 42,
    template: "Restaurant",
    waits: 1,
  },
  {
    failed: 0,
    lastActive: "5 hours ago",
    name: "[COMPANY 2]",
    orders: 6,
    requests: 31,
    template: "Restaurant",
    waits: 4,
  },
  { failed: 2, lastActive: "Yesterday", name: "[COMPANY 3]", orders: 5, requests: 18, template: "Grocer", waits: 0 },
  {
    failed: 0,
    lastActive: "6 days ago",
    name: "[COMPANY 4]",
    orders: 1,
    requests: 6,
    template: "Restaurant",
    waits: 0,
  },
  { failed: 0, lastActive: "1 hour ago", name: "[COMPANY 5]", orders: 7, requests: 27, template: "Grocer", waits: 2 },
];

export const requestDays: readonly DayCount[] = [
  { count: 14, day: "Mon" },
  { count: 19, day: "Tue" },
  { count: 22, day: "Wed" },
  { count: 17, day: "Thu" },
  { count: 24, day: "Fri" },
  { count: 16, day: "Sat" },
  { count: 12, day: "Sun" },
];

export const requestShares: readonly Share[] = [
  { label: "Did it now", percent: 52, warn: false },
  { label: "Queued it", percent: 21, warn: false },
  { label: "Asked the owner", percent: 22, warn: true },
  { label: "Declined", percent: 5, warn: false },
];

export const totals: readonly Total[] = [
  { label: "Companies", note: "4 active in this period", value: "5" },
  { label: "Requests to Petra", note: "From owners", value: "124" },
  { label: "Work orders to bots", note: "All to Machu", value: "28" },
  { label: "Wait for an owner", note: "Open now", value: "7" },
  { label: "Failed runs", note: "Bot runs that did not finish", value: "2" },
  { label: "Cost", note: "Models, Jev and tools", value: "[COST]" },
];

export const infrastructure: readonly Fact[] = [
  { label: "Board", value: "tenchefs-board on Render, one Docker service" },
  { label: "Storage", value: "One disk on the board service" },
  { label: "Bots", value: "Run as agents on the board, one channel each" },
  { label: "Model checks", value: "TLA+ models, checked with TLC on each verify run" },
  { label: "Deploys", value: "Each green main commit" },
];

export interface WalkStep {
  readonly route: string;
  readonly text: string;
  readonly parts: readonly string[];
}

export const walkAfterFirst: readonly WalkStep[] = [
  {
    parts: ["master", "panel"],
    route: "Petra to the panel",
    text: "Petra reads the control panel: goal 1 and the limits.",
  },
  {
    parts: ["master"],
    route: "Petra to Jev",
    text: "Petra asks Jev which goal the request serves and if it is inside the limits. Goal 1, inside the limits.",
  },
  {
    parts: ["master", "helper-0"],
    route: "Petra to Machu",
    text: "Petra gives Machu a work order that it can do without more questions.",
  },
  {
    parts: ["helper-0", "master"],
    route: "Machu to Petra",
    text: "Machu does the research and sends the result to Petra.",
  },
  {
    parts: ["master", "panel"],
    route: "Petra to the panel",
    text: "Petra judges the result against the panel and proposes one change.",
  },
  {
    parts: ["master", "owner"],
    route: "Petra to owner",
    text: "Petra reports to the owner: the number, the probable cause and one proposed action.",
  },
];
