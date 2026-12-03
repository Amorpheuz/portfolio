# Historical Portfolio Route Behavior

Research date: 2026-08-17

Scope: the current public behavior of `https://amorpheuz.dev`, raw archived HTTP responses, the historical Gatsby source and generated deployment artifacts in `Amorpheuz/amorpheuz.github.io`, and the exact published routing packages locked by that repository.

## Executive Conclusion

The source-generated HTML canonical contract, and the currently published contract, is a **case-preserving, trailing-slash Gatsby contract**. Historical runtime behavior had one important inconsistency: on 2020-10-24, the Netlify deployment redirected each mixed-case post URL to a lowercase dated URL, served the lowercase URL with `200`, and then emitted an HTML canonical pointing back to the mixed-case URL.[^cc-2020-case]

- Page canonicals are `/`, `/about/`, `/uses/`, `/projects/`, and `/posts/`.
- Project canonicals are `/projects/<lowercase-source-filename>/`.
- Post canonicals retain the source directory date and filename verbatim: `/posts/YYYY/MM/<case-preserved-filename>/`. The `DEV` segment in the September 2019 post and `Identify` in the August 2020 post are uppercase exactly as written.
- A direct GET of every non-root HTML route without its terminal slash currently returns `308 Permanent Redirect` to the slash form. The slash form returns `200 OK` and emits an HTML canonical equal to that slash URL.
- The two resume assets are case-sensitive file URLs, `/documents/YashDave.pdf` and `/documents/YashDave.txt`. Each returns `200 OK` without a trailing slash; an added slash or changed casing returns `404`. Neither currently emits an HTTP `Link` canonical header. Archived 2020 Netlify responses verify that both files historically did emit the canonical `Link` headers configured in `netlify.toml`.[^cc-2020-docs]
- All 18 authored HTML routes—five pages, six projects, and seven posts—appear verbatim in the live sitemap. The documents, 404 pages, and the theme's dummy page do not.
- All tested undated post forms return `404`. The lowercase dated forms of the two mixed-case post slugs also return `404` now, but they are verified historical aliases: archived Netlify responses served both with `200` after `301` redirects from the mixed-case paths.[^cc-2020-case]

The later URL-contract decision therefore must account for seven dated post routes, including both the mixed-case canonical spellings and the two verified lowercase historical aliases, and for old trailing-slash canonicals if the modern scheme drops the slash. It should not mistake the desired undated, lowercase post URLs for existing public routes.

Confidence is **verified** for current statuses, redirect destinations, HTML canonicals, live sitemap membership, and route casing. The exact route construction is also verified from the locked package source and a committed generated deployment. Common Crawl WARC records verify the October 2020 Netlify case-normalization chains and resume canonical headers. Historical slashless behavior, other possible aliases, and the exact transition date from Netlify's lowercase redirects to today's case-sensitive behavior remain unresolved.

## Method and Confidence Labels

All status probes were read-only GET requests made without following redirects unless a chain is explicitly described. Successful HTML responses were accepted as real routes only when the body title/content, HTML canonical, final URL, and sitemap or generated-artifact evidence agreed. A synthetic missing path was used to fingerprint the actual Gatsby 404 body.

- **Verified**: directly observed live, present in a committed generated artifact, captured in a raw historical response record, or mechanically determined from the exact locked implementation.
- **Strong inference**: multiple primary artifacts agree, but no historical response capture establishes the runtime result.
- **Unknown**: the available evidence does not establish the fact.

## Complete Verified Route Table

In the table, “no slash” means the same HTML path with its final `/` removed. Root is the one exception. “Sitemap: yes” means the exact URL, including casing and slash, appears in the live `sitemap.xml`.[^live-sitemap]

