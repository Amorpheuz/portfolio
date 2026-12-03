# Nuxt Content Pipeline for a Fully Prerendered Portfolio

Research date: 2026-08-17

## Conclusion

Nuxt Content v3 is a good fit for a Nuxt 4 portfolio when content is modeled as separate, schema-backed collections and every content route is generated. Use `page` collections for pages, posts, and projects because each document maps to a URL; use a `data` collection for shared profile/resume/navigation-style records that do not map one-to-one to routes. Render Markdown through `ContentRenderer`, put authored components and prose overrides in `components/content/`, and use explicit schema fields for every value that must be queried or ordered.

For the stated fully prerendered deployment, run `nuxt generate` and deploy `.output/public` to Cloudflare as static assets. Nuxt Content still uses SQLite while parsing and querying content during the build, but successful prerendering serializes query results into generated HTML and Nuxt payloads. Consequently, the deployed static site should not need SQLite, D1, a Pages Function, or a Worker at request time. This is an inference from Nuxt's prerender/payload behavior combined with Nuxt Content's documented build-time parsing; it depends on complete route coverage and no runtime content queries. If SSR or an unprerendered fallback is retained, Nuxt Content's Cloudflare adapters require D1.

## Recommended Content Model

Define collections in root `content.config.ts`. Once that file exists, Nuxt Content imports only files matching collection source patterns, and a document should belong to one collection only because overlapping collections currently break live reload. Use non-overlapping sources such as `pages/**/*.md`, `posts/**/*.md`, `projects/**/*.md`, and `data/**/*.{yml,yaml,json}`. [Define collections]

Recommended roles:

| Collection | Type | Reason |
| --- | --- | --- |
| `pages` | `page` | Standalone Markdown pages have a generated `path`, parsed `body`, SEO fields, and navigation metadata. |
| `posts` | `page` | Each post maps to a public route and needs a Markdown AST plus queryable metadata. |
| `projects` | `page` | Each case study maps to a public route and can combine typed frontmatter with Markdown narrative. |
| `profile` or focused data collections | `data` | Reusable identity, links, skills, experience, and similar records are structured data, not routes. |

Every collection receives `id`, `stem`, `extension`, and `meta`. A `page` collection additionally receives `path`, `title`, `description`, `seo`, `body`, and `navigation`; `path` is derived from its content file path. A `data` collection gives the application control over the custom schema and does not imply a route. File extension does not determine collection type, so YAML or JSON are natural choices for structured data but are not mandatory. [Collection types]

Schemas are Zod objects supplied to `defineCollection`. They validate consistency and are the source of generated TypeScript types and editor autocomplete. Define dates, publication state, tags, images, ordering keys, links, and other queried fields in the schema. Additional Markdown frontmatter must be in the schema to be queryable. Prefer stable, explicit sort fields such as `publishedAt` and `order`; filename numeric prefixes are available but are alphabetically sorted, require dot separators, and need zero-padding for reliable numeric order. [Define collections] [Markdown] [Collection types]

## Querying and Ordering

`queryCollection()` is collection-name typed and supports `path`, `select`, `where`, grouped `andWhere`/`orWhere`, `order`, `limit`, `skip`, `all`, `first`, and `count`. Fetch a route document with `.path(route.path).first()`. List posts and projects with an explicit deterministic order, for example date descending followed by another stable field if ties matter; the documented builder permits chained methods, though the application should verify the generated ordering when implementing tie-breaks. Select only card/list fields when a body is unnecessary. [Query collection]

Indexes can be declared on schema columns used by filters and sorting and are supported by SQLite and D1. For a small, fully generated portfolio they are unlikely to be necessary for performance, so add them only after query shape or build measurements justify them. A unique index can enforce a domain identifier if one is introduced. [Define collections]

## Markdown and Components

Markdown is parsed to an AST and rendered with `ContentRenderer`; that renderer only renders Markdown documents. Nuxt Content's MDC syntax allows Vue components, named/default slots, Markdown within slots, and typed-looking props in inline or YAML form. Place content-only components in `components/content/`; components elsewhere must be global. Standard Markdown elements render through Prose components, which can be overridden by placing compatible components with the same names and props in `components/content/`. `ContentRenderer` also accepts a component map and injected binding data. [Markdown] [ContentRenderer]

Treat MDC component names and props as an authored-content API: keep the set small and validate props in the Vue components. Collection schemas validate document metadata, but the cited Content docs do not claim that they statically validate arbitrary MDC component props.

Nuxt Content uses Shiki for code blocks and inline code. Highlighting is disabled by default in configuration. Enable it under `content.build.markdown.highlight`, choose a single or light/dark theme map, and list only required languages. The default language set, once highlighting is configured, is JSON, JavaScript, TypeScript, HTML, CSS, Vue, shell, MDC, Markdown, and YAML; other grammars must be added. Highlighting happens as content is built, which suits static output and avoids a browser highlighter. [Configuration]

## Assets

The Content Markdown guide's direct image pattern is to put files in `public/` and reference root URLs such as `/image.png`. This is the most predictable choice for image paths stored in frontmatter/data because dynamic strings are opaque to Vite and are not transformed or hashed. `public/` preserves filenames and serves files at root URLs. [Markdown] [Nuxt assets]

