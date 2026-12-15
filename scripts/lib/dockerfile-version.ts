import type { Outcome } from "./tools.ts";

interface Moving {
  readonly dockerfile: string;
  readonly version: string;
}

const VERSION_LINE = /^ARG COOKOUT_VERSION=\S+$/mu;

export function withDockerfileVersion({ dockerfile, version }: Moving): Outcome<string> {
  if (!VERSION_LINE.test(dockerfile)) {
    return { ok: false, reason: "the Dockerfile has no `ARG COOKOUT_VERSION=<version>` line" };
  }
  return { ok: true, value: dockerfile.replace(VERSION_LINE, `ARG COOKOUT_VERSION=${version}`) };
}
