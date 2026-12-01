export type BuildState = "built" | "in-work" | "not-built";

export type Decider = "Code" | "Jev" | "Model" | "Person";

export interface Step {
  readonly number: number;
  readonly name: string;
  readonly state: BuildState;
  readonly decider: Decider;
}

export interface StepDetail {
  readonly does: string;
  readonly decides: string;
  readonly logic: readonly string[];
  readonly buildState: string;
  readonly lastRun: string;
}

export interface Fact {
  readonly label: string;
  readonly value: string;
}

export interface Rule {
  readonly holds: boolean;
  readonly text: string;
  readonly path?: string;
}

export interface Part {
  readonly name: string;
  readonly state: BuildState;
  readonly text: string;
  readonly uses?: string;
}

export interface Helper {
  readonly name: string;
  readonly channel: string;
  readonly built: number;
  readonly total: number;
  readonly state: BuildState;
}

export const helpers: readonly Helper[] = [
  { built: 3, channel: "petra", name: "Petra", state: "in-work", total: 6 },
  { built: 0, channel: "machu", name: "Machu", state: "not-built", total: 5 },
];

export const requestPath: readonly Step[] = [
  { decider: "Model", name: "Read the request", number: 1, state: "built" },
  { decider: "Code", name: "Read the control panel", number: 2, state: "built" },
  { decider: "Jev", name: "Which goal does it serve?", number: 3, state: "built" },
  { decider: "Jev", name: "Inside the limits?", number: 4, state: "in-work" },
  { decider: "Code", name: "Give the work to Machu", number: 5, state: "not-built" },
  { decider: "Person", name: "Ask the owner", number: 6, state: "not-built" },
];

export const stepDetails: Readonly<Record<number, StepDetail>> = {
  4: {
    buildState: "In work by Builder. Branch petra/limits-check. verify failed.",
    decides: "Jev. A closed list of answers with a confidence value.",
    does: "Compares the request with the limits on the panel.",
    lastRun: 'Failed, 1 of 9 tests. "discount" returned yes.',
    logic: ["question: inside the limits?", "answers: yes | needs a yes | never allowed", "threshold: not set"],
  },
};

export const rules: readonly Rule[] = [
  {
    holds: false,
    path: 'Shortest path: Idle > Reading > Deciding > Bot working, when "discount" returns yes',
    text: "Petra never starts a spend without a yes from the owner.",
  },
  { holds: true, text: "Each request ends in Done, Declined or Failed." },
  { holds: true, text: "Each decision records a panel version." },
];

export const petraFacts: readonly Fact[] = [
  { label: "Language model", value: "[MODEL NAME]" },
  { label: "Started by", value: "An owner message, a bot result, a status change" },
  { label: "Stopped by", value: "She does not stop. She sleeps between events." },
];

export const petraInputs: readonly string[] = [
  "A message from the owner",
  "A result from a bot",
  "A change of a performance status",
];

export const petraOutputs: readonly string[] = [
  "A work order for a bot",
  "A message to the owner",
  "A proposed change to the control panel",
];

export const petraSkills: readonly Part[] = [
  {
    name: "Judge a request",
    state: "in-work",
    text: "Compares a request with the goals and the limits on the panel.",
    uses: "Read the panel, Ask Jev",
  },
  {
    name: "Brief a bot",
    state: "not-built",
    text: "Writes a work order that a bot can do without more questions.",
    uses: "Give work to a bot",
  },
  {
    name: "Judge a result",
    state: "not-built",
    text: "Decides if a result changes the panel or touches a goal.",
    uses: "Read the panel, Ask Jev, Propose a panel change",
  },
  {
    name: "Report to the owner",
    state: "not-built",
    text: "Writes the number, the probable cause and one proposed action.",
    uses: "Ask the owner",
  },
];

export const petraTools: readonly Part[] = [
  { name: "Read the panel", state: "built", text: "Loads the panel and its version." },
  { name: "Ask Jev", state: "built", text: "Sends a question with a closed list of answers." },
  { name: "Give work to a bot", state: "not-built", text: "Starts a bot with a work order." },
  { name: "Ask the owner", state: "not-built", text: "Waits for a yes or a no." },
  { name: "Propose a panel change", state: "not-built", text: "Sends a change for approval." },
];

export const petraWhere: readonly Fact[] = [
  { label: "Code", value: "bots/petra/" },
  { label: "Model file", value: "bots/petra/petra.tla" },
  { label: "Channel", value: "# petra" },
  { label: "Last verify run", value: "Failed, 1 test" },
];

export const petraSigned: readonly Fact[] = [
  { label: "Built by", value: "[BUILDER] · signed" },
  { label: "Reviewed by", value: "[REVIEWER] · signed" },
  { label: "Merge order", value: "Given by [REVIEWER]" },
];
