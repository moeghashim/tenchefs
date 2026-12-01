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
- The workbench page (`/assets/workbench.html`: the Workbench, Architecture, Company template,
  Live system and bot home screens) lives entirely in `workbench/`, which upstream doesn't have. It
  reads the live board through cookout's SDK (`app/modules/sdk`), live module and design-system CSS,
  and uses none of cookout's UI components. The only cookout file it touches is one line in the
  `Dockerfile` build stage, after `RUN pnpm build`, that runs
  `vite build --config workbench/vite.config.ts` into `dist/web/assets`. On a merge conflict there,
  keep upstream's change and re-add that line.
- `workbench/` is linted by cookout's own rules (the pre-commit hook lints every file). After a
  pull, run `node scripts/lint-ratchet.ts $(git ls-files workbench)`,
  `node_modules/.bin/tsc -p workbench/tsconfig.json --noEmit` and the Vite build above: a new lint
  rule, or an SDK or live-module change, can need a fix in `workbench/` (never in cookout's files).
- After each merge, push `main` to `v1` as well (upstream's Check runs only on `v1`) and push
  upstream's newest `deploy/*` tag to origin (the hygiene check needs one).
