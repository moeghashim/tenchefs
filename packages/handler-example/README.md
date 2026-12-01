# Example handler

A tiny handler for a cookout Webhook command. It imports only `@ai-hero/cookout/sdk`. How it works, and how to write your own, is in [Write a Webhook command handler](../../docs/guides/write-a-webhook-command-handler.md).

## Run it

Register a Webhook command whose URL is the handler's `/webhook`, with its secret from `cookout command add` ([the Guide](../../docs/guides/write-a-webhook-command-handler.md#register-the-webhook-command)), then start the handler from this folder:

```sh
COOKOUT_COMMAND_SECRET=<the command's secret> COOKOUT_URL=<the cookout's URL> PORT=8787 node app/main.ts
```

It listens on `HOST` (default `0.0.0.0`) and `PORT` (default 8787), and prints `handler listening on <url>`. It has no default secret: without `COOKOUT_COMMAND_SECRET` it doesn't start. `GET /health` answers `200`, for a health check. Each signed call it takes prints `call <callId> of <command> on thread <id>: <status>`.

## Deploy it

It runs on Fly as `cookout-handler-example` with [its Dockerfile](Dockerfile) and [fly.toml](fly.toml). Build it from the repo root, since the image takes the SDK from the workspace source. On Fly, pipe the secret in so it never sits on a command line, as [the Guide](../../docs/guides/write-a-webhook-command-handler.md#register-the-webhook-command) does. "Deploy the example handler to Fly" in [docs/verification.md](../../docs/verification.md#deploy-the-example-handler-to-fly) provisions, deploys and checks it.
