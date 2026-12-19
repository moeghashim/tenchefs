const CONSOLES = new Set(["Console", "console"]);
const STREAMS = new Set(["stdout", "stderr"]);

function propertyOf(node) {
  if (node.computed === true) {
    return node.property.value;
  }
  return node.property.name;
}

function isProcess(node) {
  if (node.type === "Identifier") {
    return node.name === "process";
  }
  return node.type === "MemberExpression" && propertyOf(node) === "process" && node.object.type === "Identifier";
}

function isConsole(node) {
  return node.object.type === "Identifier" && CONSOLES.has(node.object.name);
}

function isStream(node) {
  return STREAMS.has(propertyOf(node)) && isProcess(node.object);
}

const cliOutputOwner = {
  create(context) {
    return {
      MemberExpression(node) {
        if (isConsole(node) || isStream(node)) {
          context.report({ messageId: "output", node });
        }
      },
    };
  },
  meta: {
    messages: {
      output:
        "Only app/modules/cli/lib/server/output.ts and output-lines.ts write to stdout or stderr. Print a result with printAnswer, answer or answered and its text form, an error with printErrorLine, and other text with printText or printStderrText.",
    },
    schema: [],
    type: "problem",
  },
};

export { cliOutputOwner };
