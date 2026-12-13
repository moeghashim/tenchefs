import { cliOutputOwner } from "../rules/cli-output-owner.js";
import { ruleTester } from "./rule-tester.js";

const errors = [{ messageId: "output" }];

ruleTester.run("cli-output-owner", cliOutputOwner, {
  invalid: [
    { code: 'Console.log("hello");', errors },
    { code: "Console.error(line);", errors },
    { code: "Effect.flatMap(toLine(value), Console.log);", errors },
    { code: 'console.log("hello");', errors },
    { code: 'process.stdout.write("hello");', errors },
    { code: 'process.stderr.write("hello");', errors },
    { code: "const terminal = process.stdout.isTTY;", errors },
    { code: 'globalThis.process.stderr.write("hello");', errors },
    { code: 'process["stdout"].write("hello");', errors },
  ],
  valid: [
    { code: 'printText("hello");' },
    { code: "printAnswer(value, text);" },
    { code: "const args = process.argv;" },
    { code: "stream.stdout.pipe(file);" },
    { code: "logger.log(line);" },
  ],
});
