---
"@ai-hero/cookout": patch
---

The Docker image installs the published `@ai-hero/cookout` at the version its `ARG COOKOUT_VERSION` names, instead of building the clone, and runs `cookout board start`. To update a Docker, Fly or Render board, pull the repo and build or deploy again, or pass `--build-arg COOKOUT_VERSION=<version>` (on Render, set `COOKOUT_VERSION` on the service).
