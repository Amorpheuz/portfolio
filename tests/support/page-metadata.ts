import type { PageSchemaType } from '../../app/composables/usePageSeo'
import { canonicalOrigin } from '../../contracts/routes.contract'
import { socialCardDimensions, socialCardMediaType, socialCardPathOf } from '../../contracts/social-card.contract'

/**
 * What a crawler reads out of one initial HTML document, and what each Canonical URL
 * must say. Two seams ask this question — the generated artifact on disk and the
 * response the Cloudflare-compatible preview actually serves — so the readers and the
 * fixed expectations live here once rather than being restated in each of them.
 *
 * Only values fixed by the contract are stated. Per-document descriptions and images
 * are authored facts, so each seam asserts their relationships — explicit, distinct,
 * and mirrored into both social surfaces — rather than a transcribed string.
 */

/** The site identity every canonical route but Home carries in its title. */
export const siteName = 'Yash Dave'

/** The approved social-card creator handle. */
export const creatorHandle = '@Amorpheuz'

/**
 * The Person node every canonical route carries unchanged. `sameAs` holds exactly the
 * approved profiles, so a profile added anywhere else has to be approved here first.
 */
export const stablePersonIdentity = {
  '@type': 'Person',
  '@id': `${canonicalOrigin}/#person`,
  'name': siteName,
  'url': `${canonicalOrigin}/`,
  'sameAs': [
    'https://github.com/Amorpheuz',
    'https://www.linkedin.com/in/Amorpheuz/',
    'https://x.com/Amorpheuz',
    'https://dev.to/amorpheuz'
  ]
}

/** Approved only as a structural fallback, so no canonical route may present it. */
export const globalFallbackDescription
  = 'Portfolio, projects, and technical writing by Yash Dave, a software engineer.'

/**
 * The Social card every canonical route carries: its exact URL, which is the route's
 * own name, and everything else a crawler reads about it.
 */
export const socialCard = {
  width: socialCardDimensions.width,
  height: socialCardDimensions.height,
  mediaType: socialCardMediaType
}

export function socialCardUrlOf(route: string): string {
  return `${canonicalOrigin}${socialCardPathOf(route)}`
}

export function socialCardAltPrefixOf(route: string): string {
  return `${new URL(canonicalOrigin).host} - ${pageTitleOf(route)}`
}

/**
 * The exact title contract for all 22 Canonical URLs. Home carries the site identity
 * alone; every other route suffixes it. A route absent from this map is a route whose
 * title nothing agreed on, so `expectedTitleOf` refuses it rather than falling back to
 * a shape check that any string ending in the suffix would satisfy.
 */
const documentTitles: ReadonlyMap<string, string> = new Map([
  ['/', 'Yash Dave - Senior Software Engineer'],
  ['/about', 'About'],
  ['/uses', 'Uses'],
  ['/uses/eave65', 'Swagkeys Eave65 Plus'],
  ['/projects', 'Projects'],
  ['/posts', 'Posts'],
  ['/projects/admission-system', 'University Admission System'],
  ['/projects/chavi-viz', 'chavi-viz'],
  ['/projects/commiticons', 'Commiticons'],
  ['/projects/cot', 'cot'],
  ['/projects/furmiliar', 'Furmiliar'],
  ['/projects/gadget-cms', 'GadgetCMS'],
  ['/projects/intelligent-donor', 'The Intelligent Donor'],
  ['/projects/onion-rooting', 'The Onion Rooting'],
  ['/projects/pin', 'pin'],
  ['/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest', 'Setting up Dev.to on Manjaro Linux for Hacktoberfest'],
  ['/posts/adding-dev-badge-to-github-starter', 'Adding the DEV badge to github.dev starter website'],
  ['/posts/dev-notes-hacktoberfest-week-1', 'Dev Diary - Hacktoberfest 2019, Week 1 - Regex & Ruby'],
  ['/posts/dev-notes-hacktoberfest-week-2-3', 'Dev Diary - Hacktoberfest 2019, Week 2 & 3 - Refactors and Bug Fixes!'],
  ['/posts/i-have-a-portfolio-now', 'I have a Portfolio now'],
  ['/posts/wsl2-setup-dev-to-with-linux-but-on-windows', 'WSL2 - Setup DEV.to with Linux but on Windows!'],
  ['/posts/commiticons-identify-commits-with-avatars-via-actions', 'Commiticons - Hashes are boring, Identify commits with Avatars via Actions']
])

/** The page's own title, as the page states it and as its Social card carries it. */
export function pageTitleOf(route: string): string {
  const title = documentTitles.get(route)

  if (title === undefined) {
    throw new Error(`No agreed title for the Canonical URL ${route}`)
  }

  return title
}

/**
 * The whole document title one route carries: its own title, then the site identity
 * after the design system's one title separator, a hyphen with spaces. Home states its
 * whole title itself and takes no suffix.
 */
export function expectedTitleOf(route: string): string {
  const title = pageTitleOf(route)

  return route === '/' ? title : `${title} - ${siteName}`
}

/** A post reaches both surfaces as an article; every other route is a website. */
export function isArticleRoute(route: string): boolean {
  return route.startsWith('/posts/')
}

/**
 * Posts are articles, projects keep the conservative document type, standard pages
 * describe themselves, and Home describes the site.
 */
export function expectedSchemaTypeOf(route: string): PageSchemaType {
  if (route === '/') {
    return 'WebSite'
  }

  if (isArticleRoute(route)) {
    return 'BlogPosting'
  }

  return route.startsWith('/projects/') ? 'CreativeWork' : 'WebPage'
}

/**
 * Metadata is a head concern, so a body that happens to quote a tag cannot satisfy or
 * break one of these readers.
 */
function headOf(html: string): string {
  return html.slice(0, html.indexOf('</head>'))
}

/**
 * A served title arrives escaped, and the contract is about the text a crawler reads,
 * not its encoding. Only the five predefined entities can appear in HTML text.
 */
function decodeText(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', '\'')
    .replaceAll('&amp;', '&')
}

export function documentTitle(html: string): string | undefined {
  const [, title] = /<title>(.*?)<\/title>/s.exec(headOf(html)) ?? []

  return title === undefined ? undefined : decodeText(title)
}

/**
 * Every occurrence, so a caller can prove a single-valued element appears exactly once
 * rather than merely appearing.
 */
export function metaContent(html: string, attribute: 'name' | 'property', key: string): string[] {
  const pattern = new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`, 'g')

  return [...headOf(html).matchAll(pattern)].map(([, content]) => decodeText(content!))
}

export function canonicalLinks(html: string): string[] {
  return [...headOf(html).matchAll(/<link rel="canonical" href="([^"]*)"/g)]
    .map(([, href]) => decodeText(href!))
}

export interface StructuredDataGraph {
  '@context': string
  '@graph': Record<string, unknown>[]
}

/**
 * `usePageSeo` escapes `<` so the payload cannot close its own script element. A
 * document with no structured data fails here rather than returning nothing, so
 * neither seam has to unwrap an absence it has no expectation for.
 */
export function structuredDataGraph(html: string): StructuredDataGraph {
  const [, json] = /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s.exec(html) ?? []

  if (json === undefined) {
    throw new Error('The document carries no structured data')
  }

  return JSON.parse(json.replaceAll('\\u003c', '<'))
}
