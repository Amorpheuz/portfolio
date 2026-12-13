# Architecture

How the site is generated, what it promises to serve, and the checks that hold it to that. The README covers running it.

## Public delivery contract

`contracts/routes.contract.ts` owns every Legacy alias, both Published resume documents, and the response headers the deployment must emit. Generation renders it into `.output/public/_redirects` and `_headers` and copies each resume source to its public identity, so there is no runtime Worker logic and no hand-maintained redirect list. `migration/manifest.json` mirrors the same inventory and the two are held together by tests.

That mirror is derived rather than transcribed. `node scripts/generate-manifest-inventories.ts` rewrites the manifest's `legacyAliases`, `publishedResumes`, `declaredMissingRoutes`, and `deindexedArtifacts` from the contract, including fresh checksums for both resume sources, plus `externalDestinations` from the authored corpus, and carries every hand-authored section through untouched. The manifest stays a committed artifact, so this is a deliberate maintenance step: no verification command regenerates it, and a stale manifest still fails `pnpm check`.

To publish a new resume, edit the Markdown under `resume/`, run `node scripts/render-resume.ts` to draw the PDF from it, and run the manifest generator to refresh both checksums. The PDF is the Resume sheet, set in the site's own type and palette; `contracts/resume.contract.ts` holds its layout, and `tests/contracts/resume-sheet.test.ts` fails if the committed PDF is stale, runs past one page, or loses its text. Rendering needs Playwright's Chromium, so it is a local step and the PDF is committed. The public URLs `/resume.pdf` and `/resume.md` never change, and the source filenames are never served.

## Site mark

The favicon is the one image this repository draws for itself. `contracts/site-mark.contract.ts` states what it is — the site's initial in Noto Serif, the Accent on the light page Ground, at the sizes browser chrome asks for — and `node scripts/render-site-mark.ts` draws it and rewrites every committed file. Run it when the mark, the Palette or the face changes, then refresh the checksums in the manifest's `repositoryAssets`; like the manifest generator, no verification command runs it, and `tests/contracts/site-mark-contract.test.ts` fails on a committed mark that no longer matches. The mark is committed rather than drawn by the build because, unlike a Social card, it does not change when the content does.

`pnpm deploy` and `pnpm upload:preview` are repository-pinned deployment entry points. Do not run either during local verification: Cloudflare Workers Builds is the sole deployment authority.

`pnpm deploy` runs `node scripts/guard-production-deployment.ts` before `wrangler deploy` and refuses to publish an artifact whose generated `robots.txt` is not the production policy, so a build that resolved the wrong Discovery mode cannot take the production hostname silently. `pnpm upload:preview` is deliberately unguarded. Both refusals, their recoveries, and why the version-preview path is exempt are in [the deployment runbook](deployment/cloudflare-workers-builds.md).

The dashboard-only Workers Builds settings and credential boundary are documented in [the deployment runbook](deployment/cloudflare-workers-builds.md).

## Pre-generation content contract

`migration/manifest.json` is the completeness boundary for the corpus, and `pnpm check` enforces it before anything is generated. A document, public resource, or off-site link that is missing, unexpected, or rewritten fails a deterministic check naming what drifted: the authored tree must match the manifest exactly, every committed file under `public/` must be declared as an imported asset, localized remote media, or generated output, every internal link — authored or hardcoded in a route component — must address a Canonical URL rather than a Legacy alias, and every curated YAML list keeps the order its owner authored.

`lib/content.corpus.ts` is the one reader of every destination this repository links to — authored Markdown and its frontmatter, authored data, and the static destinations hardcoded in route components — which is what lets the manifest pin `externalDestinations`: each off-site `href` exactly as published, with the authored files that carry it. Preserving a destination means preserving its scheme, casing, and trailing slash, so a normalization pass fails the check rather than silently rewriting published links. A link authored in a form that reader does not understand fails too, since a destination it skipped would leave the boundary unnoticed.

