# Cloudflare Deployment for a Fully Prerendered Nuxt 4 Site

Research date: 2026-08-17

## Conclusion

Use **Cloudflare Workers Static Assets**, not a new Pages project. Cloudflare's current Nuxt guide deploys Nuxt to Workers with Workers Assets, Workers now supports static sites directly, and Nitro calls the Workers Module preset the new recommended Cloudflare preset while retaining Pages for specific legacy features. For this fully prerendered portfolio, omit a Worker entry point and deploy only `.output/public`; this avoids shipping an unnecessary Nuxt server runtime.[^cloudflare-nuxt][^workers-static][^nitro-cloudflare]

The recommended baseline is:

- Build with `pnpm nuxt generate` (normally exposed as `pnpm generate`) so Nuxt crawls and prerenders the site.[^nuxt-prerender]
- Deploy `.output/public`, the documented static output directory.[^nuxt-prerender]
- Commit an explicit `wrangler.jsonc` rather than relying on deployment-time autoconfiguration. Wrangler autoconfiguration recognizes Nuxt, but its Nuxt default creates `.output/server/index.mjs` with the `cloudflare` preset and `nodejs_compat`, which is appropriate for a runtime Nuxt Worker, not necessary for an asset-only generated site.[^cloudflare-nuxt][^wrangler-autoconfig]
- Connect GitHub to **Workers Builds**. Use build command `pnpm generate`, production deploy command `pnpm wrangler deploy`, and the default non-production command `pnpm wrangler versions upload` for branch versions and preview URLs.[^workers-builds-config]

## Recommended Contract

### Build and output

`nuxt generate` is equivalent to a prerender build: it starts Nitro's crawler, begins with `/`, non-dynamic pages, and explicitly configured routes, follows discovered links, and writes HTML plus payloads into `.output/public`.[^nuxt-prerender] Every required route must therefore be one of:

- A non-dynamic page Nuxt discovers automatically.
- Linked from a crawled page.
- Explicitly included through `nitro.prerender.routes`, route rules, `prerenderRoutes`, or the `prerender:routes` hook.[^nuxt-prerender]

Use `nuxt generate`, not the repository's current `nuxt build`, for the final deployment contract. `nuxt build` defaults to server output unless a preset or prerender mode changes it, while `nuxt generate` is the explicit static-hosting command.[^nuxt-deployment][^nuxt-prerender]

### Wrangler configuration

