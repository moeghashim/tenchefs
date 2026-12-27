# Run cookout in Docker

At the end of this guide you have a board running in a Docker container at `http://localhost:8080`, with its SQLite file on the named volume `cookout-data`, and you logged in to it as its first admin.

## What it assumes

- [Identities](../learn.md#identities): what a [Human](../learn/1-start-a-board.md#human) and an [Admin](../learn/1-start-a-board.md#admin) are, and the [setup link](../learn/1-start-a-board.md#setup-link) that makes the first admin.

You need Docker, git and openssl, and a clone of the repo:

```sh
git clone https://github.com/mattpocock/cookout.git
cd cookout
```

## Make a secrets key

[`COOKOUT_SECRETS_KEY`](../reference/settings.md#cookout_secrets_key) is required: 32 random bytes as hex or base64. Write one to an env file, so it never sits on a command line:

```sh
echo "COOKOUT_SECRETS_KEY=$(openssl rand -hex 32)" > ~/cookout-docker-key.env
```

Keep the file with the volume. Without a key, or with one that isn't 32 bytes, the container exits 1 with [`secrets_key_invalid`](../reference/refusals.md#secrets_key_invalid). On a volume whose secrets another key sealed, it exits 1 with [`secrets_key_mismatch`](../reference/refusals.md#secrets_key_mismatch). Neither message shows the value.

## Build and run the image

The [Dockerfile](../../Dockerfile) installs the published `@ai-hero/cookout` from npm, at the one version its `ARG COOKOUT_VERSION` line names, and runs [`cookout board start`](../reference/cli.md#cookout-board-start) as the non-root `node` user, on port 8080, with the database at `/data/cookout.db` on a volume. It builds nothing from the clone: the image runs the same package as `npm i -g @ai-hero/cookout`. Build it and start it on the named volume `cookout-data`:

```sh
docker build -t cookout .
docker run --rm -d --name cookout -p 8080:8080 -v cookout-data:/data --env-file ~/cookout-docker-key.env cookout
```

If port 8080 is taken on your machine, map another one (`-p 18080:8080`) and use it in the steps below. Set any other [setting](../reference/settings.md) with `-e`, or in the env file.

## Check it is healthy

```sh
curl -fsS localhost:8080/v1/health
docker inspect cookout --format '{{.State.Health.Status}}'
docker inspect cookout --format '{{.Config.User}}'
```

- The health check prints `{ "status": "ok", "time" }`.
- Docker's own `HEALTHCHECK` polls the same `/v1/health` every 10 s, so the status reads `starting` for the first few seconds, then `healthy`.
- The user is `node`.

## Become the Admin

Print a setup link from the container's own store:

```sh
docker exec cookout cookout board setup-link
```

It prints `{"expiresAt", "setupLink"}` ([`cookout board setup-link`](../reference/cli.md#cookout-board-setup-link)), a link at `http://localhost:8080`, good for 24 hours. Open it in a browser, name yourself, and you are the admin, logged in. If you mapped another port, change the link's port to match.

The first boot also prints a setup link in `docker logs cookout`, at the address the container listens on, `http://0.0.0.0:8080`. Open it at `localhost` instead.

## The complete result

A board at `http://localhost:8080`, with you as its admin. It lives on the volume, so it outlives the container: stop it and start it again on the same volume with the same key, and nothing is lost.

```sh
docker stop cookout
docker run --rm -d --name cookout -p 8080:8080 -v cookout-data:/data --env-file ~/cookout-docker-key.env cookout
```

`docker stop` may return before `--rm` has removed the container; if the second `docker run` says the name is in use, run it again. Follow the logs with `docker logs -f cookout`. To start over on an empty board, stop it and delete the volume:

```sh
docker stop cookout
docker volume rm cookout-data
```

If you are ever logged out everywhere, [Get back in as an admin](get-back-in-as-an-admin.md#on-fly-render-and-docker).

## Check that no attachments are missing

The database and the attachments both live under `/data`. If a container starts with the database but without its attachments, such as on Postgres with no volume, the board still starts, and logs one warning with how many are missing. Look for it after you change how the container runs:

```sh
docker logs cookout 2>&1 | grep "asset store"
```

No output means nothing is missing. If something is, bring back the volume or the bucket that holds the attachments, and start the container on it. As an admin, with the CLI [logged in](../reference/cli.md#cookout-login) to the board, list what is missing, and what is stored that nothing names:

```sh
cookout asset-store check
```

[`cookout asset-store usage`](../reference/cli.md#cookout-asset-store-usage) shows how much space the attachments and avatars take, by channel, and the largest attachments. Neither command changes anything.

## Update to a newer version

The repo's Dockerfile names the newest release once that release is out. Pull it, build the image again, and start a new container on the same volume with the same key:

```sh
git pull
docker build -t cookout .
docker stop cookout
docker run --rm -d --name cookout -p 8080:8080 -v cookout-data:/data --env-file ~/cookout-docker-key.env cookout
```

To install another version than the one the Dockerfile names, build with `--build-arg COOKOUT_VERSION=<version>`, a version `npm view @ai-hero/cookout versions` lists. The new version migrates the database on its first start, so an older one may then refuse it: keep a copy of the volume before you update if you may want to go back.
