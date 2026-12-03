# Cloudflare Workers Builds

Repository configuration owns the static asset directory, Worker name, compatibility date, build target, preview behavior, and command contracts. Cloudflare still requires the following hosted settings to be entered in its dashboard, or through the Builds API where a setting is scoped to one build trigger. The production hostname is one of them: **Production routing** lists what the dashboard owns after cutover.

## Prelaunch build settings

| Setting | Value |
| --- | --- |
| Worker | Asset-only Worker named `portfolio` (renamed from `amorpheuz-portfolio` on 2026-11-06) |
| Production branch | `main` |
| Root directory | Repository root |
| Automatic dependency installation | Disabled — see the build variables below |
| Node version | 26, read from `.node-version`. Set no `NODE_VERSION` build variable, so the file is the only source |
| pnpm version | 12.25.1, read from `packageManager`. Set no `PNPM_VERSION` build variable |
| Build command, production trigger | `pnpm install --frozen-lockfile && pnpm run ci:hosted` |
| Build command, preview trigger | `case "$WORKERS_CI_BRANCH" in renovate/*) echo "No preview for a Renovate branch"; exit 0;; esac; pnpm install --frozen-lockfile && pnpm run ci:hosted` |
| Production deploy command | `pnpm run deploy` |
| Non-production deploy command | `case "$WORKERS_CI_BRANCH" in renovate/*) exit 0;; esac; pnpm run upload:preview` |
| Build variables, production trigger | `SKIP_DEPENDENCY_INSTALL=1`, `PORTFOLIO_DISCOVERY=production` |
| Build variables, preview trigger | `SKIP_DEPENDENCY_INSTALL=1`, `PORTFOLIO_DISCOVERY=preview` |

Build every production and non-production push, except Renovate's branches (see
**Renovate branches build nothing** below). Keep the base `workers.dev` route and immutable version previews enabled during prelaunch. Do not configure a stable branch alias, Cloudflare Access, or a path filter.

## The build target

`nuxt.config.ts` declares `nitro.preset` as `static`. Nothing detects it, and the hosted
build must not be allowed to.

Workers Builds injects `WORKERS_CI=1`. `std-env` maps that variable straight to a provider
name, and both Nitro and `@nuxt/content` read the provider whenever no preset is pinned:

```js
const preset = (process.env.NITRO_PRESET || nuxt.options.nitro.preset || provider).replace(/_/g, '-')
```

Left undeclared, a hosted build therefore resolves the `cloudflare` preset and generates
something the pre-merge gate never saw. It emits a `dump.<collection>.sql` per content
collection at the top of the tree, repoints the content database at a D1 binding named
`DB`, and — the consequence that matters most — **discards the `assets` block in
`wrangler.jsonc`**, which is where `drop-trailing-slash` and `404-page` live. The warning
it prints is easy to read past:

```
[nitro]  WARN  [cloudflare] Wrangler config assets is overridden and will be ignored.
```

`static` is correct because this deployment is `nuxt generate` output served by an
asset-only Worker: there is no server to run a handler, no binding to query, and
`wrangler.jsonc` owns the asset behavior. A `cloudflare-*` preset is for a Worker that
runs code.

Getting this wrong fails visibly. The generated cache contract names every top-level path
a build writes, so an undeclared family fails the gate before anything is published —
which is how it was found, on issue 43 in the tracker.

## Discovery mode

`contracts/discovery.contract.ts` resolves the Discovery mode from `PORTFOLIO_DISCOVERY` alone.
Nothing is inferred from the branch, so every build that means production declares it:

| Build | Declaration | Result |
| --- | --- | --- |
| Production branch build | `PORTFOLIO_DISCOVERY=production` on the production trigger | `production` — crawling permitted, sitemap advertised |
| Non-production branch build | `PORTFOLIO_DISCOVERY=preview` on the preview trigger | `preview` — `Disallow: /`, global `noindex, nofollow`, no sitemap submission |
| Local generation, or any environment that declares nothing | Unset | `preview` — an artifact that invites crawling is produced only on purpose |
| Anything else | An unrecognized value | The build fails rather than guessing |

The declaration is what makes those two hosted rows true, so it is a required build
setting rather than a convenience. It replaces reading Cloudflare's `WORKERS_CI_BRANCH`
and resolving `production` for the branch named `main`: that inference read intent out of
a name nothing tied to this contract, so renaming the production branch — or Cloudflare
renaming the variable — silently changed what the deployment told crawlers.