External availability is audited but never gated. `node scripts/audit-external-destinations.ts` probes every destination in that inventory and prints what answered, what did not, and what cannot be asked, then always exits successfully. A historical service retiring is review material for a Cutover candidate — possibly an Acceptance exception — not a build failure, so no verification command runs it.

## Discovery contract

`contracts/discovery.contract.ts` owns what the deployment tells crawlers. Generation renders it into `.output/public/sitemap.xml` and `robots.txt` and writes the crawler directive into the generated not-found shell. Its inventory is derived rather than restated: the sitemap is exactly the 21 Canonical URLs from `migration/manifest.json` plus the one indexable Published resume, so a new route reaches the sitemap by reaching the manifest.

One build produces one Discovery mode. A production build permits crawling and advertises the absolute sitemap; every other build blocks crawlers, advertises nothing, and renders a global `noindex` directive into each route. The mode is declared, never inferred: `PORTFOLIO_DISCOVERY` is the only input, and a build that declares nothing produces a preview, so an artifact that invites crawling is produced only on purpose. Set `PORTFOLIO_DISCOVERY=production` to reproduce and verify a production artifact locally; the hosted builds declare it per Workers Builds trigger. The declaration table, the per-trigger build settings, and the hosted rule that adds `X-Robots-Tag: noindex, follow` to production 404 responses are in [the deployment runbook](deployment/cloudflare-workers-builds.md).

The gate proves whichever artifact the build produced. `pnpm run ci` and `PORTFOLIO_DISCOVERY=production pnpm run ci` are the same commands and both pass green, because every robots, sitemap, and crawler-directive expectation is derived from the resolved mode instead of assuming production. The hosted pre-merge gate pins the production form, since a local run now exercises preview by default. Three pairs are scoped to a single mode: the generated sitemap and the served one, where production must produce and serve exactly what it advertises and a preview must have none at all, and the deployment guard's verdict on the artifact the build produced, which production admits and preview refuses.

`app/composables/usePageSeo.ts` is the one authority for per-route metadata: the title contract, explicit description, self-canonical URL, the Open Graph and Twitter fields, and page-specific JSON-LD. It decides the Social card too, in the same call, though the image tags themselves are written by the module that knows what the card is addressed by. Missing route responses deliberately do not use it.

Every canonical route carries a Social card of its own, drawn into the generated tree at build time by `nuxt-og-image` from `app/components/OgImage/SocialCard.takumi.vue`. `contracts/social-card.contract.ts` owns the card's size, format, palette and type; `modules/social-cards.ts` hands the renderer the same vendored Noto Serif the site is set in, because the renderer cannot resolve the bundler-addressed faces `typefaces.css` declares. Nothing is rendered on request: the cards are prerendered, which is why `ogImage.zeroRuntime` is set.

## Image delivery

Every picture a Published detail's body renders is published twice: as the committed file it was authored against, and as Responsive image variants — animated WebP at the reading column's width and at twice it, neither ever wider than the source. A Figure offers the variants and falls back to the committed file, so the picture never depends on the delivery having worked, and a variant is published only where it is smaller than the file it stands in front of. Across the corpus that is 7.3MB of committed screenshots and recordings against 2.9MB delivered to a standard display.

To give a picture a dark version, commit one of the same size beside it with `-dark` before the extension (`board.png`, `board-dark.png`) and declare it in the manifest. The Markdown stays as it is: the Figure finds the file, shows it in dark mode, and the browser downloads only the one on show.

`contracts/image-delivery.contract.ts` owns the format, the widths, the naming and those two rules; `modules/image-delivery.ts` carries them out, encoding with `sharp` into `.data/image-delivery/` and handing the results to Nitro as a public asset directory, so nothing generated is ever committed under `public/`. The offer is written into the stored body while content is parsed, beside the caption and the intrinsic size, which is why the module drops the content database whenever what it encoded changed.

Variants are the one family of images that can be cached immutably, because each is named after a digest of its own encoded bytes: a replaced photograph arrives at a URL nobody is holding. `@nuxt/image` was removed rather than configured — no page ever asked it for anything, and the `/_ipx/` URLs it produced addressed a derivative by its transform over the original path, which can never be frozen.