An asset-only configuration is sufficient:

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "portfolio-v2",
  "compatibility_date": "2026-08-17",
  "preview_urls": true,
  "assets": {
    "directory": "./.output/public",
    "not_found_handling": "404-page",
    "html_handling": "auto-trailing-slash"
  }
}
```

Do not set `main`, an assets binding, `run_worker_first`, or `nodejs_compat` unless runtime Worker code is later introduced. With no Worker script, unmatched files otherwise return 404; `not_found_handling: "404-page"` serves the nearest generated `404.html` with an actual `404 Not Found` status. `html_handling` already defaults to `auto-trailing-slash`, but declaring it makes the URL behavior reviewable.[^workers-static][^workers-ssg]

Set the compatibility date to the current date when deployment configuration is adopted, test it, and update it deliberately over time. The example date above is the research date, not a permanent value. The repository's Nuxt `compatibilityDate` and Wrangler's `compatibility_date` configure different systems and should not be assumed to substitute for each other.

If a runtime Nuxt Worker is introduced later, revisit the contract: Cloudflare's Nuxt autoconfiguration uses `main: .output/server/index.mjs`, `assets.directory: .output/public`, Nitro preset `cloudflare`, and Node compatibility. For Workers compatibility dates before `2026-08-04`, `nodejs_compat` must be set explicitly; dates on or after `2026-08-04` enable the current Node compatibility behavior by default.[^cloudflare-nuxt][^workers-node]

### Git integration and previews

Prefer Workers Builds connected directly to GitHub over a separate GitHub Actions deployment workflow unless organizational policy requires CI-owned credentials or deployment gates. Workers Builds runs an optional build command followed by `wrangler deploy` on the production branch. On enabled non-production branches it replaces that with `wrangler versions upload`, creating a version without promoting it and exposing a versioned preview URL.[^workers-builds][^workers-builds-config]

Recommended settings:

| Setting | Value |
| --- | --- |
| Production branch | Repository default branch (expected `main`) |
| Build command | `pnpm generate` |
| Deploy command | `pnpm wrangler deploy` |
| Non-production deploy command | `pnpm wrangler versions upload` |
| Root directory | Repository root |

Build-time environment variables are scoped to a build **trigger**, not to the Worker. A Worker has up to two triggers — one that runs on the production branch and one that runs on every other branch — and each carries its own `environment_variables`, so production and non-production builds can be given different values for the same variable. The Builds API sets them per trigger at `PATCH /builds/triggers/{trigger_uuid}/environment_variables`. The dashboard is documented only as a single **Build variables and secrets** section under **Settings** > **Build**, with no stated per-trigger split; it splits the deploy command into production and non-production forms but not the build command.[^workers-builds-api][^workers-builds-config]

Pin Wrangler as a development dependency so Workers Builds uses the repository's reviewed version. Framework autoconfiguration requires Wrangler `4.68.0` or newer, but explicit configuration avoids depending on autoconfiguration.[^wrangler-autoconfig][^workers-builds-config]

Workers preview URLs are version-oriented, not Pages' native per-branch aliases: every uploaded version gets a URL such as `<version>-<worker>.<subdomain>.workers.dev`. A stable branch-like alias can be requested with `wrangler versions upload --preview-alias <alias>`, but Workers Builds' default command only provides the version URL. Preview URLs are public unless protected by Cloudflare Access and cannot use the production custom domain.[^workers-previews]

Pages remains functional and has especially polished branch aliases and pull-request integration, but those conveniences do not outweigh the platform direction for a new deployment. Pages Git projects also cannot later switch project type to Direct Upload without creating a new project.[^pages-git][^pages-upload]

### Custom domain

Attach the production hostname as a Workers **Custom Domain**, either in the dashboard or in Wrangler:

```jsonc
{
  "routes": [
    { "pattern": "example.com", "custom_domain": true }
  ]
}
```

The hostname must be in an active Cloudflare zone and cannot already have a CNAME. Cloudflare creates the DNS record and certificate. A Custom Domain matches one exact hostname, so `www.example.com` and `example.com` are separate. Choose one canonical host, attach that host to the Worker, and redirect the other with a Cloudflare Redirect Rule plus a proxied placeholder DNS record.[^workers-domains]

Whether the canonical host is apex or `www`, and the actual production domain, remain product decisions rather than deployment facts.

### Redirects and status codes

Place path redirects in `public/_redirects`; Nuxt copies public assets into `.output/public`, where Workers parses the file. Use an explicit permanent status such as `301` or `308` for settled legacy URLs. Workers supports `301`, `302`, `303`, `307`, and `308`; omission defaults to `302`. Rules are ordered, static rules should precede dynamic rules, and limits are 2,000 static plus 100 dynamic redirects.[^workers-redirects]

Use Cloudflare Redirect Rules or Bulk Redirects for hostname redirects, conditions, or inventories beyond `_redirects` limits. `_redirects` does not support domain-level rules, country/cookie matching, query-parameter matching, or arbitrary status rewrites.[^workers-redirects][^workers-domains]

Do not configure SPA fallback behavior for this fully prerendered site. `not_found_handling: "single-page-application"` would return `index.html` with `200 OK` for missing routes, masking genuine 404s. `404-page` preserves the required status. Nuxt generation emits `404.html`; enable `experimental.prerenderErrorPages` if a fully rendered custom `error.vue` is needed in that file.[^workers-static][^workers-ssg][^nuxt-deployment]

### Verified static-asset delivery behavior

Directly probed against `wrangler dev` 4.123.0 with this repository's generated output while implementing **17 — Preserve Public Routes and Published Resume Behavior**. These are observations of the local emulator, not of the production edge; a real preview deployment is still the confirming evidence.

| Behavior | Verified result |
| --- | --- |
| `_redirects` status support | `301`, `302`, `303`, `307`, `308` only. A `404` status is **rejected** — wrangler logs `Found N invalid redirect rules` and silently drops the line. There is no way to return a genuine 404 from `_redirects`. |
| `_redirects` precedence | An explicit rule wins over `html_handling`, so declared aliases keep their own status and destination. |
| `_redirects` query strings | Preserved automatically onto the destination; do not restate them in the rule. |
| `html_handling: drop-trailing-slash` | Normalizes on its own with **`307`**, not `308`. Any alias that must be permanent needs an explicit `_redirects` rule. |
| `/index.html`, `/about.html` | `307` to the extensionless form — incidental normalization, not a declared alias. |
| `not_found_handling: "404-page"` | Serves the root `404.html` with a real `404` for misses, **and** leaves it addressable: `/404` returns `200`, `/404.html` and `/404/` `307` to it. Nitro's `200.html` behaves the same. |
| `_headers` path rules | Applied on the **request** path. A genuine miss therefore receives no `_headers` rule, because the requested path matched nothing — only the served document's own metadata protects it. |
| `_headers` host rules | Supported, and they do filter. Rules must be relative or **`https://`**; an `http://` rule is rejected as invalid. The Pages-style wildcard subdomain placeholder works, e.g. `https://:version.workers.dev/*`. |
| `_headers` host placeholder depth | A placeholder matches **exactly one** label. `https://:worker.:account.workers.dev/*` fires for `worker.account.workers.dev` and `version-worker.account.workers.dev`, and does **not** fire for `account.workers.dev`; cover both shapes if both must be matched. |
| `_headers` host rules on a miss | A host rule **does** apply to a genuine 404 — verified as `x-robots-tag` on a miss under a matching `Host` header. Only the *path* half of a rule fails to match a miss, so host-scoped protection reaches missing URLs while path-scoped protection cannot. |
| Testing host rules locally | A host rule fires in `wrangler dev` when the request carries a matching `Host` header, even though the local listener is plain HTTP: `curl -H "Host: anything.workers.dev" http://127.0.0.1:8787/`. |
| Media types | `.pdf` → `application/pdf`; `.md` → `text/markdown; charset=utf-8`. Both automatic; no `_headers` entry required. |
| Caching | Non-fingerprinted assets return an `etag` with no `immutable` directive, which is the normal revalidation behavior. |
| Case sensitivity | Paths are case-sensitive. `/About`, `/PROJECTS`, and `/Documents/YashDave.pdf` all `404` rather than normalizing. |
| Added slash on a file URL | `/resume.pdf/` and `/documents/YashDave.pdf/` `404` directly, with no redirect. |

