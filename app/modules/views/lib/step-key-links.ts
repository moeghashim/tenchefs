interface StepKeyNode {
  readonly type: string;
  readonly value?: string;
  readonly url?: string;
  readonly children?: readonly StepKeyNode[];
}

interface StepKeyInput {
  readonly text: string;
  readonly inLink: boolean;
}

const STEP_KEY_NAMES = ["petra", "machu"] as const;
const STEP_KEY = new RegExp(String.raw`(?<![\w@#&/-])(?:${STEP_KEY_NAMES.join("|")})#\d+(?![\w-])`, "gu");
const START = 0;

function textNode(value: string): StepKeyNode {
  return { type: "text", value };
}

function stepKeyLinkNode(key: string): StepKeyNode {
  const [name = "", step = ""] = key.split("#");
  return { children: [textNode(key)], type: "link", url: `#/bots/${name}/steps/${step}` };
}

function splitStepKeys(input: StepKeyInput): readonly StepKeyNode[] {
  if (input.inLink) {
    return [textNode(input.text)];
  }
  const pieces: StepKeyNode[] = [];
  let kept = START;
  for (const found of input.text.matchAll(STEP_KEY)) {
    const [key] = found;
    pieces.push(textNode(input.text.slice(kept, found.index)), stepKeyLinkNode(key));
    kept = found.index + key.length;
  }
  pieces.push(textNode(input.text.slice(kept)));
  return pieces;
}

export { splitStepKeys };
