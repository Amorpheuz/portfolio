# Nuxt SEO Foundation Facts

Research date: 2026-08-17

Scope: current Nuxt 4 and official Nuxt SEO module behavior relevant to **Decide the SEO Contract**. Sources are Nuxt documentation and the modules' official documentation/source repositories. The repository currently resolves Nuxt `4.5.1`; the live Nuxt 4 documentation was `4.5.2` when checked.

## Executive conclusion

The foundation can implement the decided SEO surface with Nuxt's built-in `useHead` and `useSeoMeta` APIs plus three focused modules: `@nuxtjs/sitemap`, `@nuxtjs/robots`, and `nuxt-schema-org`. A repository-owned static social image needs no image-generation module. Installing the full `@nuxtjs/seo` bundle would additionally install SEO Utils, OG Image, and Link Checker, which are not required by the present contract.[^nuxt-seo-bundle]

For an asset-only build, all SEO output must exist at build time. Canonical HTML routes, `/sitemap.xml`, `/robots.txt`, and any module-generated image routes must be prerendered. Response headers on PDF/Markdown documents remain a hosting concern, because static files cannot create their own HTTP headers.

The main version constraint is the 404 page. Nuxt `4.5.2` documents `experimental.prerenderErrorPages: true`, which server-renders `error.vue` into `404.html`; without it, `404.html` is an empty SPA shell whose error UI appears only after hydration.[^nuxt-rendering][^nuxt-deployment] The repository's installed Nuxt `4.5.1` does not contain that option, so the implementation must upgrade to a Nuxt version that provides it (or use another static-404 generation strategy) before relying on styled metadata in the initial 404 response.

## Head, titles, descriptions, canonicals, and social tags

- Nuxt uses Unhead for document-head management. `app.head` in `nuxt.config.ts` is suitable for fixed global values; `useHead()` supports reactive/general head entries, including title templates and `<link>` tags; `useSeoMeta()` provides typed keys for title, description, Open Graph, Twitter, and robots metadata.[^nuxt-seo-meta][^use-seo-meta]
- A function-valued site title template belongs in `app.vue`, not `nuxt.config.ts`. A page then supplies its title through `useHead` or `useSeoMeta`.[^nuxt-seo-meta]
- Core Nuxt can emit an explicit canonical without another module:

  ```ts
  useHead({
    link: [{ rel: 'canonical', href: absoluteCanonicalUrl }],
  })
  ```

- Nuxt SEO Utils can instead generate canonical URLs and default `og:url`, `og:type`, `og:site_name`, locale, and title-template behavior from Site Config. Its canonical is derived from `site.url`, the route path, and a query whitelist, and it lowercases paths by default.[^seo-utils-canonical][^seo-utils-defaults] That automation is optional; explicit core metadata gives tighter control when the contract requires the 404 to omit canonical and social tags.
- Nuxt Site Config provides a shared canonical `site.url`, site name, indexability flag, and a `trailingSlash` setting whose default is `false`. Its documentation recommends explicitly setting at least URL, environment, and name, rather than deriving the canonical origin from request headers during prerendering.[^site-config][^site-config-options]
- A static file in `public/` is copied to the deployed root unchanged, and a prebuilt image can be referenced directly with `useSeoMeta`. Nuxt OG Image is needed only when images are generated from templates.[^nuxt-public][^og-image-api]

### Implication for this portfolio

Use one authoritative metadata builder/composable over content and page data, emitting the decided title, explicit factual description, absolute slashless canonical, `og:*`, and `twitter:*` values into every canonical route's prerendered HTML. Use a single repository-owned 1200×630 fallback image and allow a content image to override it. The generator module can remain out of scope.

## Sitemap

Current `@nuxtjs/sitemap` discovers URLs from Nuxt pages, prerendered routes, route rules, i18n, and Nuxt Content. It also supports explicit build-time `urls`; `excludeAppSources: true` disables all inferred application sources.[^sitemap-sources]

For an exact, reviewable inventory, generate the explicit canonical URL list from the same typed route/content inventory used by prerendering and disable inferred sources. This avoids admitting redirects, error artifacts, or framework routes accidentally. A file in `public/`, such as `/resume.pdf`, is not one of the documented application URL sources and therefore must be added explicitly.

For a fully static deployment:

- `zeroRuntime: true` automatically adds `/sitemap.xml` to prerender routes and removes sitemap generation code from the runtime bundle. Runtime-only data sources and debug endpoints are then unavailable, which is compatible with content that changes only on deployment.[^sitemap-zero-runtime]
- Alternatively, explicitly seed `/sitemap.xml` in `nitro.prerender.routes`; Nuxt's crawler cannot discover XML or text endpoints by following HTML anchors reliably.[^sitemap-prerender][^nuxt-prerender]
- Leave `autoLastmod` off. Official guidance says `lastmod` should reflect a real content change rather than build time. It also advises omitting `changefreq` and `priority` in ordinary cases.[^sitemap-practices]