Both ways of getting the declaration wrong fail visibly. A production build that declares
nothing generates a preview artifact, and the production deployment entry point refuses to
publish it, as the next section describes, so the release halts with the live site
untouched. A preview build that declares `production` is withheld from the index anyway,
because every `workers.dev` host withholds it — the base route by the `_headers` host rules
the artifact ships, a version preview by Cloudflare's own header. **workers.dev crawler
protection** below sets out which covers which, and why they are not interchangeable.

### Scoping the declaration to the production branch

Workers Builds supports a build variable scoped to the production branch alone. A Worker
has up to two build **triggers** — one that runs on the production branch and one that
runs on every other branch — and each trigger carries its own build-time
`environment_variables`, described as "Build-time variables specific to this trigger". The
[Builds API reference](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#manage-build-environment-variables)
states it directly: "Environment variables are set per trigger, meaning you can have
different values for production and preview builds."

The dashboard does not expose that split, which the prelaunch preview work settled against
the real Worker. **Settings** > **Build** presents one **Build variables and
secrets** section and one **Build command**, and both write the **production trigger only** —
the preview trigger keeps whatever it already had. Only the deploy command is split into
production and non-production forms in the interface.

So the Builds API is not a fallback here, it is the only route to the preview trigger.
Set each trigger explicitly. The commands below need these identifiers, which are kept out
of the repository. Look them up rather than copying them from anywhere:

| | Where to find it |
| --- | --- |
| `{account_id}` | The dashboard's account home, or `wrangler whoami` |
| Worker tag | `GET /accounts/{account_id}/workers/scripts`, the `tag` of `portfolio` |
| `{production_trigger_uuid}` | `GET /builds/triggers`, the trigger on `main` |
| `{preview_trigger_uuid}` | The same listing, the trigger on `*` that excludes `main` |

```bash
curl -s "https://api.cloudflare.com/client/v4/accounts/{account_id}/builds/triggers/{production_trigger_uuid}/environment_variables" \
  --header "Authorization: Bearer <API_TOKEN>" \
  --header "Content-Type: application/json" \
  --request PATCH \
  --data '{"PORTFOLIO_DISCOVERY": {"value": "production", "is_secret": false}}'
```

Repeat with the preview trigger UUID and `"preview"`. Declaring only one of the two is the
mistake to avoid: a single shared variable set to `production` makes every branch build
generate a crawlable artifact, which the `workers.dev` host rule contains but which is not
what a preview should be. Fetching `robots.txt` from a real preview host is what surfaces
it, and prelaunch preview verification already does that.

The **build command** has the same shape and is easy to miss, because nothing in the
interface says the preview trigger was left behind. Editing it in the dashboard writes the
production trigger alone, so a preview build goes on running the previous command until the
API is used to mirror it:

```bash
curl -s "https://api.cloudflare.com/client/v4/accounts/{account_id}/builds/triggers/{preview_trigger_uuid}" \
  --header "Authorization: Bearer <API_TOKEN>" \
  --header "Content-Type: application/json" \
  --request PATCH \
  --data @preview-trigger.json
```

where `preview-trigger.json` holds the preview trigger's two guarded commands from the table
at the top, as `build_command` and `deploy_command`.

The `PATCH` is partial: `branch_includes`, `branch_excludes`, `deploy_command`, the build
token and the root directory all survive a body that names only `build_command`. Read the
trigger back with `GET /builds/triggers` and confirm rather than assuming it.

Changing the connected repository does not preserve the preview trigger either. When the
Worker moved to the public repository on 2026-12-03, the guard had been written and read
back first, yet after the reconnection the preview trigger's commands no longer matched
the table and its `PORTFOLIO_DISCOVERY` read `production`. After any change to the Git
connection, read both triggers and both triggers' variables back and set the preview
trigger again through the API.

### Renovate branches build nothing

Renovate pushes its update branches into this repository, so the preview trigger would
build them, and a build runs `pnpm install` and `nuxt generate`. The build token can edit
every Worker in the account, including this one's production deployment, and a build's
install, generate and deploy steps share one container. A malicious package version would
therefore run, next to that token, as soon as Renovate proposed it, before anyone had read
the pull request.

The trigger cannot exclude them itself: `branch_excludes` takes exact branch names, never a
pattern such as `renovate/*`. So both preview commands open with a guard on
`WORKERS_CI_BRANCH`, which Workers Builds sets to the pushed branch, and exit before
installing anything. The guard lives in the trigger's configuration rather than in the
repository, so a pull request cannot remove it. Renovate's pull requests are still tested by
GitHub Actions, which holds no Cloudflare credential.

### Verifying the production artifact locally

A run that declares nothing proves the preview artifact, which is the mode local work
exercises constantly. One invocation proves the production one on demand:

```bash
PORTFOLIO_DISCOVERY=production pnpm run ci
```

That is the complete gate against a production build, and the same invocation
`.github/workflows/ci.yml` pins for every pre-merge run, so a local production gate and
the hosted one prove the same thing. It generates into `.output/public/` and then asserts
that artifact: `robots.txt` carries `Allow: /` and the absolute `Sitemap:` line,
`sitemap.xml` lists the 19 Indexable resources, and every generated route carries the
indexing global directive rather than `noindex, nofollow`. The first two are then fetched
back from the local preview server (Wrangler's test harness, running the same
`wrangler.jsonc`) to prove the host serves what was generated; the per-route
directive is asserted from disk only. A failure names which of those the artifact got
wrong.

To inspect the production artifact by hand without running the gate, generate it alone
with `PORTFOLIO_DISCOVERY=production pnpm run generate` and read
`.output/public/robots.txt` and `.output/public/sitemap.xml`. Do not follow either with
`pnpm deploy` to confirm the result: deployment entry points must not run during local
verification, and the gate already proves what deploying would show.

## Production deployment guard

`pnpm deploy` runs `node scripts/guard-production-deployment.ts` before `wrangler deploy`.
The guard reads the generated `.output/public/robots.txt` and refuses to publish unless
it is byte for byte the production robots policy, so a build that resolved the wrong
Discovery mode cannot take the production hostname quietly.

**When it fires, nothing was published.** `wrangler deploy` never runs, the live site
keeps serving the previous version, and no rollback is needed. A halted release is the
guard working, not a broken pipeline. The refusal prints the policy it found, the policy
it expected, and the rebuild that recovers:

| Refusal | What happened | Recovery |
| --- | --- | --- |
| `robots.txt` is not the production crawler policy | The artifact was generated in the preview Discovery mode | Correct the declaration — on Cloudflare, the production trigger's `PORTFOLIO_DISCOVERY`; locally, `PORTFOLIO_DISCOVERY=production pnpm run generate` — then deploy the rebuilt artifact |
| There is no `.output/public/robots.txt` | Nothing was generated to publish | Run `PORTFOLIO_DISCOVERY=production pnpm run ci`, then deploy |

Never edit the generated `robots.txt` to get past the guard. The Discovery mode is
resolved once, while generating, and it also decides the `noindex, nofollow` directive in
every generated route: a hand-corrected robots policy would publish a site whose own HTML
still withholds it from the index.

The guard is a Node script and uses `import.meta.main`, so it needs Node 24.2 or newer;
`engines`, at 26, covers that. A path argument checks any other generated policy —
`node scripts/guard-production-deployment.ts some/robots.txt` — which is how the
verification suite proves the refusal without touching the artifact under test.

`pnpm upload:preview` is deliberately unguarded. A Cutover candidate is a
production-configuration build published to a noindexed preview host, which is exactly
what this check refuses; the version-preview path must publish whichever artifact it was
given.

## workers.dev crawler protection

Two different mechanisms cover the two `workers.dev` host shapes, and they are not
interchangeable.

The **base route** (`<worker>.<account>.workers.dev`) is covered by this repository. The
host rules `renderHeadersFile()` writes into `_headers` match it and set
`X-Robots-Tag: noindex, nofollow`.

A **version preview URL** (`<version-prefix>-<worker>.<account>.workers.dev`) is covered by
Cloudflare, not by us. Cloudflare replaces `X-Robots-Tag` on preview URLs with its own bare
`noindex`, discarding whatever `_headers` set. Other `_headers` output is untouched there —
the canonical `Link` header and `Cache-Control` rules come through unchanged — so the
override is specific to the robots header. Measured on the same version, same path:

| Host | `/404.html` | `/` |
| --- | --- | --- |
| Base route | `noindex, follow` **and** `noindex, nofollow` (both rules emitted) | `noindex, nofollow` |
| Version preview | `noindex` | `noindex` |

Two consequences. `nofollow` is absent on version previews and cannot be added from the
repository, which is acceptable — `noindex` is what withholds the page from the index, and
the preview build's `robots.txt` already carries `Disallow: /`. And the host rules must not
be deleted on the reasoning that Cloudflare covers previews anyway: nothing injects a robots
header into the base route, so removing them would expose it.

Unlike a path rule, the platform's preview-URL header also reaches a genuine 404 — verified
returning `noindex` on a miss.

## Prelaunch verification

Run this against the real hosts after the first production build and the first branch build.
It is what proves the per-trigger declaration actually took, which reading the configuration
back cannot: both hosts should be built from the same commit, so the Discovery mode is the
only thing that differs.

```bash
BASE="https://portfolio.<account>.workers.dev"
PREVIEW="https://<version-prefix>-portfolio.<account>.workers.dev"

curl -s  "$BASE/robots.txt"                      # Allow: / and the absolute Sitemap: line
curl -sI "$BASE/" | grep -i x-robots-tag         # noindex, nofollow
curl -sI "$BASE/no-such-page" | grep -i x-robots-tag   # noindex, nofollow — a host rule reaches a miss
curl -so /dev/null -w '%{http_code}\n' "$BASE/sitemap.xml"      # 200

curl -s  "$PREVIEW/robots.txt"                   # Disallow: / and no Sitemap: line
curl -sI "$PREVIEW/" | grep -i x-robots-tag      # noindex — Cloudflare's, not ours
curl -so /dev/null -w '%{http_code}\n' "$PREVIEW/sitemap.xml"   # 404

curl -sI https://amorpheuz.dev/ | grep -i x-robots-tag   # nothing, until cutover
```

| Symptom | Cause | Fix |
| --- | --- | --- |
| The preview host serves `Allow: /` | The preview trigger's `PORTFOLIO_DISCOVERY` is `production`, or was never set and the dashboard wrote only the production trigger | `PATCH` the preview trigger's environment variables, then rebuild the branch |
| The base route serves `Disallow: /` | The production trigger declares `preview` | The deployment guard should already have refused this; check it ran, then correct the production trigger |
| The preview host serves a sitemap | Same as the first row — the artifact was generated in production mode | As above |
| `amorpheuz.dev` carries `x-robots-tag` before cutover | The apex has been attached to the new Worker | It should not be. See **Legacy deployment boundary** |

Also confirm the version upload did not deploy: `GET /workers/scripts/portfolio/deployments`
should still show the production version at 100%, and
`GET /workers/scripts/portfolio/subdomain` should return
`{"enabled": true, "previews_enabled": true}`.

## Missing route crawler protection

Cloudflare serves the generated `404.html` for a genuine miss, and generation writes
`<meta name="robots" content="noindex, follow">` into that shell so the initial response
carries the directive on its own. A `_headers` path rule cannot add the matching
response header, because it matches the request path and a miss matches no path.

Add the header with a hosted **Response Header Transform Rule** on the production zone. It
exists as `Missing route crawler protection`, created 2026-10-20 ahead of cutover. On the
Legacy deployment it only adds `noindex` to that deployment's 404s.

| Setting | Value |
| --- | --- |
| When incoming requests match | `Response status code equals 404` and `Hostname equals amorpheuz.dev` |
| Then | Set static header `X-Robots-Tag` to `noindex, follow` |

Do not add a `_headers` wildcard rule for the apex origin instead. It would match every
canonical HTML route as well and withhold the whole site from the index.

## Verification toolchain

The gate runs browsers, so the toolchain is part of the deployment contract rather
than a local convenience. It must come back from a clean frozen-lockfile install
under the Node and pnpm versions pinned above.

| Tool | Version | Pinned how |
| --- | --- | --- |
| `@playwright/test` | `1.64.1` | `^` range in `devDependencies`; `pnpm-lock.yaml` fixes the installed version |
| Chromium | Whatever `1.64.1` ships — Chrome for Testing `156.0.8078.4` | By the locked Playwright version — each release carries fixed browser revisions, so there is no separate binary to pin |
| `@axe-core/playwright` | `4.13.0` | `^` range in `devDependencies`; `pnpm-lock.yaml` fixes the installed version |
| `axe-core` | `4.13.0` | Transitive, `~4.13.0` from the above |

Browsers install to `~/.cache/ms-playwright`, outside `node_modules`, so deleting
`node_modules` does not remove them and reinstalling does not restore them.

The accessibility checker runs inside the page Playwright already drives, against
the served preview, so it asserts rendered output rather than private component
implementation. It needs no second browser download and no second server, and it
adds no build step: it rides on Chromium inside `playwright test`, which
`pnpm run ci` already runs. Local development and GitHub Actions therefore prove
the same thing here, with no per-environment split. Workers Builds deliberately
does not — see **Which runner proves what** below.

Firefox and WebKit are deliberately **not** installed. Cross-browser coverage is a
one-time manual spot-check before cutover, recorded as Acceptance evidence; the
reasoning is on issue 09 in the tracker. Do not add them to a verification command
without revisiting that decision.

### The preview server is the fragile part of the gate

Every browser check talks to one local preview server. Playwright's global setup,
`tests/support/preview-server.ts`, starts it with Wrangler's `createTestHarness()`.
The harness loads `wrangler.jsonc` the same way `wrangler dev` does, so the browser
still meets the production asset rules — `html_handling`, the 404 page, `_headers` and
`_redirects` — in the real Workers runtime. It runs inside Playwright's own process on
a port it picks, and hands its origin to the tests as `PORTFOLIO_PREVIEW_URL`.
Cloudflare has deprecated `unstable_dev()` and `unstable_startWorker()` in favour of
this harness for testing. `pnpm run preview` still runs `wrangler dev`, for looking at
the site by hand.

Until then the gate ran `wrangler dev` as Playwright's `webServer`, and that server
died mid-run twice. The first time, at Playwright's default worker count, it died
inside its own proxy controller — `castErrorCause` / `ProxyController.emitErrorEvent`,
reached through miniflare's loopback service. After that every remaining test
reported `ERR_CONNECTION_REFUSED`, and the run said nothing about the candidate.
`playwright.config.ts` has held `workers` at 2 since.

It recurred at that setting on GitHub Actions (run 36039196698, PR #7). 111 tests
passed, then the web server printed `✘ [ERROR]` with an empty message and a pointer
to wrangler's log file. All 318 remaining tests failed with `ERR_EMPTY_RESPONSE` and
then `ERR_CONNECTION_REFUSED`. Re-running the job is not a fix.

The likely cause is
[cloudflare/workers-sdk#15202](https://github.com/cloudflare/workers-sdk/issues/15202):
`wrangler dev` put no error listener on its output streams, so when the process
capturing its output — Playwright's `webServer` — closed the pipe, Node exited on an
unhandled `EPIPE` and every later request was refused. It is the likely cause, not a
proven one: wrangler's log from that crash was never kept, so nothing shows that it
took this path, and the earlier proxy-controller crash may have had a different cause.

PR #8 answers it twice:

- `wrangler` was pinned at `4.137.0` instead of `4.123.0`. The fix,
  [workers-sdk#15323](https://github.com/cloudflare/workers-sdk/pull/15323), shipped
  in `4.129.1`, and `4.137.0` was the newest release old enough for
  `minimumReleaseAge`. That bump moved `workerd` and `miniflare` to their
  `20260921` builds.
- The harness replaces `wrangler dev`, so there is no longer a CLI whose output
  Playwright reads through a pipe. It still runs two `workerd` processes, as
  `wrangler dev` does, but starts no inspector. Global setup's teardown closes it
  after the last test, so no `workerd` outlives the run and no leftover server can
  hold the suite's port.

`wrangler` is now pinned, still exactly, at `4.151.0`, which keeps that fix and moves
`workerd` to `1.20261012.1` and `miniflare` to `5.20261012.0-beta`. The pin stays
exact because the preview server is the fragile part of the gate: a new Wrangler is a
new runtime under every browser check, so it arrives as a deliberate change with a
full suite behind it, never as a range quietly resolving. Nothing between `4.137.0`
and `4.151.0` changes `createTestHarness()`. Miniflare's own changes in that span
mostly harden what the harness runs on: `dispose()` no longer leaves a watcher holding
the process open
([workers-sdk#16224](https://github.com/cloudflare/workers-sdk/pull/16224)), internal
loopback requests are authenticated
([workers-sdk#16081](https://github.com/cloudflare/workers-sdk/pull/16081)), and a
taken port is reported as `ERR_ADDRESS_IN_USE` again rather than as a raw runtime
failure ([workers-sdk#16236](https://github.com/cloudflare/workers-sdk/pull/16236)).
Its prereleases also moved from alpha to beta.

Wrangler's log is now kept as well. The harness writes one to
`~/.config/.wrangler/logs` per run, just as `wrangler dev` did, and the
`browser-verification-evidence` artifact includes
`/home/runner/.config/.wrangler/logs`. The path is spelled out because upload-artifact
does not expand `~`.

On the harness, six consecutive local full runs passed 429 with 1 skipped and no
refusals: three at `workers: 2` (2.1 minutes each) and three at Playwright's default,
six workers on that machine (about 1.5 minutes each). `workers: 2` stays for now. A
GitHub-hosted runner's default would be about the same, and raising it is a separate
decision that should wait for the harness to build a clean record in CI.

If it recurs, the failure signature is dozens of refusals starting mid-run rather
than a coherent set of assertion failures. Treat that as the server, not the site:
read wrangler's log from the artifact, and lower `workers` before believing the
result.

The recurring `workerd` write errors — `disconnected: write(): Broken pipe` or
`Connection reset by peer` — are not this failure. They are `workerd` noticing that
the browser closed a connection mid-response, typically when a test ends and its page
closes with requests still in flight. Under `wrangler dev` they appeared in the run's
output as `✘ [ERROR]` lines on green runs. The harness writes them only to wrangler's
log. They are harmless on their own.

### Where the browser verification evidence goes

The usability gate produces evidence a human reads: a screenshot of every page
architecture at 360px, 768px, and 1440px, and the complete accessibility result
behind every verdict. None of it is committed — the specification keeps machine
reports and screenshots as build artifacts.

| Output | Path | Retained by |
| --- | --- | --- |
| Screenshots, one flat set | `test-results/screenshots/` | The `browser-verification-evidence` artifact in `.github/workflows/ci.yml` |
| Complete axe results per surface and colour mode | `test-results/accessibility/` | The same artifact |
| Run report with both attached | `playwright-report/` | The same artifact |
| Wrangler's own log from the preview server | `/home/runner/.config/.wrangler/logs/` | The same artifact |

The upload runs on failure as well as success, because a failing run is exactly the
one whose evidence someone needs. Both `test-results/` and `playwright-report/` are
untracked. Workers Builds does not retain them; take Acceptance evidence from the
GitHub Actions run or from a local run of the same command.

Because wrangler's log sits outside the workspace, the artifact's root is
`/home/runner`. The repository's evidence unpacks under `work/portfolio/portfolio/`
and the log under `.config/.wrangler/logs/`.

### Which runner proves what

The build image ships **no browser**. Confirmed on the first hosted build that
reached the gate, which failed with:

```
Error: browserType.launch: Executable doesn't exist at
/opt/buildhome/.cache/ms-playwright/chromium_headless_shell-.../chrome-headless-shell
```

The two runners deliberately prove different things, and the split is by what each
one is uniquely able to answer:

| Runner | Command | Proves |
| --- | --- | --- |
| GitHub Actions | `pnpm run ci` | The source and the rendered site: lint, typecheck, unit tests, the artifact, every browser check, and every accessibility run |
| Workers Builds | `pnpm run ci:hosted` | The artifact **the hosted environment itself produced** — `pnpm run generate` followed by `pnpm run check:artifact` |

Workers Builds does not repeat the browser half. It needs a browser this image does
not have, and it drives the local preview server, the fragile part of the gate; both are
already proved on the same commit by the pre-merge run, which is required before
anything reaches `main`.

It does keep the artifact assertions, and that is not symmetry for its own sake.
Some defects exist *only* in the hosted environment and are structurally invisible
to GitHub Actions. The nitro preset was one: `WORKERS_CI=1` made Nitro and
`@nuxt/content` resolve their cloudflare presets, which repointed the content
database at a D1 binding and discarded the `assets` block in `wrangler.jsonc`,
while Actions built the correct artifact and went green. `pnpm run check:artifact`
is the only thing that ran on the wrong output and said so, in under a second. It
is the cheapest half of the gate and the only half that can catch that class of
defect, so it runs where the artifact is built.

`pnpm run deploy` still runs the production deployment guard before
`wrangler deploy`, independently of any of this. `pnpm run upload:preview` is still
unguarded, which is a second reason the artifact assertions run on the preview
trigger too — otherwise a version preview would be verified by nothing at all.

## The Acceptance report

Everything above proves the candidate automatically. What a person leaves behind is
[the Acceptance report](../acceptance/cutover-candidate.md): one committed record tying a
commit and an immutable preview URL to the automated evidence, the reviews only a human can
perform, every approved Acceptance exception, and the launch decision itself.

`contracts/acceptance.contract.ts` owns its structure and `pnpm check` audits it, so the report cannot
lose a section, review seventeen of the eighteen Canonical URLs, or carry an exception
missing one of its six required fields. Two rules matter at cutover time:

- An **approved** report may not leave a field `unrecorded` or a review unticked. An
  unfinished report is legal — that is what a review in progress looks like — but an
  approval that skipped a step fails the gate.
- An Acceptance exception may not waive authored-content completeness, Canonical URLs,
  internal links, required metadata, sitemap inventory, Published resume behavior, Missing
  route status, or a serious accessibility failure. An exception whose affected resource
  *addresses* a Canonical URL, an Indexable resource, or a Published resume document is
  refused outright. The category match reads the exception's own failed check, which is
  prose: it is a floor a reader still has to stand behind, not a judge — an exception that
  describes a Canonical URL without ever writing it down gets past it.

The generated-output digest the report pins is produced by one command, so two people
describing the same candidate produce the same string:

```bash
PORTFOLIO_DISCOVERY=production pnpm run generate
node scripts/generated-output-digest.ts
```

It hashes every file under `.output/public` by path, independently of the order the
filesystem lists them in, and prints `sha256:<hex>` with the file count on stderr. Nuxt's
per-build stamps (the build ID and its times under `_nuxt/builds/`, and each payload's
`prerenderedAt`) are read as a placeholder, so two builds of one commit, and a local build
and the preview it was deployed as, give the same digest. Take the
preview URL from a Workers Builds version preview rather than the base `workers.dev` route,
which is not immutable.

## Authority and credentials

Workers Builds is the sole upload and deployment authority. GitHub Actions is the sole
verification authority for the source and the rendered site: it runs `pnpm run ci`, has no
Cloudflare credential, and never deploys. Workers Builds re-proves only the artifact it
built, as **Which runner proves what** describes.

Because the hosted build no longer repeats the full gate, the required `ci` check on `main`
is what stands between a push and a deployment. Branch protection is therefore a
prerequisite of this split rather than a later tidy-up.

`main` is protected by a repository ruleset with no bypass, so it binds the owner too:

- changes land through a pull request;
- the `ci` check, from GitHub Actions, must pass;
- force pushes and deletion are blocked.

There is no local stand-in. The pre-push hook that covered the gap while the repository was
private (GitHub gates rulesets behind Pro for private repositories) was deleted before the
repository went public. A hook path set in a clone runs whatever the checked-out tree holds,
so a pull request that edited the hook would have run its code on the next push from that
clone. If a clone still has `core.hooksPath` set, remove it with
`git config --unset core.hooksPath`.

### Where the tokens live

In a password manager, and nowhere else. Not in the repository — not even in a gitignored
file — not in a shell profile, not in a script, and not as a GitHub secret.

The repository rule is not only about what gets committed. Issue 44 makes this repository
**public**, and a gitignored secret in the working tree of a repository about to be published
is one `git add -f` or one edited ignore rule away from being the wrong kind of interesting.
The prelaunch wizard's `.env.cloudflare-prelaunch` was deleted for that reason once its
contents were recorded here; do not recreate its shape.

Paste on demand rather than exporting:

```bash
read -rsp 'builds-api token: ' CF_BUILDS_TOKEN; echo
```

That keeps the value out of terminal scrollback and out of shell history, and it dies with
the shell. It is needed rarely — when the preview trigger's build command or variables
change, which is roughly at cutover and whenever `ci:hosted` changes.

Both tokens' secrets are displayed once, at creation. Recovering a lost one means rolling it,
as below.

Treat the management token as a real secret despite its narrow scope. `Workers Builds
Configuration — Edit` cannot read other resources, but it can change what the build command
runs and what gets deployed, which is a supply-chain position rather than a read position.

### The two tokens, and what each is scoped to

Two credentials exist and they do different jobs. Neither is in the repository or in GitHub
Actions.

**`amorpheuz-portfolio build token`** is what Workers Builds uses to upload and deploy. Both
triggers reference it. It carries four permissions:

| Scope | Permission | Why |
| --- | --- | --- |
| Account | Workers Scripts — Edit | Uploads the script and assets, creates versions, owns the `workers.dev` subdomain toggle |
| Account | Account Settings — Read | Cloudflare's documented minimum; wrangler resolves the account with it |
| User | User Details — Read | Cloudflare's documented minimum |
| User | Memberships — Read | Cloudflare's documented minimum |

Resources are the single account. There is **no zone permission**, and that stays true
after cutover. `wrangler.jsonc` declares no `routes`, so `wrangler deploy` makes no zone call,
and the `amorpheuz.dev` Custom Domain is attached in the dashboard instead. Cloudflare
documents that mode: a deploy needs only Workers `Editor` access "as long as the deployment
does not add, update, or remove that connection". Verified by a real deployment, not argued.

Declaring the domain under `routes` would make every deploy need **Zone → Workers Routes →
Edit**. The token editor offers that permission at Read only on this token, with Edit
disabled, as it disabled **Specific zone** when the token was first scoped. So the owner
chose the dashboard on 2026-10-20 over widening the token. Do not add `routes` without
first solving that.

Do not restore the template this token came from. It arrived with 25 permissions across all
zones — including KV, R2, D1, Queues, Vectorize, Hyperdrive, Workers AI and container grants —
none of which any binding uses, because `wrangler.jsonc` declares no bindings at all.

**`builds-api-amorpheuz-portfolio`** is a management credential, not a deploy one. It holds
`Workers Builds Configuration — Edit` and `Workers Scripts — Read` against the account, and no
build uses it. It exists because the dashboard writes the production trigger only, so it is
the sole route to the preview trigger's build variables and build command. Keep it.

Its secret is displayed once, at creation. If it has been lost, **roll** it from
**My Profile > API Tokens** rather than creating a replacement — rolling issues a new secret
against the same token, so the name and both permissions survive. No build uses this token,
so rolling it cannot break a deployment. A token whose secret is gone still shows as Active
while being unusable, which is a state worth recognising before concluding the preview
trigger is unreachable.

### The build token registry is not the API token list

A token joins the Workers Builds picker only via **Create new token** inside the Worker's
build settings. A token created in **My Profile > API Tokens** never appears there, which is
the first way this surprises you.

The second is the reverse: deleting the API token in My Profile does **not** remove the
registry row, so stale entries keep appearing in the picker after the credential behind them
is gone. There is no dashboard route to remove one. The only route is the API, and it needs
`Workers Builds Configuration — Edit`:

```bash
curl -s -X DELETE \
  "https://api.cloudflare.com/client/v4/accounts/{account_id}/builds/tokens/{build_token_uuid}" \
  --header "Authorization: Bearer <BUILDS_API_TOKEN>"
```

List them first with `GET /accounts/{account_id}/builds/tokens`.

## Production routing

After cutover the production hostname is dashboard configuration, not repository
configuration. Everything that routes a request to the Worker, or answers it before the
Worker does, is listed here:

| What | Where | Behaviour |
| --- | --- | --- |
| `amorpheuz.dev` | Worker **Settings → Domains & Routes**, Custom Domain | Serves `portfolio`; Cloudflare owns its read-only DNS record |
| `www.amorpheuz.dev` | Account Bulk Redirect list `amorpheuz_dev__www__redirect`, on a proxied `AAAA 100::` | `308` to `https://amorpheuz.dev`, path and query preserved |
| `http://` | Zone **SSL/TLS → Edge Certificates → Always Use HTTPS** | `301` to HTTPS |
| A genuine miss | Zone Response Header Transform Rule `Missing route crawler protection` | Adds `X-Robots-Tag: noindex, follow` |
| Base `workers.dev` route | `"workers_dev": false` in `wrangler.jsonc` | Off. Version previews stay on through `"preview_urls": true` |

Two rules keep it that way. Never add the domain under `routes` (see **The two tokens**). And
never toggle `workers.dev` in the dashboard: `wrangler deploy` applies `workers_dev` from the
configuration on every release and would undo it.

The procedure that moved the hostname, and the way back, is
[production-cutover.md](production-cutover.md).

## Legacy deployment boundary

Do not add `amorpheuz.dev` or `www.amorpheuz.dev` to the new Worker before an immutable Cutover candidate passes acceptance and the owner explicitly approves Production cutover. The existing Legacy deployment remains unchanged.

The Legacy deployment is the **Cloudflare Pages project `amorpheuz-github-io`**, which the
apex reaches through a proxied `CNAME amorpheuz.dev → amorpheuz-github-io.pages.dev`:

| | |
| --- | --- |
| Pages project | `amorpheuz-github-io`, production branch `stable` of `amorpheuz.github.io` |
| Custom domain | `amorpheuz.dev` |
| Deployment | `2040150b-3b80-4414-aae5-361059980ebb`, commit `3d5c173`, 2024-05-13 |

This is the rollback target. If a cutover smoke test fails, the apex returns to it by
removing the Worker's Custom Domain and restoring the CNAME. Confirm it is still current
before starting a cutover: `GET /accounts/{account_id}/pages/projects/amorpheuz-github-io`
should show `2040150b` as its canonical deployment. Treat any drift as something to explain
before proceeding, not after. Keep it untouched for 14 days after cutover.

An earlier version of this section named the `portfolio` Worker (version `51d66e9d`) as the
baseline. That Worker has no routes and no custom domain and never served the apex. The API
reading on 2026-10-20 found the Pages project behind the CNAME, serving `/about/`
byte-identical to the apex.