| Content | Exact published path | Date/case behavior | Exact-path GET | Variant GET | Emitted canonical | Sitemap / historical evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Home | `/` | N/A | `200` | N/A | `https://amorpheuz.dev/` | Sitemap: yes; generated `index.html` |
| About | `/about/` | lowercase | `200` | no slash: `308` → `/about/` | `https://amorpheuz.dev/about/` | Sitemap: yes; generated `about/index.html` |
| Uses | `/uses/` | lowercase | `200` | no slash: `308` → `/uses/` | `https://amorpheuz.dev/uses/` | Sitemap: yes; source added 2020-06-30 |
| Projects index | `/projects/` | lowercase | `200` | no slash: `308` → `/projects/` | `https://amorpheuz.dev/projects/` | Sitemap: yes; generated `projects/index.html` |
| Posts index | `/posts/` | lowercase | `200` | no slash: `308` → `/posts/` | `https://amorpheuz.dev/posts/` | Sitemap: yes; generated `posts/index.html` |
| The Intelligent Donor | `/projects/intelligent-donor/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| University Admission System | `/projects/admission-system/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| GadgetCMS | `/projects/gadget-cms/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| The Onion Rooting | `/projects/onion-rooting/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| Commiticons | `/projects/commiticons/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; source added 2020-08-21 |
| Furmiliar | `/projects/furmiliar/` | source filename preserved; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; source added 2021-06-13 |
| Setting up DEV on Manjaro | `/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest/` | dated; uppercase `DEV` preserved | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| Hacktoberfest week 1 | `/posts/2019/10/dev-notes-hacktoberfest-week-1/` | dated; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| Adding the DEV badge | `/posts/2019/10/adding-dev-badge-to-github-starter/` | dated; lowercase filename despite title spelling | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| Hacktoberfest weeks 2–3 | `/posts/2019/10/dev-notes-hacktoberfest-week-2-3/` | dated; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| Portfolio announcement | `/posts/2020/05/i-have-a-portfolio-now/` | dated; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; generated detail artifact |
| WSL2 setup | `/posts/2020/06/wsl2-setup-dev-to-with-linux-but-on-windows/` | dated; lowercase | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; source added 2020-06-17 |
| Commiticons post | `/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions/` | dated; uppercase `Identify` preserved | `200` | no slash: `308` → slash form | same exact absolute URL | Sitemap: yes; source added 2020-08-21 |
| PDF resume | `/documents/YashDave.pdf` | case-sensitive `YashDave.pdf`; file URL has no slash | `200`, `application/pdf` | added slash: `404`; lowercase filename or `Documents`: `404` | none currently; canonical `Link` verified in 2020 | Sitemap: no; source asset added 2020-05-28 |
| Text resume | `/documents/YashDave.txt` | case-sensitive `YashDave.txt`; file URL has no slash | `200`, `text/plain` | added slash: `404`; lowercase filename or `Documents`: `404` | none currently; canonical `Link` verified in 2020 | Sitemap: no; source asset added 2020-05-28 |

The table describes current direct responses. The generated-artifact statements refer to deployment commit `8cfb56d`, which contains the exact `index.html` and Gatsby page-data paths for the routes then present.[^generated-build] Uses, WSL2, Commiticons, and Furmiliar were added later in the stable-source history; their current publication and sitemap membership are directly verified.[^source-tree] The two historically lowercase Netlify aliases are documented separately below because they no longer work today.

## Why These Paths Were Generated

The repository locks `@pauliescanlon/gatsby-theme-terminal` to `0.0.30`, `@pauliescanlon/gatsby-mdx-routes` to `0.0.10`, and `gatsby-source-filesystem` to `2.3.33`.[^package-lock]

The exact theme implementation:

1. calls Gatsby's `createFilePath` for every source MDX file;
2. prefixes the result with the matched source directory (`posts` or `projects`);
3. creates a page at `node.fields.slug`.[^theme-package]

The locked Gatsby helper parses the relative source path without lowercasing it and defaults `trailingSlash` to `true`.[^filesystem-package] Therefore a file such as `src/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions.mdx` mechanically becomes `/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions/`. Static pages use the companion MDX-routes package, which also derives slugs with `createFilePath` from `src/pages`.[^routes-package]

This source-level result is independently corroborated by the committed generated directory tree and by the current live URLs, canonicals, and sitemap. Git history contains no rename of either mixed-case post filename.

## Variant and Redirect Test Results

### Trailing slashes

- **Verified:** every existing non-root HTML page, project, and post without its terminal slash returns `308` with a relative `Location` equal to the slash form. The destination returns `200` and self-canonicalizes.
- **Verified:** the resume URLs follow file semantics instead: the exact no-slash filename returns `200`, while appending `/` returns `404` with no redirect.
- **Verified:** an arbitrary missing path returns `404`; neither adding nor removing a slash creates a redirect for a nonexistent route.

### Dated versus undated posts

Both slash forms were tested for all seven desired undated post paths. Every one returns `404` and no redirect:

```text
/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest[/]
/posts/dev-notes-hacktoberfest-week-1[/]
/posts/adding-dev-badge-to-github-starter[/]
/posts/dev-notes-hacktoberfest-week-2-3[/]
/posts/i-have-a-portfolio-now[/]
/posts/wsl2-setup-dev-to-with-linux-but-on-windows[/]
/posts/commiticons-identify-commits-with-avatars-via-actions[/]
```

The original-case undated forms of the two mixed-case posts were also tested and return `404`:

```text
/posts/setting-up-DEV-on-manjaro-linux-for-hacktoberfest[/]
/posts/commiticons-Identify-commits-with-avatars-via-actions[/]
```

Thus the date directories are not optional in the current deployment.

### Casing

- **Verified:** lowercasing `DEV` in the dated September 2019 path returns `404`, with or without a trailing slash.
- **Verified:** lowercasing `Identify` in the dated August 2020 path returns `404`, with or without a trailing slash.
- **Verified representative probes:** `/About`, `/About/`, `/PROJECTS`, `/PROJECTS/`, `/projects/Intelligent-Donor[/]`, and `/projects/Gadget-CMS[/]` all return `404` rather than normalizing case.
- **Verified:** `/documents/yashdave.pdf`, `/documents/yashdave.txt`, and either filename under `/Documents/` return `404`.

The platform is therefore observably case-sensitive. The source-derived mixed casing is URL-significant, not cosmetic.

That conclusion applies to the **current** deployment. Raw Common Crawl response records establish different historical Netlify behavior on 2020-10-24:[^cc-2020-case]

| Historical request | Response | Destination / canonical result |
| --- | --- | --- |
| `/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest/` | `301` | `Location: /posts/2019/09/setting-up-dev-on-manjaro-linux-for-hacktoberfest/` |
| `/posts/2019/09/setting-up-dev-on-manjaro-linux-for-hacktoberfest/` | `200` | HTML canonical still pointed to the mixed-case `DEV` URL |
| `/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions/` | `301` | `Location: /posts/2020/08/commiticons-identify-commits-with-avatars-via-actions/` |
| `/posts/2020/08/commiticons-identify-commits-with-avatars-via-actions/` | `200` | HTML canonical still pointed to the mixed-case `Identify` URL |

The archived `301` responses identify `Server: Netlify`. This was an internally inconsistent historical contract: the runtime normalized to lowercase while the generated canonical, Open Graph URL, Twitter URL, sitemap/source path, and page-data path preserved case. Later Common Crawl records directly captured the mixed-case Commiticons URL with `200` in December 2022 and the mixed-case Manjaro URL with `200` in December 2023.[^cc-later-case] The exact changeover and whether both cases coexisted during that interval are unknown. Historical slashless behavior was not captured.

### Scheme and host

- `http://amorpheuz.dev/<path>` currently returns `301` to `https://amorpheuz.dev/<same-path>`.
- `https://www.amorpheuz.dev/<path>` currently returns `308` to `https://amorpheuz.dev/<same-path>`.
- `https://amorpheuz.github.io/` and `/about/` currently return `404` with no redirect. The old GitHub Pages host is not a functioning alias today.

