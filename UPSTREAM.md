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
- `render.yaml` differs from upstream in two settings: `autoDeployTrigger: "checksPass"`, and
  `dockerfilePath: ./render.Dockerfile`. On a merge conflict there, keep ours.
- Our board on Render builds from `render.Dockerfile`, our own file, which upstream doesn't have. Since
  upstream 0.24.0 (#1262), upstream's `Dockerfile` installs the published `@ai-hero/cookout` from npm, which
  has none of our code (the Plan section, Dashboards, the brand, the CSP line). `render.Dockerfile` instead
  packs this repo's commit and installs that, running `cookout board start` as upstream's image does. Leave
  upstream's `Dockerfile` as upstream has it: the `e2e-docker` Check job builds it from a packed tarball of
  the commit. The Render service's Dockerfile Path setting (Settings, Build & Deploy) must be
  `./render.Dockerfile`, since the service isn't managed by `render.yaml`.
- The web UI's display name is `"ten chefs"`, set in one constant (`PRODUCT_NAME` in `app/modules/brand/index.ts`) and in `index.html`. On a merge conflict there, keep ours.
  Since upstream 0.33.0 every web string lives in the text module (`app/modules/text/lib/english/*.ts` and
  `chinese/*.ts`, one key per string, and the no-bare-text lint rule keeps strings out of the views). So the
  name reaches the app through it: `"appShell.name": PRODUCT_NAME` in both languages' `page.ts`, and our
  "the board" setup wording in both languages' `login.ts` (`setupLinkEnded.help`, `setupLinkView.description`,
  `setupLinkView.title` as `` `Set up your ${PRODUCT_NAME} board` ``, with 讨论板 in the Chinese so
  `scripts/tests/chinese-terms.test.ts` holds). The page title's `· ${PRODUCT_NAME}` stays in
  `app/modules/page-title/index.ts`. Every key English has, Chinese must have too (`languages.test.ts`).
- After each merge, push `main` to `v1` as well (upstream's Check runs only on `v1`) and push
  upstream's newest `deploy/*` tag to origin (the hygiene check needs one).
- The plan section (`#/plan`, with tabs `#/plan/services`, `#/plan/progress` and `#/plan/dashboards`) is a view inside the
  board app, like Inbox or People, so switching to it doesn't reload the page. Its code lives entirely
  in `plan/`, which upstream doesn't have: a kanban of the tensquads-platform GitHub issues and the
  board threads waiting on you, the services we run on, and the progress of `docs/PRD.md`. It reads the
  board through cookout's SDK, its HTTP client and GitHub's public API, and draws itself with cookout's
  design-system panes. Clicking a card opens it in a side panel (`#/plan/issue/N`, `#/plan/thread/N`).
  [Dashboards](plan/DASHBOARDS.md) reads the dashboards channel and its threads from the live board store.
  Each dashboard opens at `#/plan/dashboards/<threadId>`. Reading it leaves messages unread.
  The board build uses Tailwind to scan Plan for classes.
  It touches these cookout files, each a small addition; on a merge conflict in any of them, keep
  upstream's change and re-add ours:
  - `app/modules/paths/index.ts`: imports `PlanRoute` and `planMatch` from `plan/src/selection.ts`,
    adds `PlanRoute` to the `Route` union, `"plan"` to `UNLINKED`, and `planMatch` last in `matchers`.
    `LinkedRoute` excludes `PlanRoute` (written with `LinkRoute` to keep the line short and the file
    under the 300-line limit), since Plan builds its own links.
  - `app/modules/routes/lib/route-panes.tsx`: an `isSection` guard (`plan` or `schedules`) renders our
    `section-panes.tsx` in place of upstream's direct `SchedulesPanes` call. `section-panes.tsx` (ours)
    renders `PlanPanes` from `plan/src/ui/plan-panes.tsx` with the board store, or `SchedulesPanes`.
  - `app/modules/page-title/index.ts`: `plan: "pageTitle.plan"` in `FIXED`, with `"pageTitle.plan"` ("Plan",
    Chinese 计划) in both languages' `page.ts`.
  - `app/modules/routes/tests/sidebar-keys.test.tsx` expects the board name "ten chefs" in place of "cookout".
  - `app/modules/views/lib/sidebar-links.tsx` renders our `sidebar-views.tsx` in place of upstream's Views list,
    passing upstream's `MEMBERS` route set. Ours holds Inbox, Members, Plan and GitHub Projects; keep its
    Inbox and Members links in step with upstream's. Its labels come from the text module (`sidebarLinks.views`,
    `sidebarLinks.members`, `pageTitle.plan`) and from `GITHUB_PROJECTS_LABEL`, since views may hold no bare strings.
  - `app/modules/brand/index.ts` sets `GITHUB_PROJECTS_URL` and `GITHUB_PROJECTS_LABEL`.
  - `app/modules/design-system/lib/parts.ts` and `nav-anchor.tsx` define the `plan` and `projects` icons and the `external` prop for links that open in a new tab.
  - `app/modules/views/lib/column-keys.ts` skips sidebar links without a hash when moving between columns.
  - Our tests in `app/modules/routes/tests/` cover Plan (`plan.test.tsx`), dashboard data and routes (`dashboard.test.ts` and `dashboards.test.tsx`), and the sidebar (`sidebar.test.tsx` and `github-projects-link.test.tsx`).
  - `app/modules/sdk/tests/server/no-node-canvas.test.ts` keeps the board and Plan free of `@tensquads/ui`.
- `plan/` is linted by cookout's own rules (the pre-commit hook lints every file). After a pull, run
  `node scripts/lint-ratchet.ts $(git ls-files plan)`, `node_modules/.bin/tsc -p plan/tsconfig.json --noEmit`
  and `pnpm build` (the board's build includes `plan/`): a new lint rule or an SDK change can need a fix in `plan/` (never in
  cookout's files).
- For the plan section, the board's CSP `connect-src` also allows `https://api.github.com` (read-only
  calls, no credentials), in `app/modules/http/lib/server/wire.ts` and its test
  `app/modules/sdk/tests/server/web-guards.test.ts`. On a conflict in either list, keep upstream's list
  and re-add `https://api.github.com` to `connect-src`.
