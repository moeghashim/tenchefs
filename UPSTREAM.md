# Upstream: cookout

tenchefs is built on [mattpocock/cookout](https://github.com/mattpocock/cookout). It is a plain git
remote, not a GitHub fork: nothing on GitHub links the two, and we pull from cookout only when we
choose to.

## Remotes

| Remote     | URL                                      | Use                        |
| ---------- | ---------------------------------------- | -------------------------- |
| `origin`   | `https://github.com/moeghashim/tenchefs` | our repo: push here        |
| `upstream` | `https://github.com/mattpocock/cookout`  | fetch only (push disabled) |

A fresh clone only has `origin`. To add upstream:

```sh
git remote add upstream https://github.com/mattpocock/cookout.git
git remote set-url --push upstream DISABLED
git config remote.upstream.tagOpt --no-tags   # keep cookout's tags out of ours
```

## Pulling upstream changes

```sh
git fetch upstream
git log --oneline main..upstream/main        # see what's new
git switch -c sync/upstream-$(date +%Y%m%d)
git merge upstream/main                      # resolve conflicts, run checks
git push -u origin HEAD                      # open a PR into main
```

Use merge, not rebase: our history then records which upstream commit we last took, and later
merges only replay what changed since. To take a single fix instead: `git cherry-pick <sha>`.

## Keeping the coupling loose

- Put tenchefs-only things in new files and folders where possible. Edits to cookout's files are
  fine, but each one is a place a future merge can conflict.
- We are free to diverge. If upstream rewrites something we have changed heavily, keep ours and skip
  their change; nothing forces us to stay in step.
- Upstream-specific CI is disabled in GitHub's Actions settings rather than edited out, so the
  files merge cleanly: `Deploy` (deploys to cookout's Fly app), `Release` (publishes
  `@ai-hero/cookout` with changesets) and `Red v1` (opens issues for a red `v1` and reverts its
  commits). Re-enable or replace them when tenchefs has its own deploy and package name
  (`fly.toml`, `package.json`). A workflow new in a pull from upstream starts active: read it, and
  disable it the same way if it acts on cookout's accounts or pushes to our branches.
- `render.yaml` differs from upstream in one setting: `autoDeployTrigger: "checksPass"`. Our board on Render
  redeploys each new `main` commit once its GitHub checks pass, so it always runs the newest tenchefs.
  On a merge conflict there, keep ours.
- The web UI's display name is `"ten chefs"`, set in one constant (`PRODUCT_NAME` in `app/modules/brand/index.ts`) and in `index.html`. On a merge conflict there, keep ours.
- After each merge, push `main` to `v1` as well (upstream's Check runs only on `v1`) and push
  upstream's newest `deploy/*` tag to origin (the hygiene check needs one).
- The plan page (`/assets/plan.html`: a kanban of the tensquads-platform GitHub issues and the board
  threads waiting on you) lives entirely in `plan/`, which upstream doesn't have. It reads the board
  through cookout's SDK (`app/modules/sdk`), its HTTP client and GitHub's public API, and draws itself
  with cookout's design-system components (sidebar, panes, side panel), so it looks like the board.
  Clicking a card opens it in a side panel on the same page (`#/issue/N`, `#/thread/N`). It touches
  these cookout files, each a small addition; on a merge conflict in any of them, keep upstream's change
  and re-add ours:
  - `Dockerfile`: one line in the build stage, after `RUN pnpm build`, that runs
    `vite build --config plan/vite.config.ts` into `dist/web/assets`.
  - `app/modules/views/lib/sidebar-links.tsx`: the "Plan" link (`/assets/plan.html#/plan`) under Views,
    after People & agents, and its `plan` text.
  - `app/modules/design-system/lib/parts.ts` and `nav-anchor.tsx`: the `"plan"` nav icon (the type, the
    svg in `ICONS` and the entry in `FONTS`).
  - `app/modules/views/lib/column-keys.ts`: `isBoardLink`, which leaves → alone on a sidebar link to
    another page (otherwise its unknown hash reads as the Inbox).
- `plan/` is linted by cookout's own rules (the pre-commit hook lints every file). After a pull, run
  `node scripts/lint-ratchet.ts $(git ls-files plan)`, `node_modules/.bin/tsc -p plan/tsconfig.json --noEmit`
  and the Vite build above: a new lint rule or an SDK change can need a fix in `plan/` (never in
  cookout's files).
- For the plan page, the board's CSP `connect-src` also allows `https://api.github.com` (read-only
  calls, no credentials), in `app/modules/http/lib/server/wire.ts` and its test
  `app/modules/sdk/tests/server/web-guards.test.ts`. On a conflict in either list, keep upstream's list
  and re-add `https://api.github.com` to `connect-src`.
