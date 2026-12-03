# Production Cutover

The procedure that moves `amorpheuz.dev` from the Legacy deployment to the
`amorpheuz-portfolio` Worker, and the way back if it goes wrong. It is issue
[22](../../.scratch/portfolio-foundation/issues/22-perform-production-cutover.md) written as
steps, against the account as it was read through the Cloudflare API on 2026-10-20.

The Worker was renamed `portfolio` on 2026-11-06. This record keeps the old name; in the
rollback steps, read `amorpheuz-portfolio` as `portfolio`.

Every step says who performs it. **Owner** steps need the dashboard or a decision;
**Agent** steps are checks and pull requests an agent can run from the repository. Nothing
here deletes the Legacy deployment.

## What is where

| | |
| --- | --- |
| Account | the owner's personal account (`wrangler whoami`) |
| Zone | `amorpheuz.dev`, Free plan |
| Approved candidate | commit `32b5f5d`, digest `sha256:44e3bce009c90df611f4a1ddd33abddb6e6d7a19bdef1a5cfd3406986256fcea` |
| New Worker | `amorpheuz-portfolio`, serving version `b77ea0fb` (built from `bc764a2`, same digest as the candidate) |
| Previous Worker version | `d898188f`, the candidate's own build, for a post-cutover rollback |

### The Legacy deployment is a Pages project

`amorpheuz.dev` is served by the **Cloudflare Pages project `amorpheuz-github-io`**, not by
a Worker:

| | |
| --- | --- |
| Apex DNS record | `CNAME amorpheuz.dev → amorpheuz-github-io.pages.dev`, proxied |
| Pages custom domain | `amorpheuz.dev`, active |
| Serving deployment | `2040150b-3b80-4414-aae5-361059980ebb`, branch `stable`, commit `3d5c173`, 2024-05-13 |

`3d5c173` is the source revision the Page parity review compared against, and the apex's
`/about/` is byte-identical to `https://2040150b.amorpheuz-github-io.pages.dev/about/`.

The `portfolio` Worker the deployment runbook names as the rollback target has no routes and
no custom domain, and never served the apex. Leave it alone; it is not part of this
procedure.

### Already in place

These need verifying, not configuring:

- **`www` → apex.** An account-level Bulk Redirect, list `amorpheuz_dev__www__redirect`:
  `www.amorpheuz.dev/` → `https://amorpheuz.dev`, `308`, subpath matching, path suffix and
  query preserved. `www` resolves through a proxied `AAAA 100::` placeholder.
- **HTTP → HTTPS.** *Always Use HTTPS* is on and answers `301`, as the Legacy deployment
  always has.
- **SSL/TLS** is Full (strict), and the zone's Universal certificate already covers the apex.
- **Mail, Bluesky and Google verification records** sit on the apex alongside the CNAME.
  Deleting the CNAME does not touch them.

## 1. Before cutover

Nothing in this section changes what `amorpheuz.dev` serves. The approval (1.1) and the
configuration (1.5) ship in one pull request, merged before the switch. Its deploy then
becomes the version 1.4 checks.

### 1.1 Record the approval — Owner

Issue 22's first item requires explicit approval for the exact candidate. In
[`cutover-candidate.md`](../acceptance/cutover-candidate.md), set:

```markdown
- **Decision:** approved
- **Owner:** Yash Dave
- **Date:** 2026-10-20
```

`tests/contracts/acceptance-contract.test.ts` pins the committed decision, so the same
change moves that expectation from `pending` to `approved`. The audit refuses an approval
with anything unrecorded or unticked, so a green `pnpm run check` is the proof the report is
complete. It ships in the 1.5 pull request.

### 1.2 Leave the build token as it is — decided 2026-10-20

The custom domain is managed in the dashboard and is **not** declared in `wrangler.jsonc`,
so `amorpheuz-portfolio build token` keeps its four account-level permissions and gets no
zone permission.

That is Cloudflare's documented mode for dashboard-managed routing: "To manage routes via
the Cloudflare dashboard only, remove any route and routes keys from your Wrangler
configuration file. Then add `workers_dev = false`." A deploy then needs only Workers
`Editor` access, "as long as the deployment does not add, update, or remove that
connection".

The other way, declaring the domain under `routes`, needs **Zone → Workers Routes → Edit**
on the token. The token editor offers that permission at **Read** only on this token, with
**Edit** disabled, and the only token known to carry it is the Workers Builds template,
which the deployment runbook says not to restore. So the owner chose the dashboard.

**Never add the domain under `routes`** without first giving the token that permission.
Every deploy after that would fail at the domain step.