The practical consequence for later slices: crawler protection that must apply to **missing** URLs cannot come from a path rule in `_headers`, while protection scoped to a **preview hostname** can — including on those missing URLs. Protecting a miss on the *canonical* hostname still needs either the served document's own metadata or a hosted Cloudflare response-header rule, because no static path rule can distinguish a miss from a hit on that host.

### Verified `_headers` path-rule matching and precedence

Probed the same way while implementing **41 — Cache Hashed Nuxt Assets Immutably**, against a purpose-built asset fixture so each rule shape could be varied independently. As above, these are observations of the local emulator rather than of the production edge; a real preview deployment is still the confirming evidence.

| Behavior | Verified result |
| --- | --- |
| `_headers` **path** placeholder depth | A `:name` path segment matches **exactly one** label, exactly as a host placeholder does. `/_nuxt/:file` fires for `/_nuxt/AbC123hash.js` and `/_nuxt/StyleH4sh.css`, and does **not** fire for `/_nuxt/builds/latest.json` or `/_nuxt/builds/meta/<uuid>.json`. A placeholder is therefore a way to *exclude* a subtree, not merely to name one. |
| Placeholder at depth | A deeper placeholder fires normally at its own depth: `/_nuxt/builds/meta/:file` **does** match `/_nuxt/builds/meta/<uuid>.json` and cannot reach `/_nuxt/builds/latest.json` one level above it. Two sibling paths can therefore take different directives without either rule overlapping the other. |
| `_headers` wildcard depth | `/_nuxt/*` **does** descend, firing on every nested path including `builds/meta/<uuid>.json`. |
| Overlapping rules | Rules do **not** override; every matching rule applies and same-named headers are **merged**. A `/_nuxt/*` rule and a `/_nuxt/builds/latest.json` rule together produce `Cache-Control: public, max-age=31536000, immutable, public, max-age=0, must-revalidate` and two `X-Order` lines. |
| Overlapping-rule order | Irrelevant to precedence. Reversing the two rules in the file reverses only the order of the merged values; the specific rule never wins. |
| `! Header-Name` unset | Supported, and it does remove the header — but *completely*. `! Cache-Control` on a path also covered by a wildcard leaves the response with **no** `Cache-Control` at all, handing the file to heuristic freshness rather than restoring the default `public, max-age=0, must-revalidate`. |
| Default `Cache-Control` | `public, max-age=0, must-revalidate` on every asset with no matching rule, fingerprinted or not. Cloudflare does **not** infer immutability from a hashed filename. |
| Default `Cache-Control` reach | The same default, and an `etag`, on **every** other family a build writes: `/_ipx/` derivatives, `/images/`, `favicon.ico`, `/__nuxt_content/*/sql_dump.txt`, every `_payload.json`, the generated documents, both Published resume paths, and `robots.txt`/`sitemap.xml`. Measured while implementing **42 — Settle the Cache Policy for Every Remaining Generated Path**. |
| `_headers` and `_redirects` themselves | Consumed as configuration and **never served**. `/_headers` and `/_redirects` each answer `404` with the Missing route document, so neither file is readable at its own path. |

