# Source Portfolio Inventory

Inventory date: 2026-08-17

Source: `https://github.com/Amorpheuz/amorpheuz.github.io`

## Content Corpus

The migration corpus contains 18 authored MDX documents:

- Five pages: Home (`/`), About (`/about`), Uses (`/uses`), Projects (`/projects`), and Posts (`/posts`).
- Six projects: Intelligent Donor, University Admission System, GadgetCMS, The Onion Rooting, Commiticons, and Furmiliar.
- Seven posts dated from September 2019 through August 2020. The WSL2 post is the only document with a modified date.

Project metadata consists of `title`, `date`, and `tags`. Post metadata uses the same fields, plus `dateModified` on one post. Pages expose only `navigationLabel`. No content document has an explicit slug, description, excerpt, social image, draft state, or canonical URL.

## Route Inventory

Static page routes are `/`, `/about`, `/uses`, `/projects`, and `/posts`.

Project filenames imply these current and recommended routes:

| Project | Route |
| --- | --- |
| The Intelligent Donor | `/projects/intelligent-donor` |
| University Admission System | `/projects/admission-system` |
| GadgetCMS | `/projects/gadget-cms` |
| The Onion Rooting | `/projects/onion-rooting` |
| Commiticons | `/projects/commiticons` |
| Furmiliar | `/projects/furmiliar` |

Post source files and recommended canonical routes are:

| Source path below `src/posts` | Recommended canonical route |
| --- | --- |
| `2019/09/setting-up-DEV-on-manjaro-linux-for-hacktoberfest.mdx` | `/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest` |
| `2019/10/dev-notes-hacktoberfest-week-1.mdx` | `/posts/dev-notes-hacktoberfest-week-1` |
| `2019/10/adding-dev-badge-to-github-starter.mdx` | `/posts/adding-dev-badge-to-github-starter` |
| `2019/10/dev-notes-hacktoberfest-week-2-3.mdx` | `/posts/dev-notes-hacktoberfest-week-2-3` |
| `2020/05/i-have-a-portfolio-now.mdx` | `/posts/i-have-a-portfolio-now` |
| `2020/06/wsl2-setup-dev-to-with-linux-but-on-windows.mdx` | `/posts/wsl2-setup-dev-to-with-linux-but-on-windows` |
| `2020/08/commiticons-Identify-commits-with-avatars-via-actions.mdx` | `/posts/commiticons-identify-commits-with-avatars-via-actions` |

The Gatsby theme owns generated detail slugs, so source inspection cannot establish whether historical post URLs include date directories, preserve filename case, or require trailing slashes. Those aliases must be verified independently before redirects are specified.

## Structured Site Content

Home contains biography copy, DeepSource and timeline links, PDF and text resume downloads, 15 favorite technologies, five social/contact links, three selected projects, four recent posts, and calls to the Projects and Posts indexes.

About contains biography prose, a portrait, four experience records, four volunteering records, and two education records.

Uses contains an introduction and grouped lists for editor configuration, browser extensions, and desktop applications, with extensive external links and attribution.

Social/contact entries are email, GitHub, LinkedIn, Twitter, and DEV Community. Timeline is linked from Home but commented out in the social component.

The footer attributes the site to Yash Dave and the Terminal Gatsby theme by Paul Scanlon. This is authored historical content, though whether theme attribution remains in the new site is an editorial decision after faithful import.

## Site Metadata

- Name: `Amorpheuz's Portfolio`
- Description: `A blog and portfolio site for Yash Dave`
- Site URL: `https://amorpheuz.dev`
- Language: `en`
- Site image: `/images/favicon-128x128.png`
- Profile image: `/images/favicon-64x64.png`
- Keywords: tech, blog, frontend developer, data scientist, frontend dev, amorpheuz, yash dave, react dev, javascript dev
- Existing Gatsby plugins produce canonical links, sitemap, and robots directives.

## Local Assets

The corpus includes:

- PDF and plain-text resumes under `/documents`.
- Two portrait images.
- Four favicon sizes plus `favicon.ico`.
- Twelve referenced project screenshots covering Admission System, Intelligent Donor, GadgetCMS, and Furmiliar.
- No local images for Onion Rooting or Commiticons.

Unused or indirectly used assets include `yash_256.jpg` and the 16px and 32px favicons. All twelve project screenshots are referenced.

Remote media includes three Giphy images in the Manjaro post, two Giphy images in the portfolio announcement, one practicaldev S3 image in the DEV badge post, and one Imgur GIF in the Commiticons project. Migration must preserve the authored references or deliberately archive them locally without changing content meaning.

## Translation Requirements

The authored files are MDX v1 mixed with Gatsby, React, Theme UI, and theme-provided global components. Migration cannot copy them directly into Nuxt Content. It must translate:

- JSX layout and Theme UI components into Markdown/MDC or Nuxt page components.
- `SourceList` render-prop queries into Nuxt Content collection queries.
- Gatsby `fields.slug` into explicit canonical paths or slugs.
- Theme navigation discovery into explicit navigation data.
- Runtime date formatting and resume filename expressions into deterministic Vue/application behavior.
- Theme color mixing, inline SVG chrome, and responsive `sx` objects into minimal Nuxt UI presentation or later styling work.
- Route-relative static references into root-relative public asset URLs.
- Gatsby canonical, sitemap, robots, and metadata plugins into Nuxt equivalents.

Code fences containing GitHub Actions `${{ ... }}` expressions must remain literal code. URLs inside prose describing other applications, such as `/Comments`, must not be mistaken for portfolio routes.

## Data Quality Caveats

Faithful import means these are preserved rather than silently repaired:

- Stale biography, employment, tools, and “Present” date claims.
- Mixed tag casing and overlapping tag vocabulary.
- Historical spelling and grammar errors.
- A malformed `[Dev.to](Dev.to)` link. The owner repaired it before cutover, since it resolved to a Missing route.
- Old or retired external documentation, product, API, and `http` links.
- Substantial but non-identical Commiticons post/project duplication.
- Brittle relative image and resume paths.
- Case-sensitive source filenames in two post slugs.

The plain-text resume contains newer profile and employment information than the page copy. That conflict belongs to the later content-refresh effort, not this faithful migration.

## Completeness Risks

- Exact legacy post paths and slash behavior require historical/live verification.
- The Gatsby theme's ordering contract is not explicit in repository code, so “first three” projects and “recent four” posts require either theme verification or an explicit new ordering contract.
- Remote media durability is unknown.
- The PDF and text resumes may differ; binary PDF content was not compared semantically.
- Theme-generated routes or metadata beyond authored source and configured plugins may exist.
