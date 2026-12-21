# The cookout server: the published @ai-hero/cookout running `cookout board start` on SQLite, with the
# database on the /data volume. Build: docker build -t cookout .   Recipes: docs/verification.md ("Run it in Docker").
# COOKOUT_VERSION is the version it installs from npm, kept at package.json's by `pnpm run version`; build
# another with --build-arg COOKOUT_VERSION=<version>. COOKOUT_PACKAGE replaces the whole npm spec: CI passes
# a packed tarball of the commit in the build context, as /context/<file>.tgz, so the image it tests is the commit's.

FROM node:22-slim
ARG COOKOUT_VERSION=0.25.0
ARG COOKOUT_PACKAGE=@ai-hero/cookout@${COOKOUT_VERSION}
ENV NODE_ENV=production \
    PORT=8080 \
    COOKOUT_HOST=0.0.0.0 \
    COOKOUT_DB=/data/cookout.db
# `cookout` on the PATH runs the console commands, such as `cookout board login-link <name>`.
# A fresh named volume copies /data's owner, so the non-root user can write the database.
RUN --mount=type=bind,target=/context \
    npm install --global --omit=dev --no-fund --no-audit "$COOKOUT_PACKAGE" \
    && npm cache clean --force \
    && mkdir -p /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /home/node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/v1/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["cookout", "board", "start"]