The consequence for the delivery contract: because matching rules merge and cannot be overridden, a header applied by a wildcard can never be taken back off a single file beneath it. Any path that must keep a different directive has to be *unreachable* by the pattern rather than corrected after it — which the one-label placeholder makes possible. This is why `/_nuxt/` immutability is expressed as `/_nuxt/:file` plus `/_nuxt/builds/meta/:file` rather than as `/_nuxt/*` with an exception: `/_nuxt/builds/latest.json`, the pointer clients read to notice a new deployment, is left with no rule at all.

The consequence for everything else a build writes: because the default already forces revalidation, a family whose URL survives a change to its bytes needs no rule, and adding one would only create a directive to maintain in step with Cloudflare's. That covers every family but `/_nuxt/`. `/_ipx/` is the one worth naming, because it is the one that looks cacheable: its URLs encode transform modifiers over the *original* path — `s_1024x1024`, `w_2`, and a bare `_` for none — so a replaced source image reuses every derivative URL it already had, and any freshness lifetime given to them is a window in which the old photograph keeps being served at every width the page requests.

### Node and compatibility requirements

Nuxt 4 requires Node.js `22.x` or newer and recommends an active LTS, even-numbered release.[^nuxt-install] Pin Node in the repository (for example `.node-version`) and use the same major locally and in CI. If Nuxt Content uses native SQLite while generating, it specifically requires Node `22.5.0` or newer.[^content-install][^content-config]

An asset-only deployment has no Node runtime requirement at the edge. Wrangler still requires `compatibility_date`, but `nodejs_compat` is irrelevant without Worker code. If server code is added, use a current compatibility date and reevaluate runtime API support rather than assuming a full Node process is available.[^workers-node]

### Nuxt Content constraints

Nuxt Content reads and parses content at build time and stores and queries it through SQLite by default.[^content-config] For this static architecture:

- Query all content needed by each page while that route is prerendered. Nuxt captures `useAsyncData`/`useFetch` data into route payload files for client navigation; static payloads remain unchanged until the next build.[^nuxt-prerender]
- Ensure every content-derived dynamic route is linked or explicitly added to prerendering. Content files do not by themselves guarantee Nitro's crawler discovers every route.[^nuxt-prerender]
- Treat content changes as deployment-triggering changes. There is no production content database and no runtime content refresh in an asset-only Worker.
- The SQLite connector is a **build environment** concern only. `better-sqlite3` is documented to work in Cloudflare CI; with pnpm 10+, its native build script must be explicitly allowed. Alternatively, Node `22.5+` can use Content's experimental native SQLite connector without an extra package.[^content-install][^content-config]
- Do not configure D1 merely because the target is Cloudflare. Content's D1 adapter is needed when content queries execute in a runtime Worker. A fully prerendered deployment should eliminate those runtime queries instead.[^content-config]
- If some route cannot be fully prerendered and must query Nuxt Content at request time, this is no longer an asset-only deployment. That decision requires a Nuxt Worker entry point, the Cloudflare Nitro preset, a D1 binding, and renewed runtime/compatibility review.[^content-config][^cloudflare-nuxt]

## Newly Exposed Decisions

1. Choose the canonical production hostname (apex or `www`) and the redirect status for the alternate hostname.
2. Define the final trailing-slash URL policy before locking `assets.html_handling`; `auto-trailing-slash` follows generated file shape, while `force-trailing-slash` or `drop-trailing-slash` enforce one policy.
3. Decide whether immutable version preview URLs are enough or whether pull requests require stable branch aliases. Stable aliases need a customized non-production command and safe branch-name normalization.
4. Decide whether Workers Builds alone is the deployment authority or whether the existing GitHub Actions checks must gate deployment. Avoid two workflows deploying the same production Worker.
5. Choose the Nuxt Content build connector and pin the build Node version. Native SQLite reduces native dependency setup but is documented as experimental; `better-sqlite3` requires pnpm build-script approval.
6. Confirm that every content route is statically enumerable. Any requirement for post-build content updates or runtime content queries changes the architecture to a Worker plus D1.

## Sources

[^cloudflare-nuxt]: Cloudflare, “Nuxt”: https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/nuxt/
[^workers-static]: Cloudflare, “Static Assets”: https://developers.cloudflare.com/workers/static-assets/
[^nitro-cloudflare]: Nitro, “Cloudflare”: https://nitro.build/deploy/providers/cloudflare
[^nuxt-prerender]: Nuxt, “Prerendering”: https://nuxt.com/docs/4.x/getting-started/prerendering
[^nuxt-deployment]: Nuxt, “Deployment”: https://nuxt.com/docs/4.x/getting-started/deployment
[^wrangler-autoconfig]: Cloudflare, “Deploy an existing project”: https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/
[^workers-ssg]: Cloudflare, “Static Site Generation (SSG) and custom 404 pages”: https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/
[^workers-builds]: Cloudflare, “Builds”: https://developers.cloudflare.com/workers/ci-cd/builds/
[^workers-builds-config]: Cloudflare, “Workers Builds configuration”: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
[^workers-builds-api]: Cloudflare, “Workers Builds API reference”: https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#manage-build-environment-variables
[^workers-previews]: Cloudflare, “Preview URLs”: https://developers.cloudflare.com/workers/configuration/previews/
[^pages-git]: Cloudflare, “Pages Git integration”: https://developers.cloudflare.com/pages/get-started/git-integration/
[^pages-upload]: Cloudflare, “Pages Direct Upload”: https://developers.cloudflare.com/pages/get-started/direct-upload/
[^workers-domains]: Cloudflare, “Workers Custom Domains”: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
[^workers-redirects]: Cloudflare, “Workers Static Assets redirects”: https://developers.cloudflare.com/workers/static-assets/redirects/
[^workers-node]: Cloudflare, “Node.js compatibility”: https://developers.cloudflare.com/workers/runtime-apis/nodejs/
[^nuxt-install]: Nuxt, “Installation”: https://nuxt.com/docs/4.x/getting-started/installation
[^content-install]: Nuxt Content, “Installation”: https://content.nuxt.com/docs/getting-started/installation
[^content-config]: Nuxt Content, “Configuration”: https://content.nuxt.com/docs/getting-started/configuration