These host checks are verified snapshots, but hostname policy belongs to the later URL-contract/deployment decision.

## Sitemap, Robots, Canonical, and 404 Findings

### Sitemap

`https://amorpheuz.dev/sitemap.xml` returns `200` as XML and lists exactly the 18 authored HTML routes in the table: five pages, six projects, and seven posts.[^live-sitemap] Every entry uses the apex HTTPS host, exact source casing, date-bearing post path, and trailing slash. It contains no document, 404, development-404, or dummy-page URL.

The source config excludes `/404`, `/404.html`, `/dev-404-page/`, and `/dummy-page/` from sitemap generation.[^gatsby-config]

### Robots

`https://amorpheuz.dev/robots.txt` returns `200` and currently emits:[^live-robots]

```text
User-agent: *
Allow: /
Disallow: /404
Disallow: /dummy-page/
Sitemap: https://amorpheuz.dev/sitemap.xml
Host: https://amorpheuz.dev
```

This agrees with the repository's Gatsby robots configuration. `robots.txt/` returns `404`, as does `sitemap.xml/`.

### Canonicals

- Every verified `200` HTML content route emits `<link rel="canonical">` with the exact apex HTTPS, case-preserved, trailing-slash URL. Its `og:url` and `twitter:url` values agree.
- Slashless HTML requests redirect before serving HTML, so they do not expose a competing canonical document.
- The archived lowercase 2020 post responses still emitted the mixed-case canonical URLs, confirming that lowercase was a serving alias rather than the declared canonical.[^cc-2020-case]
- The PDF and text documents currently have no HTML metadata and no HTTP `Link` canonical response header. Repository commit history and current `netlify.toml` configure `Link: <https://amorpheuz.dev/documents/YashDave.*>; rel="canonical"` for both documents, and raw October 2020 Netlify responses verify that those headers were delivered then. The current Cloudflare responses do not contain them.[^netlify-config][^cc-2020-docs]

