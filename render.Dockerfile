# tenchefs: the board on Render, built from this repository's commit. Upstream's Dockerfile installs the
# published @ai-hero/cookout from npm (#1262), which has none of tenchefs' own code: the Plan section,
# Dashboards, the "ten chefs" name and the CSP line for api.github.com. This file packs the commit as npm
# would publish it and installs that tarball, so the board runs like upstream's image (`cookout board start`
# from a global install) with our code. Upstream never edits this file, so merges leave it alone.
# Build: docker build -f render.Dockerfile -t tenchefs .

FROM node:22-slim AS package
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build && mkdir /out && pnpm pack --pack-destination /out

FROM node:22-slim
ENV NODE_ENV=production \
    PORT=8080 \
    COOKOUT_HOST=0.0.0.0 \
    COOKOUT_DB=/data/cookout.db
# `cookout` on the PATH runs the console commands, such as `cookout board login-link <name>`.
# A fresh named volume copies /data's owner, so the non-root user can write the database.
RUN --mount=type=bind,from=package,source=/out,target=/package \
    npm install --global --omit=dev --no-fund --no-audit /package/ai-hero-cookout-*.tgz \
    && npm cache clean --force \
    && mkdir -p /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /home/node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/v1/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["cookout", "board", "start"]