Use `app/assets/` only when application code imports a known asset with a literal path, or supplies an explicit dynamic-import/import-glob map. Runtime-composed `~/assets/...` values do not work because Vite cannot discover them, and `new URL(..., import.meta.url)` is not supported for SSR. If deployment uses a non-root base URL, runtime-built public URLs must apply `app.baseURL` explicitly; literal template paths are rewritten automatically. [Nuxt assets]

## Prerendering and Static Generation

`nuxt generate` is equivalent to a static/prerender build. Nuxt starts the built application, renders routes, and writes HTML plus `_payload.json` into `.output/public`, which can be deployed to any static host. During client navigation, Nuxt reuses extracted build-time payload data instead of rerunning data fetching in the browser. Content changes therefore require a rebuild. [Nuxt prerendering]

The crawler begins with `/`, non-dynamic page files, and configured prerender routes, then follows rendered anchor links. Dynamic post/project/page URLs that are not linked from a discovered route are not generated. Ensure indexes link every public document or add missing paths through `nitro.prerender.routes`, `prerenderRoutes`, or the `prerender:routes` hook. Treat a generation failure or missing route as a build failure rather than allowing a runtime fallback. [Nuxt prerendering]

For static Cloudflare Pages hosting, Nuxt's deployment guide explicitly says to use `nuxt generate`; the static artifact is `.output/public` according to Nuxt's prerendering docs. Nuxt also notes that Cloudflare Pages serves a matching HTML file and can be aligned with Pages route matching via `nitro.prerender.autoSubfolderIndex: false`. Whether that option is desirable depends on the selected Cloudflare target and URL/canonical policy. [Nuxt Cloudflare] [Nuxt prerendering]

## SQLite, Runtime, and Cloudflare

Nuxt Content reads and parses all content at build time and stores/query it through a database. The default is local SQLite, using `better-sqlite3` under Node or another selected connector. CI must support the connector's native installation: with pnpm 10+, native dependency build scripts need approval, or Node 22.5+ can use the documented native SQLite connector. [Configuration] [Installation]

Nuxt Content documents in-memory SQLite for runtimes without writable filesystems, restored from a generated dump on first query, but warns that serverless cold starts recreate it and recommends prerendering as many routes as possible. Do not choose this as a hidden runtime dependency for the portfolio when fully static generation can remove request-time content querying. [Configuration]

Nuxt Content's dedicated Cloudflare Pages deployment is an SSR/runtime path: its `cloudflare_pages` build requires a connected D1 database, default binding `DB`. The Workers path uses the recommended `cloudflare_module` preset, requires compatibility date `2024-09-19` or later, and also uses D1. Nitro currently recommends Workers Module over Pages for runtime deployments. [Content Cloudflare Pages] [Content Cloudflare Workers] [Nitro Cloudflare]

That D1 requirement does not imply D1 is needed to host the output of `nuxt generate`: static generation has already executed Content queries during build and emitted static files/payloads. This boundary must be verified in CI by previewing the generated artifact and confirming all routes work without a Worker or D1 binding. If any route remains server-rendered, any API queries Content at runtime, or deployment uses `nuxt build` with a Cloudflare runtime preset instead of static output, provision D1 and follow the Content Cloudflare adapter documentation.

## Decisions Exposed

1. **Cloudflare product:** choose pure static asset hosting for the current fully prerendered requirement, or deliberately adopt the Workers Module plus D1 if runtime rendering/content queries become requirements. Do not accidentally mix these modes.
2. **Route coverage:** decide whether discoverable index links are the route manifest or whether generation explicitly enumerates collection paths. Explicit enumeration is safer if drafts or alternate navigation can hide public routes.
3. **Structured-data granularity:** decide between one profile document and several focused data collections. Separate collections provide clearer schemas/query boundaries; one document reduces querying and coordination for data always consumed together.
4. **Ordering contract:** decide canonical post/project sort keys and tie-breakers rather than relying on filenames or unspecified database row order.
5. **Asset policy:** choose stable `public/` URLs for content-authored assets, or build an explicit import map if hashing/optimization is required.
6. **Cloudflare URL shape:** decide canonical trailing-slash/file layout before choosing `autoSubfolderIndex: false`.
7. **Build SQLite connector:** pin a CI-compatible Node/package-manager strategy, especially if pnpm 10+ is used.

## Sources

All sources are current first-party documentation retrieved on 2026-08-17.

- [Define collections] https://content.nuxt.com/docs/collections/define
- [Collection types] https://content.nuxt.com/docs/collections/types
- [Query collection] https://content.nuxt.com/docs/utils/query-collection
- [Markdown] https://content.nuxt.com/docs/files/markdown
- [ContentRenderer] https://content.nuxt.com/docs/components/content-renderer
- [Configuration] https://content.nuxt.com/docs/getting-started/configuration
- [Installation] https://content.nuxt.com/docs/getting-started/installation
- [Content Cloudflare Pages] https://content.nuxt.com/docs/deploy/cloudflare-pages
- [Content Cloudflare Workers] https://content.nuxt.com/docs/deploy/cloudflare-workers
- [Nuxt prerendering] https://nuxt.com/docs/4.x/getting-started/prerendering
- [Nuxt assets] https://nuxt.com/docs/4.x/getting-started/assets
- [Nuxt Cloudflare] https://nuxt.com/deploy/cloudflare
- [Cloudflare Nuxt guide] https://developers.cloudflare.com/pages/framework-guides/deploy-a-nuxt-site/
- [Nitro Cloudflare] https://nitro.build/deploy/providers/cloudflare