This supports a single `/sitemap.xml` containing exactly the 18 canonical HTML routes and `/resume.pdf`, with no aliases, draft routes, `/resume.md`, preview URLs, or error routes.

## Robots and indexability

`@nuxtjs/robots` generates `robots.txt`, a `<meta name="robots">` tag, and an `X-Robots-Tag` header where the deployment mode supports headers. Its production default allows crawling; non-production environments are disabled by default. `site.indexable: false` or a non-production `NUXT_SITE_ENV` produces `Disallow: /` and `noindex, nofollow` protection.[^robots-how][^robots-environments]

The default indexable directive is `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`; the default disabled directive is `noindex, nofollow`. Both the meta tag and header features default to enabled.[^robots-config]

For this static site:

- Prerender `/robots.txt` and emit an absolute `Sitemap: https://amorpheuz.dev/sitemap.xml` entry.[^robots-how][^nuxt-prerender]
- Do not disallow legacy aliases; crawlers must be able to observe their redirects.
- Preview builds should set Site Config to non-indexable at build time, because an asset-only deployment cannot decide indexability from each incoming request.
- `/resume.md` cannot carry an HTML meta tag. Its required `noindex` must therefore be an `X-Robots-Tag` response header supplied by Cloudflare configuration. The already-decided HTTP `Link` canonicals for both resume files have the same deployment boundary.
- The ticket requires `noindex, follow` for 404s, which differs from the Robots module's default disabled value. Set that value explicitly in `error.vue` rather than relying on the module default.

## Structured data

`nuxt-schema-org` writes JSON-LD to a `<script type="application/ld+json">` in the server-rendered head. Production output is static by default, which suits prerendering. It automatically establishes linked `WebSite` and `WebPage` nodes unless defaults are disabled.[^schema-how][^schema-defaults]

The module supports one stable `Person` identity for a personal portfolio, including name, URL, image, description, job title, and verified `sameAs` links. Site-wide static identity belongs in `nuxt.config.ts`.[^schema-identity]

Page-specific nodes are added with `useSchemaOrg()`:

- Posts can call `defineArticle({ '@type': 'BlogPosting', ... })`. The underlying official Article resolver accepts `BlogPosting` as a subtype and resolves it as an Article plus BlogPosting, with headline, description, image, publication/modification dates, author, and page relationships.[^schema-article]
- Standard pages can use the default `WebPage`; the home page already receives the default `WebSite` plus `WebPage` graph.
- `CreativeWork` is not a built-in rich-result helper. The module explicitly permits custom plain-object nodes that follow Schema.org, so project pages may emit a conservative custom `CreativeWork`; this carries no promise of a Google rich result.[^schema-nodes]

Only verified identity/profile facts should enter the graph. The module can infer fields from head metadata, but explicit values from the validated content model make the contract easier to audit.

## Social images

For a prebuilt fallback, the core API is enough:

```ts
useSeoMeta({
  ogImage: 'https://amorpheuz.dev/images/social-card.png',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: '...',
  twitterCard: 'summary_large_image',
  twitterImage: 'https://amorpheuz.dev/images/social-card.png',
})
```

If per-page generation is added later, Nuxt OG Image can render from Vue templates at build time. `zeroRuntime: true` removes its runtime code, but every page that declares an image must be prerendered, and production cannot use unejected community templates.[^og-image-zero-runtime][^og-image-api] That machinery is unnecessary for the decided single fallback with optional authored overrides.

## Prerendering and 404 behavior

`nuxt generate` prerenders `/`, non-dynamic pages, configured seed routes, and then linked routes discovered by crawling anchors. It writes HTML and payload files to `.output/public`. Unlinked dynamic post/project routes must therefore be enumerated explicitly from the content inventory; sitemap and robots endpoints also need build-time generation.[^nuxt-prerender]

Nuxt's `error.vue` is a special error component, not a route, so `definePageMeta` must not be used there.[^nuxt-error] Current Nuxt documents this static-error flow:

1. Enable `experimental.prerenderErrorPages: true` so `error.vue` is server-rendered into `404.html` rather than left as an empty shell.
2. Keep the output generic: one `404.html` serves every unknown path, so request-specific route values and data are build-time placeholders until hydration.
3. Configure Cloudflare Static Assets to serve that file for misses with HTTP `404`, never as a `200` SPA fallback.
4. In `error.vue`, emit the fixed title and explicit `robots: 'noindex, follow'`, and do not register canonical/Open Graph/Twitter metadata.
5. Verify both `.output/public/404.html` and a deployed synthetic missing URL. The initial response—not post-hydration DOM—must contain the intended title, robots directive, and styled error content, and the deployed status must be `404`.