### 1.3 Create the Missing route header rule — Owner

The header can't come from `_headers`, because a genuine miss matches no path. Doing it now
saves a step during the switch, and adding `noindex` to the Legacy deployment's 404s is
harmless.

**`amorpheuz.dev` → Rules → Overview → Create rule → Response Header Transform Rule**

| Setting | Value |
| --- | --- |
| Rule name | `Missing route crawler protection` |
| If incoming requests match | Custom filter expression: `(http.response.code eq 404 and http.host eq "amorpheuz.dev")` |
| Then | **Set static**, header `X-Robots-Tag`, value `noindex, follow` |

Both conditions are required. A host-only rule would withhold every page from the index.

Check it (this should print `noindex, follow`):

```bash
curl -sI https://amorpheuz.dev/no-such-page | grep -i x-robots-tag
```

### 1.4 Confirm what will be promoted — Agent

Run this after the 1.5 pull request has merged and its Workers Build has deployed. The
custom domain attaches to whatever the Worker is deploying. Confirm that version is
the approved bytes, using the mirror in the [appendix](#a-mirror-and-digest). Mirror the
version preview of the current deployment against a local
`PORTFOLIO_DISCOVERY=production pnpm run generate` of the candidate. It must print
`sha256:44e3bce0…`. Record the version ID; it is the version going live.

Then run the [smoke check](#b-smoke-check) against that version's preview URL. It must end
`SMOKE PASSED`.

### 1.5 Prepare the configuration pull request — Agent

It carries the approval from 1.1 and merges before the switch, then 1.4 runs against the
version it deploys. In `wrangler.jsonc`, only `workers_dev` changes, and a comment records
where the domain lives:

```jsonc
// amorpheuz.dev is a Custom Domain managed in the dashboard, not here: declaring it under
// `routes` makes every deploy need Zone → Workers Routes → Edit, which the build token
// does not hold. See docs/deployment/production-cutover.md.
"workers_dev": false,
"preview_urls": true,
```

Add no `routes` key. Turning the base route off before the switch is safe, because every
check in this guide runs against a version preview URL or the apex. The same pull request:

- records the Custom Domain, the `www` Bulk Redirect and the 404 header rule as dashboard
  configuration in the deployment runbook;
- corrects the runbook's *Legacy deployment boundary* to the Pages project above.

**Don't disable `workers.dev` in the dashboard instead.** `wrangler deploy` applies
`workers_dev` from the configuration on every release, so the next merge would turn the
base route back on.

### 1.6 Freeze `main` — Owner

Once the 1.5 pull request has merged and 1.4 has passed, merge nothing else until 2.3
passes. That way the version going live is the one 1.4 checked. A stray deploy wouldn't detach the domain, because the
configuration has no `routes` for Wrangler to enforce. But it would make the live version
one 1.4 didn't check.

## 2. Cutover

The apex is unreachable between 2.1 and 2.2, which takes about a minute. Have both pages
open before starting.

### 2.1 Detach the apex from Pages — Owner

**`amorpheuz.dev` → DNS → Records**: delete **only** the `CNAME amorpheuz.dev →
amorpheuz-github-io.pages.dev` record. Leave every other record.

Leave the custom domain on the Pages project as it is. It keeps rollback a DNS-only change.

### 2.2 Attach the apex to the Worker — Owner

**Workers & Pages → `amorpheuz-portfolio` → Settings → Domains & Routes → Add → Custom
domain** → `amorpheuz.dev` → **Add domain**.

Cloudflare creates a read-only DNS record for it. If the dashboard refuses because the
hostname belongs to the Pages project, remove `amorpheuz.dev` from **`amorpheuz-github-io`
→ Custom domains** and add it here again. Rollback then also needs that domain re-added
(4.1).

### 2.3 Verify — Agent

Run immediately, in this order:

1. The [smoke check](#b-smoke-check) against `https://amorpheuz.dev`, which also checks the
   crawler headers and the HTTP and `www` redirects. It must end `SMOKE PASSED`.
2. The [mirror](#a-mirror-and-digest) against `https://amorpheuz.dev`. It must print
   `sha256:44e3bce0…`, which proves the apex serves the approved bytes rather than just a
   site that looks right.

If either fails, **roll back now** (4.1), then record what failed in issue 22 before
trying again.

## 3. After cutover

### 3.1 Prove the first release after the switch — Owner, then Agent

The next merge to `main` is the first release since the switch, for example the 3.4 record.
Its Workers Build proves two things:

- a deploy leaves the dashboard-managed Custom Domain attached, without zone permission;
- an accepted merge to `main` deploys at 100% on its own.

Run the smoke check against the apex afterwards, and confirm `amorpheuz.dev` is still listed
under the Worker's **Settings → Domains & Routes**. The base route
`https://amorpheuz-portfolio.amorpheuz.workers.dev` should have stopped answering when 1.5
merged, while version preview URLs keep working.

### 3.2 Re-check after 24 hours — Agent

Run the smoke check and the mirror against `https://amorpheuz.dev` again, and look at the
zone's Analytics for Cloudflare 5xx responses since the switch.

### 3.3 Keep the Legacy deployment for 14 days — Owner

Leave the `amorpheuz-github-io` project, its deployments and its custom domain untouched.
The earliest it may be removed is 14 days after 2.2. Record that date in issue 22, and
remove it in a later change, not this one.

### 3.4 Record it — Agent

Record the cutover time, the live version, the smoke and digest results from 2.3 and 3.2,
and the earliest removal date in the Acceptance report and issue 22. Then close issue 22.
That unblocks [44](../../.scratch/portfolio-foundation/issues/44-make-the-repository-public-and-protect-main.md),
which should follow soon: until `main` is protected, only the local pre-push hook stands
between a push and the live site.

## 4. Rollback

### 4.1 Back to the Legacy deployment

The domain lives only in the dashboard, so this works the same at any point after the
switch. Nothing in the repository needs reverting.

1. **Workers & Pages → `amorpheuz-portfolio` → Settings → Domains & Routes**: remove the
   `amorpheuz.dev` custom domain.
2. **DNS → Records → Add record**: `CNAME`, name `@`, target
   `amorpheuz-github-io.pages.dev`, **Proxied**.
3. If 2.2 needed the Pages custom domain removed, add it back:
   **`amorpheuz-github-io` → Custom domains → Set up a domain** → `amorpheuz.dev`.
4. Check that `curl -s -o /dev/null -w '%{http_code}\n' https://amorpheuz.dev/about/`
   prints `200`. The Legacy deployment serves `/about/` and the new site redirects it.

### 4.2 A bad release after cutover

Fix a Worker problem on the Worker and keep the domain where it is. Roll back to the
preceding version with **Workers & Pages → `amorpheuz-portfolio` → Deployments →
Rollback**, or with `wrangler rollback <version-id>`. A rollback changes only which
version is served, so the Custom Domain stays attached.

## Appendix

### A. Mirror and digest

Fetches every file a local production build of the candidate contains from a live origin,
then digests the copy with the repository's own script. `_redirects` and `_headers` aren't
served, so the copy uses the local ones. The build-meta file is named by each build's
random ID, so the copy takes the origin's own. The digest treats those names and stamps as
equal.

```bash
git switch --detach 32b5f5d4abf34c982e1fb826b6ea4c1a2788c8a5
PORTFOLIO_DISCOVERY=production pnpm run generate
git switch -

ORIGIN=https://amorpheuz.dev        # or a version preview URL
OUT=$(mktemp -d)
cat > "$OUT/mirror.mjs" <<'EOF'
import { readdir, mkdir, writeFile, copyFile } from 'node:fs/promises'
import { join, dirname, relative, sep } from 'node:path'
const [, , local, origin, out] = process.argv
const files = (await readdir(local, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(local, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter(file => !/^_nuxt\/builds\/meta\//.test(file))
for (const file of files) {
  const target = join(out, file)
  await mkdir(dirname(target), { recursive: true })
  if (file === '_redirects' || file === '_headers') { await copyFile(join(local, file), target); continue }
  const path = file === 'index.html' ? '/' : '/' + file.replace(/\.html$/, '')
  const response = await fetch(origin + path, { redirect: 'manual' })
  if (response.status !== 200) throw new Error(`${path} answered ${response.status}`)
  await writeFile(target, Buffer.from(await response.arrayBuffer()))
}
const { id } = await (await fetch(`${origin}/_nuxt/builds/latest.json`)).json()
const meta = await fetch(`${origin}/_nuxt/builds/meta/${id}.json`)
if (meta.status !== 200) throw new Error(`build meta ${id} answered ${meta.status}`)
await mkdir(join(out, '_nuxt/builds/meta'), { recursive: true })
await writeFile(join(out, `_nuxt/builds/meta/${id}.json`), Buffer.from(await meta.arrayBuffer()))
console.log(`mirrored ${files.length + 1} files from ${origin}`)
EOF
node "$OUT/mirror.mjs" .output/public "$ORIGIN" "$OUT/site"
node scripts/generated-output-digest.ts "$OUT/site"
```

### B. Smoke check

Run it with an origin as its only argument; it defaults to `https://amorpheuz.dev`. The
crawler-header and host checks run only against the apex: version previews carry
Cloudflare's own `noindex` on everything, and their redirects are relative to the preview
host.

Against the Legacy deployment it fails on every route the migration changed. That failure
is what tells you which site the apex is serving.

```bash
#!/usr/bin/env bash
H="${1:-https://amorpheuz.dev}"
fail=0
pass() { printf 'ok    %s\n' "$1"; }
bad()  { printf 'FAIL  %s  (%s)\n' "$1" "$2"; fail=1; }
head_of() { curl -s -o /dev/null -D - --max-redirs 0 "$1"; }
status_of() { curl -s -o /dev/null -w '%{http_code}' --max-redirs 0 "$1"; }
header_of() { head_of "$1" | tr -d '\r' | awk -v k="$(echo "$2" | tr 'A-Z' 'a-z')" -F': ' 'tolower($1)==k {print $2}'; }

expect_status() { local s; s=$(status_of "$H$1"); [ "$s" = "$2" ] && pass "$1 -> $2" || bad "$1 -> $2" "got $s"; }
expect_redirect() {
  local s l; s=$(status_of "$1"); l=$(header_of "$1" location)
  [ "$s" = "$2" ] && [ "$l" = "$3" ] && pass "$1 -> $2 $3" || bad "$1 -> $2 $3" "got $s $l"
}
expect_robots() {
  local v; v=$(header_of "$H$1" x-robots-tag)
  [ "$v" = "$2" ] && pass "$1 x-robots-tag '${2:-none}'" || bad "$1 x-robots-tag '${2:-none}'" "got '${v:-none}'"
}

# Canonical pages and documents
for p in / /about /uses /projects /posts /projects/intelligent-donor /posts/dev-notes-hacktoberfest-week-2-3; do expect_status "$p" 200; done
expect_status /resume.pdf 200
expect_status /resume.md 200
[ "$(header_of "$H/resume.pdf" content-type)" = "application/pdf" ] && pass "/resume.pdf is a PDF" || bad "/resume.pdf is a PDF" "$(header_of "$H/resume.pdf" content-type)"
header_of "$H/resume.pdf" link | grep -q '<https://amorpheuz.dev/resume.pdf>; rel="canonical"' && pass "/resume.pdf canonical Link" || bad "/resume.pdf canonical Link" "missing"

# Legacy aliases: one permanent hop, relative Location
expect_redirect "$H/about/" 308 /about
expect_redirect "$H/documents/YashDave.pdf" 308 /resume.pdf
expect_redirect "$H/documents/YashDave.txt" 308 /resume.md
expect_redirect "$H/resume" 308 /resume.pdf
expect_redirect "$H/posts/2019/10/dev-notes-hacktoberfest-week-2-3/" 308 /posts/dev-notes-hacktoberfest-week-2-3

# Missing route
expect_status /no-such-page 404
expect_status /Resume.pdf 404

# Discovery
curl -s "$H/robots.txt" | grep -qx 'Allow: /' && pass "robots.txt allows crawling" || bad "robots.txt allows crawling" "not the production policy"
curl -s "$H/robots.txt" | grep -qx 'Sitemap: https://amorpheuz.dev/sitemap.xml' && pass "robots.txt names the sitemap" || bad "robots.txt names the sitemap" "missing"
expect_status /sitemap.xml 200
curl -s "$H/about" | grep -q '<link rel="canonical" href="https://amorpheuz.dev/about">' && pass "/about canonical tag" || bad "/about canonical tag" "missing"

if [ "$H" = "https://amorpheuz.dev" ]; then
  # Crawler headers: none on pages, noindex on the Markdown resume and on a miss
  expect_robots / ""
  expect_robots /about ""
  expect_robots /resume.pdf ""
  expect_robots /resume.md "noindex"
  expect_robots /no-such-page "noindex, follow"

  # Host normalisation
  expect_redirect "http://amorpheuz.dev/about?ref=x" 301 "https://amorpheuz.dev/about?ref=x"
  expect_redirect "https://www.amorpheuz.dev/about?ref=x" 308 "https://amorpheuz.dev/about?ref=x"
  expect_redirect "http://www.amorpheuz.dev/" 308 "https://amorpheuz.dev/"
fi

[ $fail = 0 ] && echo "SMOKE PASSED ($H)" || { echo "SMOKE FAILED ($H)"; exit 1; }
```