### 404 behavior

The current missing-content behavior is a real HTTP 404, not a successful Cloudflare fallback:

| Request | Initial response | Destination/body | Canonical in body |
| --- | --- | --- | --- |
| Synthetic missing path | `404` | Gatsby theme text `404 page not found` | `https://amorpheuz.dev/404.html` |
| `/dev-404-page` or `/dev-404-page/` | `404` | same Gatsby `404.html` body | `https://amorpheuz.dev/404.html` |
| `/404.html` | `308` → `/404` | final `200` | `https://amorpheuz.dev/404.html` |
| `/404` | `200` | byte-identical to the synthetic missing route's body | `https://amorpheuz.dev/404.html` |
| `/404/` | `200` | separately generated Gatsby 404 route | `https://amorpheuz.dev/404/` |

The two `200` 404-document URLs are implementation artifacts and are excluded from the sitemap; they must not be interpreted as normal content routes. The generated GitHub deployment also contains both `404.html` and `404/index.html`, explaining why two concrete artifacts exist.[^generated-build]

The theme's `/dummy-page/` is another incidental generated route: it returns `200`, emits a `/dummy-page/` canonical, is disallowed by robots, and is absent from the sitemap. `/dummy-page` returns `308` to it. It is not one of the 18 authored migration documents.

## Historical Publishing Evidence

### Source and generated-route timeline

- The source repository began with the Home and About pages in March 2020; the Projects and Posts indexes appeared in May 2020. The initial four project files, first four historical posts, portfolio announcement, and both resume files were added during May–early June 2020.[^source-history]
- A GitHub Actions workflow published the `stable` branch through a Gatsby-to-GitHub-Pages action. Deployment commit `8cfb56d` contains concrete HTML and page-data artifacts at the dated, case-preserved, trailing-slash directory paths for the routes then present.[^workflow-history][^generated-build]
- On 2020-06-08, source commit `ec66e6a` changed `siteUrl` from `https://amorpheuz.github.io` to `https://amorpheuz.dev`.[^domain-change]
- The GitHub Pages publishing workflow was then removed. Master commit `c64199e` replaced the previously generated HTML route files with documents containing a three-second HTML meta refresh and a canonical pointing to `https://amorpheuz.dev/`—not a path-preserving HTTP redirect.[^pages-retirement]
- Uses was added 2020-06-30, the WSL2 and Commiticons content on 2020-06-17 and 2020-08-21, and Furmiliar on 2021-06-13. Their source paths have remained unchanged.[^source-history]

The generated artifact proves historical path shape and content existence. It does **not** by itself prove the HTTP status GitHub Pages returned for directory URLs or the exact duration for which every build was public.

### Indexed and archived evidence

The current live sitemap is the strongest comprehensive current index evidence and contains all 18 exact HTML URLs. The Common Crawl `CC-MAIN-2020-45` index captured `200` HTML responses on 2020-10-24 for every then-existing authored HTML route: five pages, five projects (Furmiliar had not yet been added), and seven posts.[^cc-2020-all] Its raw WARC records also preserve the two mixed-case-to-lowercase Netlify redirect chains described above and `200` responses for both exact-cased resume files with their configured canonical `Link` headers.[^cc-2020-case][^cc-2020-docs]

Current search results surface exact slash URLs for the home page, indexes, pages, projects, dated posts, and the PDF. Search-result absence is not proof that an alias never existed, which is why the raw Common Crawl responses override the initial absence-based inference for the two lowercase dated aliases.

An Internet Archive CDX query was attempted but returned `503 Service Unavailable` during this research session. No Wayback result is therefore used as evidence. Common Crawl resolves the main Netlify-era casing and document-header questions, but old GitHub Pages runtime status codes and historical slashless behavior remain unresolved.