The installed Nuxt `4.5.1` predates the documented `prerenderErrorPages` option. This is an implementation dependency, not merely a test detail: without an upgrade or replacement generation step, the ticket's initial-response 404 metadata/styling guarantee cannot be met by Nuxt's default shell.

## Verification boundary

The implementation acceptance suite should inspect generated artifacts and deployed responses for:

- one absolute slashless canonical and matching `og:url` on every canonical HTML page;
- the exact 19-entry sitemap set and the production/preview robots policy;
- all dynamic canonical routes present in `.output/public`;
- metadata and JSON-LD in initial HTML, not only after hydration;
- the PDF/Markdown canonical `Link` headers and `/resume.md` `X-Robots-Tag` from Cloudflare;
- a synthetic unknown URL returning HTTP 404 with server-rendered `Page not found | Yash Dave`, `noindex, follow`, and no canonical/social metadata.

## Primary sources

[^nuxt-seo-bundle]: Nuxt SEO, package composition: https://github.com/harlan-zw/nuxt-seo
[^nuxt-seo-meta]: Nuxt 4, “SEO and Meta”: https://nuxt.com/docs/4.x/getting-started/seo-meta
[^use-seo-meta]: Nuxt 4, `useSeoMeta`: https://nuxt.com/docs/4.x/api/composables/use-seo-meta
[^seo-utils-canonical]: Nuxt SEO Utils, “Configure Canonical URLs”: https://nuxtseo.com/docs/seo-utils/guides/canonical-url
[^seo-utils-defaults]: Nuxt SEO Utils, “Best Practice Default Meta”: https://nuxtseo.com/docs/seo-utils/guides/default-meta
[^site-config]: Nuxt Site Config, “Recommended Config”: https://nuxtseo.com/docs/site-config/guides/setting-site-config
[^site-config-options]: Nuxt Site Config, configuration reference: https://nuxtseo.com/docs/site-config/api/config
[^nuxt-public]: Nuxt 4, `public/` directory: https://nuxt.com/docs/4.x/directory-structure/public
[^sitemap-sources]: Nuxt Sitemap, “Data Sources”: https://nuxtseo.com/docs/sitemap/getting-started/data-sources
[^sitemap-zero-runtime]: Nuxt Sitemap, “Zero Runtime”: https://nuxtseo.com/docs/sitemap/guides/zero-runtime
[^sitemap-prerender]: Nuxt Sitemap, “Nuxt Prerendering”: https://nuxtseo.com/docs/sitemap/guides/prerendering
[^sitemap-practices]: Nuxt Sitemap, “Sitemap.xml Best Practices”: https://nuxtseo.com/docs/sitemap/guides/best-practices
[^robots-how]: Nuxt Robots, “How Nuxt Robots Works”: https://nuxtseo.com/docs/robots/guides/how-it-works
[^robots-environments]: Nuxt Robots, “Disabling Site Indexing”: https://nuxtseo.com/docs/robots/guides/disable-indexing
[^robots-config]: Nuxt Robots, configuration reference: https://nuxtseo.com/docs/robots/api/config
[^schema-how]: Nuxt Schema.org, “How It Works”: https://nuxtseo.com/docs/schema-org/guides/how-it-works
[^schema-defaults]: Nuxt Schema.org, “Default Schema.org”: https://nuxtseo.com/docs/schema-org/guides/default-schema-org
[^schema-identity]: Nuxt Schema.org, “Setup Identity”: https://nuxtseo.com/docs/schema-org/guides/setup-identity
[^schema-article]: Unhead Schema.org, Article node API used by Nuxt Schema.org: https://unhead.unjs.io/docs/schema-org/api/schema/article
[^schema-nodes]: Nuxt Schema.org, “Supported Nodes”: https://nuxtseo.com/docs/schema-org/guides/nodes
[^og-image-api]: Nuxt OG Image, `defineOgImage`: https://nuxtseo.com/docs/og-image/api/define-og-image
[^og-image-zero-runtime]: Nuxt OG Image, “Zero Runtime”: https://nuxtseo.com/docs/og-image/guides/zero-runtime
[^nuxt-prerender]: Nuxt 4, “Prerendering”: https://nuxt.com/docs/4.x/getting-started/prerendering
[^nuxt-error]: Nuxt 4, `error.vue`: https://nuxt.com/docs/4.x/directory-structure/app/error
[^nuxt-rendering]: Nuxt 4, “Rendering Modes — Server-rendering the Error Page”: https://nuxt.com/docs/4.x/guide/concepts/rendering#server-rendering-the-error-page
[^nuxt-deployment]: Nuxt 4, “Deployment — Static Fallback Pages”: https://nuxt.com/docs/4.x/getting-started/deployment#static-fallback-pages
