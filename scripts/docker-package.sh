#!/usr/bin/env bash
# scripts/docker-package.sh <dir>: build this commit and pack it as the tarball npm would publish, into <dir>,
# then print the --build-arg that makes the Dockerfile install it instead of the published version:
# COOKOUT_PACKAGE=/context/<file>.tgz, the Dockerfile's bind mount of the build context. Build the image
# with <dir> as the context, or with the repo as the context when <dir> is the repo root (Fly's remote
# builder, in deploy.yml). pnpm e2e:docker and Deploy use it, so the image they test or ship is the commit's.
set -euo pipefail

dir=${1:?usage: scripts/docker-package.sh <dir>}
mkdir -p "$dir"
rm -f "$dir"/ai-hero-cookout-*.tgz
# The build's warnings only show when it fails.
if ! log=$(pnpm run --silent build 2>&1); then
  echo "$log" >&2
  echo "docker-package: pnpm build failed" >&2
  exit 1
fi
pnpm pack --pack-destination "$dir" > /dev/null
tarballs=("$dir"/ai-hero-cookout-*.tgz)
if [ "${#tarballs[@]}" -ne 1 ] || [ ! -f "${tarballs[0]}" ]; then
  echo "docker-package: pnpm pack wrote no single ai-hero-cookout-*.tgz to $dir" >&2
  exit 1
fi
echo "COOKOUT_PACKAGE=/context/$(basename "${tarballs[0]}")"
