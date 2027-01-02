const TEXT_ATTRIBUTES = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-roledescription",
  "aria-valuetext",
  "placeholder",
  "title",
]);
const TEXT_PROPS = new Set([
  "backLabel",
  "body",
  "busyButton",
  "button",
  "closeLabel",
  "confirm",
  "description",
  "detail",
  "heading",
  "help",
  "hint",
  "label",
  "note",
]);
const PLATFORM_NAMES = new Set(["End", "Enter", "Files", "Home", "Tab"]);
const WORD = /\p{L}{2,}/u;
const IN_BRACKETS = /^\(\p{L}{2,}\)$/u;
const SENTENCE = /^[^\p{L}<>[\]{}]*\p{Lu}\p{Ll}+(?:['’]\p{L}+)?(?:[\s,.:;!?…(]|$)|^[^\p{L}<>[\]{}]*\p{Lu} \p{Ll}/u;
const WRAPPERS = new Set(["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression", "ParenthesizedExpression"]);

function unwrapped(node) {
  if (WRAPPERS.has(node.type)) {
    return unwrapped(node.expression);
  }
  return node;
}

function keyOf(property) {
  return property.key.name ?? property.key.value;
}

function propertyOf(node) {
  if (node.computed === true) {
    return null;
  }
  return node.property.name;
}

function constantsIn(program) {
  const declarators = program.body
    .map((statement) => statement.declaration ?? statement)
    .filter((statement) => statement.type === "VariableDeclaration")
    .flatMap((statement) => statement.declarations)
    .filter((declarator) => declarator.id.type === "Identifier" && Boolean(declarator.init));
  return new Map(declarators.map((declarator) => [declarator.id.name, unwrapped(declarator.init)]));
}

function lookedUp(node, constants) {
  if (node.type === "Identifier") {
    return [constants.get(node.name)].filter(Boolean);
  }
  if (node.type !== "MemberExpression") {
    return [];
  }
  const name = propertyOf(node);
  return lookedUp(unwrapped(node.object), constants)
    .filter((object) => object.type === "ObjectExpression")
    .flatMap((object) => object.properties)
    .filter((property) => property.type === "Property" && (name === null || keyOf(property) === name))
    .map((property) => unwrapped(property.value));
}

const FOLLOWED = {
  BinaryExpression: (node) => {
    if (node.operator === "+") {
      return [node.left, node.right];
    }
    return [];
  },
  ConditionalExpression: (node) => [node.consequent, node.alternate],
  Identifier: lookedUp,
  LogicalExpression: (node) => [node.left, node.right],
  MemberExpression: lookedUp,
  TemplateLiteral: (node) => node.expressions,
};

function valuesOf(node, constants) {
  const value = unwrapped(node);
  const follow = FOLLOWED[value.type] ?? (() => []);
  return [value, ...follow(value, constants).flatMap((next) => valuesOf(next, constants))];
}

function wordsOf(node) {
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node.type === "TemplateLiteral") {
    return node.quasis.map((quasi) => quasi.value.cooked).join("{}");
  }
  return "";
}

function isSentence(text) {
  return (SENTENCE.test(text.trim()) || IN_BRACKETS.test(text)) && !PLATFORM_NAMES.has(text);
}

function isForCode(node) {
  const { parent } = node;
  if (parent.type === "NewExpression") {
    return parent.callee.name === "Error";
  }
  return parent.type === "Property" && keyOf(parent) === "scope";
}

function isTextAttribute(node) {
  const { name } = node.name;
  return TEXT_ATTRIBUTES.has(name) || TEXT_PROPS.has(name);
}

function isKeyCap(element) {
  return element.type === "JSXElement" && element.openingElement.name.name === "kbd";
}

const noBareText = {
  create(context) {
    const reported = new Set();
    let constants = new Map();

    function report(node) {
      if (!reported.has(node)) {
        reported.add(node);
        context.report({ messageId: "bare", node });
      }
    }

    function reportShown(shown) {
      for (const value of valuesOf(shown, constants)) {
        if (WORD.test(wordsOf(value))) {
          report(value);
        }
      }
    }

    function reportSentence(node) {
      if (isSentence(wordsOf(node)) && !isForCode(node)) {
        report(node);
      }
    }

    return {
      JSXAttribute(node) {
        if (isTextAttribute(node) && node.value !== null) {
          reportShown(node.value.expression ?? node.value);
        }
      },
      JSXExpressionContainer(node) {
        if (node.parent.type !== "JSXAttribute" && !isKeyCap(node.parent)) {
          reportShown(node.expression);
        }
      },
      JSXText(node) {
        if (WORD.test(node.value)) {
          report(node);
        }
      },
      Literal: reportSentence,
      Program(node) {
        constants = constantsIn(node);
      },
      TemplateLiteral: reportSentence,
    };
  },
  meta: {
    messages: {
      bare: "Only app/modules/text holds text a person sees. Add this string there, and show it with textOf and its key.",
    },
    schema: [],
    type: "problem",
  },
};

export { noBareText };