## Legacy Aliases the URL Contract Must Consider

This section identifies inputs for the later decision; it does not choose the new canonical policy.

### Seven dated post canonicals

The following are the verified old canonical paths. If posts move to undated lowercase canonicals, each needs an explicit mapping; both with- and without-slash requests should remain accounted for because both are public behaviors today:

| Verified old canonical | Expected modern target under the proposed scheme |
| --- | --- |
| `/posts/2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest/` | `/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest` |
| `/posts/2019/10/dev-notes-hacktoberfest-week-1/` | `/posts/dev-notes-hacktoberfest-week-1` |
| `/posts/2019/10/adding-dev-badge-to-github-starter/` | `/posts/adding-dev-badge-to-github-starter` |
| `/posts/2019/10/dev-notes-hacktoberfest-week-2-3/` | `/posts/dev-notes-hacktoberfest-week-2-3` |
| `/posts/2020/05/i-have-a-portfolio-now/` | `/posts/i-have-a-portfolio-now` |
| `/posts/2020/06/wsl2-setup-dev-to-with-linux-but-on-windows/` | `/posts/wsl2-setup-dev-to-with-linux-but-on-windows` |
| `/posts/2020/08/commiticons-Identify-commits-with-avatars-via-actions/` | `/posts/commiticons-identify-commits-with-avatars-via-actions` |

The first and last mappings must accept both the mixed-case source/canonical spelling and the lowercase trailing-slash spelling. The lowercase forms are `404` today but were verified `200` Netlify aliases in 2020, reached by `301` from the mixed-case forms.[^cc-2020-case] Their lowercase **slashless** forms have no historical capture and are `404` today; supporting those would be defensive normalization rather than preservation of a verified alias.

| Additional verified historical alias | Expected modern target under the proposed scheme |
| --- | --- |
| `/posts/2019/09/setting-up-dev-on-manjaro-linux-for-hacktoberfest/` | `/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest` |
| `/posts/2020/08/commiticons-identify-commits-with-avatars-via-actions/` | `/posts/commiticons-identify-commits-with-avatars-via-actions` |

### Existing project and page canonicals

The six project slugs already match the expected lowercase modern slug text. Only slash policy changes their path spelling. If the later contract chooses slashless canonicals, it must preserve redirects from:

```text
/projects/intelligent-donor/
/projects/admission-system/
/projects/gadget-cms/
/projects/onion-rooting/
/projects/commiticons/
/projects/furmiliar/
```

The same consideration applies to `/about/`, `/uses/`, `/projects/`, and `/posts/`. Root `/` is unchanged.

### Documents and hosts

- Preserve the exact-cased document paths or define explicit replacements; there are no verified lowercase document aliases.
- Maintain deliberate HTTP→HTTPS and `www`→apex behavior if the apex remains canonical.
- The historical `amorpheuz.github.io` host cannot presently carry redirects because it returns 404; any plan involving it depends on regaining and configuring that publishing surface.

## Evidence and Remaining Limitations

| Question | Finding | Confidence |
| --- | --- | --- |
| Current route status, slash redirect, and destination | Directly probed for every listed route and primary variant | **Verified** |
| Current HTML canonical | Extracted from every successful HTML route; matched body/title and sitemap | **Verified** |
| Date segments and mixed casing | Live route, sitemap, source filename, theme algorithm, and generated artifacts agree | **Verified** |
| Whether undated/lowercase post aliases work now | All requested variants return 404 without redirect | **Verified** |
| Historical route shape | Exact locked implementation plus generated directory tree | **Verified** |
| October 2020 Netlify casing behavior | Mixed-case trailing-slash requests `301` redirected to lowercase trailing-slash aliases; lowercase returned `200` but declared mixed-case canonicals | **Verified** |
| Exact GitHub Pages-era and other historical slashless HTTP behavior | Directory artifacts strongly imply normal directory routing, but no saved headers were available | **Unknown** |
| Whether Netlify delivered the configured PDF/text `Link` headers | Raw October 2020 responses contain the exact headers; current Cloudflare responses omit them | **Verified** |
| Exact first/last public date for each route | Source-addition dates are known, but not every deployment record is preserved | **Unknown** |
| Old `amorpheuz.github.io` redirect runtime | Generated HTML indicates a `200` document with client-side meta refresh would have been served if Pages was active; no historical response capture was obtained | **Strong inference** |
| Whether any other alias was externally linked but never in sitemap/source | Search and archive evidence are incomplete | **Unknown** |

