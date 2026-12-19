import { Array as Arr, Record as Rec, String as Str, pipe } from "effect";

interface ServiceSettings {
  readonly args: readonly string[];
  readonly cookout: readonly string[];
  readonly description: string;
  readonly environment: Readonly<Record<string, string>>;
  readonly label: string;
  readonly log: string;
}

const BACKSLASH = "\\";
const QUOTE = '"';

function systemdValue(value: string): string {
  const escaped = pipe(
    value,
    Str.replaceAll(BACKSLASH, String.raw`\\`),
    Str.replaceAll(QUOTE, String.raw`\"`),
    Str.replaceAll("%", "%%"),
  );
  return `"${escaped}"`;
}

function systemdWord(word: string): string {
  return Str.replaceAll("$", "$$$$")(systemdValue(word));
}

const PLAIN_WORD = /^[\w.\-]+$/v;

function systemdArg(word: string): string {
  if (PLAIN_WORD.test(word)) {
    return word;
  }
  return systemdWord(word);
}

function environmentLines(settings: ServiceSettings): readonly string[] {
  return Arr.map(
    Rec.toEntries(settings.environment),
    ([name, value]: readonly [string, string]) => `Environment=${systemdValue(`${name}=${value}`)}`,
  );
}

function unitText(settings: ServiceSettings): string {
  const { args, cookout, description, log } = settings;
  const words = [...Arr.map(cookout, systemdWord), ...Arr.map(args, systemdArg)];
  return Arr.join(
    [
      "[Unit]",
      `Description=${description}`,
      "",
      "[Service]",
      `ExecStart=${Arr.join(words, " ")}`,
      ...environmentLines(settings),
      "Restart=always",
      "RestartSec=10",
      `StandardOutput=append:${log}`,
      `StandardError=append:${log}`,
      "",
      "[Install]",
      "WantedBy=default.target",
      "",
    ],
    "\n",
  );
}

function xml(text: string): string {
  return pipe(text, Str.replaceAll("&", "&amp;"), Str.replaceAll("<", "&lt;"), Str.replaceAll(">", "&gt;"));
}

function plistEnvironment(settings: ServiceSettings): readonly string[] {
  return Arr.flatMap(Rec.toEntries(settings.environment), ([name, value]: readonly [string, string]) => [
    `    <key>${xml(name)}</key>`,
    `    <string>${xml(value)}</string>`,
  ]);
}

function plistText(settings: ServiceSettings): string {
  const { args, cookout, label, log } = settings;
  const words = Arr.map([...cookout, ...args], (word) => `    <string>${xml(word)}</string>`);
  return Arr.join(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<plist version="1.0">',
      "<dict>",
      "  <key>Label</key>",
      `  <string>${xml(label)}</string>`,
      "  <key>ProgramArguments</key>",
      "  <array>",
      ...words,
      "  </array>",
      "  <key>EnvironmentVariables</key>",
      "  <dict>",
      ...plistEnvironment(settings),
      "  </dict>",
      "  <key>RunAtLoad</key>",
      "  <true/>",
      "  <key>KeepAlive</key>",
      "  <true/>",
      "  <key>StandardOutPath</key>",
      `  <string>${xml(log)}</string>`,
      "  <key>StandardErrorPath</key>",
      `  <string>${xml(log)}</string>`,
      "</dict>",
      "</plist>",
      "",
    ],
    "\n",
  );
}

export { type ServiceSettings, plistText, unitText };
