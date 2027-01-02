const TIME_NAME = /(?:At|^due|^time)$/u;
const EVENT_TIME = "at";
const DATE_FORMATS = /^(?:toISOString|toLocale(?:Date|Time)?String)$/u;
const DATE_TIME_FORMATS = /^format\w/u;
const DATE_TIMES = new Set(["DateTime"]);
const PRINTERS = new Set(["String", "oneLine", "printStderrText", "printText", "shown"]);
const ISO_TIME_MAKER = "isoTimeOf";
const NOT_A_NAME = "";

function nameOf(node) {
  if (node.type === "Identifier") {
    return node.name;
  }
  if (node.type === "MemberExpression" && node.computed === false) {
    return node.property.name;
  }
  return NOT_A_NAME;
}

function isUtcTime(node) {
  if (node.type === "CallExpression") {
    return nameOf(node.callee) === ISO_TIME_MAKER;
  }
  if (node.type === "MemberExpression" && nameOf(node) === EVENT_TIME) {
    return true;
  }
  return TIME_NAME.test(nameOf(node));
}

function formatsTime(node) {
  const name = nameOf(node);
  if (node.object.type === "Identifier" && DATE_TIMES.has(node.object.name)) {
    return DATE_TIME_FORMATS.test(name);
  }
  return DATE_FORMATS.test(name);
}

function isCell(node) {
  return node.parent.type === "Property" && nameOf(node.parent.key) === "cell";
}

const cliTimeOwner = {
  create(context) {
    function check(node) {
      if (isUtcTime(node)) {
        context.report({ messageId: "utc", node });
      }
    }
    function checkEach(nodes) {
      for (const node of nodes) {
        check(node);
      }
    }
    return {
      ArrowFunctionExpression(node) {
        if (isCell(node)) {
          check(node.body);
        }
      },
      BinaryExpression(node) {
        if (node.operator === "+") {
          check(node.left);
          check(node.right);
        }
      },
      CallExpression(node) {
        if (PRINTERS.has(nameOf(node.callee))) {
          checkEach(node.arguments);
        }
      },
      MemberExpression(node) {
        if (formatsTime(node)) {
          context.report({ messageId: "format", node });
        }
      },
      TemplateLiteral(node) {
        checkEach(node.expressions);
      },
    };
  },
  meta: {
    messages: {
      format:
        "Only app/modules/cli/lib/server/local-time.ts formats a time the CLI prints. Use its timeText in text; JSON printed through output.ts gets local times by itself.",
      utc: "This puts a UTC time in the CLI's text. Wrap it in timeText from app/modules/cli/lib/server/local-time.ts, which prints it in the machine's timezone.",
    },
    schema: [],
    type: "problem",
  },
};

export { cliTimeOwner };