## Implications for the Later URL-Contract Decision

1. Treat the current slash URLs as the legacy canonicals, not the slashless forms. The `308` behavior is current hosting normalization, while HTML and sitemap canonicals end in `/`.
2. Route all seven dated posts explicitly if adopting `/posts/<lowercase-slug>`. A wildcard date-removal rule alone does not solve the two source-case changes safely unless its case behavior is specified and tested.
3. Preserve the verified lowercase dated, trailing-slash aliases for the two historically mixed-case posts, even though they are `404` today. Decide separately whether to accept their unverified lowercase slashless forms as defensive normalization.
4. If modern canonicals are slashless, retain the four non-root page slash aliases and all six project slash aliases in addition to the post mappings.
5. Keep document routing separate from HTML routing. The resume URLs are exact-cased file paths and should not receive directory slash normalization.
6. Preserve genuine `404` responses for missing routes. The current `/404` and `/404/` successes are generated artifacts, not evidence for a catch-all `200` strategy.
7. Recreate the historically delivered document canonical headers deliberately if they remain desirable; copying `netlify.toml` into a Cloudflare Workers Static Assets deployment will not do so automatically.

## Primary Sources

### Live first-party and raw archive endpoints

- Portfolio root: https://amorpheuz.dev/
- Sitemap: https://amorpheuz.dev/sitemap.xml
- Robots: https://amorpheuz.dev/robots.txt
- Projects index: https://amorpheuz.dev/projects/
- Posts index: https://amorpheuz.dev/posts/
- PDF resume: https://amorpheuz.dev/documents/YashDave.pdf
- Text resume: https://amorpheuz.dev/documents/YashDave.txt
- Common Crawl October 2020 route index query: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=amorpheuz.dev%2F%2A&output=json
- Common Crawl Manjaro post capture chain: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2019%2F09%2Fsetting-up-DEV-on-manjaro-linux-for-hacktoberfest%2F&output=json&matchType=exact
- Common Crawl Commiticons post capture chain: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2020%2F08%2Fcommiticons-Identify-commits-with-avatars-via-actions%2F&output=json&matchType=exact
- Common Crawl PDF capture record: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fdocuments%2FYashDave.pdf&output=json&matchType=exact
- Common Crawl text-resume capture record: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fdocuments%2FYashDave.txt&output=json&matchType=exact
- Common Crawl later mixed-case captures: https://index.commoncrawl.org/CC-MAIN-2022-49-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2020%2F08%2Fcommiticons-Identify-commits-with-avatars-via-actions%2F&output=json&matchType=exact and https://index.commoncrawl.org/CC-MAIN-2023-50-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2019%2F09%2Fsetting-up-DEV-on-manjaro-linux-for-hacktoberfest%2F&output=json&matchType=exact

All other exact live routes are enumerated in the verified route table.

### Repository and implementation

- Stable source tree at researched commit: https://github.com/Amorpheuz/amorpheuz.github.io/tree/3d5c1731ece1a382cffd2051eec800462f6c31c6
- Gatsby configuration: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/gatsby-config.js
- Locked package manifest: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/yarn.lock
- Netlify headers/redirect configuration: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/netlify.toml
- Generated GitHub Pages deployment: https://github.com/Amorpheuz/amorpheuz.github.io/tree/8cfb56daf76a77c154ff2d197feec42182d12423
- Domain-change commit: https://github.com/Amorpheuz/amorpheuz.github.io/commit/ec66e6af4bf31f5be527821fd9fed1fbaeaf639c
- GitHub Pages retirement commit: https://github.com/Amorpheuz/amorpheuz.github.io/commit/c64199e806541692034a6ceff695abffced11613
- Exact theme `0.0.30` npm artifact: https://registry.npmjs.org/@pauliescanlon/gatsby-theme-terminal/-/gatsby-theme-terminal-0.0.30.tgz
- Exact MDX routes `0.0.10` npm artifact: https://registry.npmjs.org/@pauliescanlon/gatsby-mdx-routes/-/gatsby-mdx-routes-0.0.10.tgz
- Exact Gatsby filesystem `2.3.33` npm artifact: https://registry.npmjs.org/gatsby-source-filesystem/-/gatsby-source-filesystem-2.3.33.tgz

