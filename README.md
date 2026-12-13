# amorpheuz.dev

The source of [amorpheuz.dev](https://amorpheuz.dev), my portfolio: posts, projects, an
About page and my resume.

The site is built with [Nuxt 4](https://nuxt.com), [Nuxt Content](https://content.nuxt.com),
[Nuxt UI](https://ui.nuxt.com) and Tailwind CSS 4. It is fully prerendered and served as
static assets by a Cloudflare Worker, which only returns files: Nuxt Content's SQLite
database is used while generating, and nothing runs when someone visits a page.

This is a personal site, so I'm not looking for contributions. Bug reports are welcome. The
code is MIT-licensed, so you may fork it for your own site, but the writing, resume and
photos are mine (see [Licensing](#licensing)).

## Running it

You need Node 26 and pnpm 12. `package.json` pins the exact versions in `devEngines.runtime`
and `packageManager`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs Nuxt in development mode. |
| `pnpm check` | Lints, typechecks and runs the Vitest suite, in that order. |
| `pnpm generate` | Generates the complete static site into `.output/public`. |
| `pnpm check:generated` | Checks the generated files, then serves them through Wrangler and tests them in a browser with Playwright. |
| `pnpm run ci` | Runs `check`, `generate` and `check:generated` in order. (`pnpm ci` is pnpm's own clean-install command, not this script.) |
| `pnpm build` | The same full generation that hosted builds run. |
| `pnpm preview` | Serves `.output/public` through the pinned Wrangler configuration. |

`pnpm deploy` and `pnpm upload:preview` exist for Cloudflare Workers Builds, which is the only
thing that deploys this site. Don't run them locally.

## Where things live

| Path | What it holds |
| --- | --- |
| `content/pages/`, `content/posts/`, `content/projects/` | The pages, posts and project write-ups, in Markdown |
| `content/keyboards/` | One page per keyboard under `/uses/`: its Markdown, with its layout and keymap as [chavi-viz](https://chavi.amorpheuz.dev/) JSON beside it |
| `content/data/` | The structured records behind the About page: experience, education, socials and site settings |
| `resume/` | The resume's Markdown source and the PDF drawn from it |
| `app/` | The Nuxt application: pages, components, composables |
| `modules/` | Build-time Nuxt modules: image variants, social cards, the inline page script |
| `contracts/` | What the generated site must contain and serve, each held by tests |
| `lib/` | Build-time code: the content schema and transformers, the link and corpus readers, the resume sheet |
| `scripts/` | Maintenance scripts: rendering the resume and site mark, regenerating the manifest |
| `migration/manifest.json` | The inventory of every document, route, asset and external link |
| `tests/` | Contract tests, tests of the generated output, and Playwright end-to-end tests |
| `docs/` | Architecture, deployment and research notes |

[docs/architecture.md](docs/architecture.md) explains how the contracts, the manifest,
discovery and image delivery fit together, and
[docs/deployment/](docs/deployment/cloudflare-workers-builds.md) covers how the site is built
and deployed on Cloudflare.

## Licensing

- The code is under the [MIT License](LICENSE).
- My writing, resume, portrait and project screenshots are all rights reserved.
- A few images in older posts belong to third parties.

[NOTICE.md](NOTICE.md) lists exactly what falls under each.

## Security

See [SECURITY.md](SECURITY.md) for how to report a problem privately.
