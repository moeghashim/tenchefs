import { fail, unwrap } from "./lib/tools.ts";
import { field, parseJson, text } from "./lib/json.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { withDockerfileVersion } from "./lib/dockerfile-version.ts";

const SCRIPT = "dockerfile-version";
const manifest = parseJson(readFileSync("package.json", "utf8"));
const version = text(field(manifest, "version")) ?? fail(SCRIPT, "package.json has no version");
const dockerfile = readFileSync("Dockerfile", "utf8");
writeFileSync("Dockerfile", unwrap(SCRIPT, withDockerfileVersion({ dockerfile, version })));
console.log(`${SCRIPT}: the Dockerfile installs @ai-hero/cookout@${version}`);