[^live-sitemap]: Live first-party sitemap, retrieved 2026-08-17: https://amorpheuz.dev/sitemap.xml
[^generated-build]: Repository-generated deployment tree at commit `8cfb56d`: https://github.com/Amorpheuz/amorpheuz.github.io/tree/8cfb56daf76a77c154ff2d197feec42182d12423
[^source-tree]: Current stable source tree: https://github.com/Amorpheuz/amorpheuz.github.io/tree/3d5c1731ece1a382cffd2051eec800462f6c31c6/src
[^package-lock]: Locked dependencies in `yarn.lock`: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/yarn.lock
[^theme-package]: Published `@pauliescanlon/gatsby-theme-terminal@0.0.30` source, especially `gatsby-node.js`: https://registry.npmjs.org/@pauliescanlon/gatsby-theme-terminal/-/gatsby-theme-terminal-0.0.30.tgz
[^filesystem-package]: Published `gatsby-source-filesystem@2.3.33` source, especially `create-file-path.js`: https://registry.npmjs.org/gatsby-source-filesystem/-/gatsby-source-filesystem-2.3.33.tgz
[^routes-package]: Published `@pauliescanlon/gatsby-mdx-routes@0.0.10` source, especially `gatsby-node.js`: https://registry.npmjs.org/@pauliescanlon/gatsby-mdx-routes/-/gatsby-mdx-routes-0.0.10.tgz
[^gatsby-config]: Repository Gatsby sitemap/robots configuration: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/gatsby-config.js
[^live-robots]: Live first-party robots file, retrieved 2026-08-17: https://amorpheuz.dev/robots.txt
[^netlify-config]: Repository Netlify config and document canonical header intent: https://github.com/Amorpheuz/amorpheuz.github.io/blob/3d5c1731ece1a382cffd2051eec800462f6c31c6/netlify.toml
[^source-history]: Stable branch commit history: https://github.com/Amorpheuz/amorpheuz.github.io/commits/stable/
[^workflow-history]: GitHub Pages deployment commit and associated generated artifacts: https://github.com/Amorpheuz/amorpheuz.github.io/commit/8cfb56daf76a77c154ff2d197feec42182d12423
[^domain-change]: Custom-domain source change: https://github.com/Amorpheuz/amorpheuz.github.io/commit/ec66e6af4bf31f5be527821fd9fed1fbaeaf639c
[^pages-retirement]: Generated master conversion to HTML meta-refresh pages: https://github.com/Amorpheuz/amorpheuz.github.io/commit/c64199e806541692034a6ceff695abffced11613
[^cc-2020-all]: Common Crawl `CC-MAIN-2020-45` index records for `amorpheuz.dev/*`, captured 2020-10-24: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=amorpheuz.dev%2F%2A&output=json
[^cc-2020-case]: Common Crawl `CC-MAIN-2020-45` capture chains and raw WARC responses for the Manjaro and Commiticons posts. The index records preserve the request URLs, statuses, redirect destinations, WARC filenames, offsets, and lengths: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2019%2F09%2Fsetting-up-DEV-on-manjaro-linux-for-hacktoberfest%2F&output=json&matchType=exact and https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2020%2F08%2Fcommiticons-Identify-commits-with-avatars-via-actions%2F&output=json&matchType=exact
[^cc-2020-docs]: Common Crawl `CC-MAIN-2020-45` capture records and raw WARC responses for the exact-cased PDF and text resumes; the archived HTTP responses contain `200 OK` and their configured `Link` canonical headers: https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fdocuments%2FYashDave.pdf&output=json&matchType=exact and https://index.commoncrawl.org/CC-MAIN-2020-45-index?url=https%3A%2F%2Famorpheuz.dev%2Fdocuments%2FYashDave.txt&output=json&matchType=exact
[^cc-later-case]: Later Common Crawl captures of the source-case URLs returning `200`: Commiticons in `CC-MAIN-2022-49` and Manjaro in `CC-MAIN-2023-50`: https://index.commoncrawl.org/CC-MAIN-2022-49-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2020%2F08%2Fcommiticons-Identify-commits-with-avatars-via-actions%2F&output=json&matchType=exact and https://index.commoncrawl.org/CC-MAIN-2023-50-index?url=https%3A%2F%2Famorpheuz.dev%2Fposts%2F2019%2F09%2Fsetting-up-DEV-on-manjaro-linux-for-hacktoberfest%2F&output=json&matchType=exact
