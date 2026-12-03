import type { PortfolioDataRecord } from '../../lib/content.schema'
import { socialCardAlt, type SocialCardSubject } from '../../contracts/social-card.contract'

type SiteRecord = Extract<PortfolioDataRecord, { kind: 'site' }>

/**
 * The structured-data type a canonical HTML route claims. Home describes the site,
 * standard pages describe themselves, and the two published collections keep the
 * conservative document types the content model can actually support.
 */
export type PageSchemaType = 'WebSite' | 'WebPage' | 'BlogPosting' | 'CreativeWork'

interface PageMetadata {
  title: string
  /**
   * The explicit factual description of this route. Every canonical HTML route
   * supplies one; the approved global description exists only as a structural
   * fallback so a new route can never ship with no description at all.
   */
  description?: string
  path: string
  schemaType: PageSchemaType
  image?: string
  imageAlt?: string
  publishedAt?: string
  updatedAt?: string
  tags?: string[]
}

function absoluteUrl(site: SiteRecord, path: string): string {
  return new URL(path, site.url).toString()
}

function canonicalUrlOf(site: SiteRecord, page: PageMetadata): string {
  return absoluteUrl(site, page.path)
}

function descriptionOf(site: SiteRecord, page: PageMetadata): string {
  return page.description ?? site.description
}

/** A post is the one document type with article semantics in both surfaces. */
function isArticle(schemaType: PageSchemaType): boolean {
  return schemaType === 'BlogPosting'
}

/**
 * What this route's Social card is drawn from.
 *
 * The card is the page's own opening block, so it is built from the same facts the page
 * opens with: its title, and whatever its margin says about itself. A post carries its
 * publication date in the form its Published detail prints, and a project carries the
 * word it is one of.
 *
 * A document's frontmatter image is deliberately not consulted. For every project it is
 * the first screenshot in the body — 1920×927, which is not the 1.91:1 a card wants, and
 * platforms crop it wherever they like. It stays an authored fact about the document and
 * reaches the structured data below, but it is no longer what anyone sees when the page
 * is shared.
 */
function socialCardSubjectOf(site: SiteRecord, page: PageMetadata): SocialCardSubject & { origin: string } {
  return {
    title: page.title,
    origin: new URL(site.url).host,
    ...isArticle(page.schemaType) && page.publishedAt ? { date: formatPublishedDate(page.publishedAt) } : {},
    // Projects are the one Published detail that is not an article, and the type they
    // keep is what names them: `CreativeWork` is a project and nothing else is.
    ...page.schemaType === 'CreativeWork' ? { kind: 'Project' as const } : {}
  }
}

/**
 * The one authority for what a canonical HTML route tells search engines and social
 * platforms: its title, explicit description, absolute slashless self-canonical URL,
 * matching social metadata, and page-specific structured data. Missing route
 * responses deliberately do not use it, so nothing here can compete with a real
 * resource.
 */
export function usePageSeo(site: SiteRecord, page: PageMetadata) {
  const canonicalUrl = canonicalUrlOf(site, page)
  const description = descriptionOf(site, page)
  const article = isArticle(page.schemaType)
  /*
   * A hyphen with spaces, which is the design system's one title separator. It read as
   * a pipe until the sweep in ticket 13, where the owner chose to apply the rule to the
   * document title too: a pipe is not a dash, so the rule did not strictly reach it,
   * but it was the last separator on the site that was not a hyphen — the Social card
   * already names its route as "amorpheuz.dev - <title>". Home states its own whole
   * title and takes no suffix at all.
   */
  const documentTitle = page.path === '/' ? page.title : `${page.title} - ${site.name}`

  /*
   * The route's Social card, drawn at build time and stated in both social surfaces.
   *
   * This is the one piece of social metadata the composable does not write itself: the
   * module owns the card's URL, because only the build that draws the image knows what
   * it is addressed by. It is still decided here, for every canonical route at once, so
   * a route cannot ship with a preview nobody chose — and the card's alternative text,
   * its size and what it is drawn from are all the contract's.
   */
  const card = socialCardSubjectOf(site, page)

  defineOgImage('SocialCard', card, { alt: socialCardAlt(card) })

  useHead({
    title: documentTitle,
    link: [{ rel: 'canonical', href: canonicalUrl }],
    script: [{
      key: 'page-structured-data',
      type: 'application/ld+json',
      innerHTML: renderStructuredData(site, page)
    }]
  })

  useSeoMeta({
    title: documentTitle,
    description,
    ogTitle: documentTitle,
    ogDescription: description,
    ogType: article ? 'article' : 'website',
    ogUrl: canonicalUrl,
    ogSiteName: site.name,
    // The image tags are the Social card's, written by the module from the call above.
    twitterTitle: documentTitle,
    twitterDescription: description,
    twitterCreator: site.creatorHandle,
    articlePublishedTime: article ? page.publishedAt : undefined,
    articleModifiedTime: article ? page.updatedAt : undefined,
    articleAuthor: article ? [site.owner] : undefined,
    articleTag: article ? page.tags : undefined
  })
}

/**
 * The stable identity plus this route's own node. Only validated facts appear:
 * `sameAs` holds exactly the approved profiles, and an optional date, tag, or image
 * is omitted rather than filled in with the Social preview fallback, which describes
 * the site rather than the document.
 */
function renderStructuredData(site: SiteRecord, page: PageMetadata): string {
  const homeUrl = `${site.url}/`
  const personId = `${homeUrl}#person`
  const websiteId = `${homeUrl}#website`
  const canonicalUrl = canonicalUrlOf(site, page)
  const description = descriptionOf(site, page)

  const person = {
    '@type': 'Person',
    '@id': personId,
    'name': site.owner,
    'url': homeUrl,
    'sameAs': site.profiles
  }

  const pageNode = page.schemaType === 'WebSite'
    ? {
        '@type': 'WebSite',
        '@id': websiteId,
        'url': homeUrl,
        'name': site.name,
        description,
        'inLanguage': site.language,
        'publisher': { '@id': personId }
      }
    : {
        '@type': page.schemaType,
        '@id': `${canonicalUrl}#${page.schemaType.toLowerCase()}`,
        ...isArticle(page.schemaType) ? { headline: page.title } : {},
        'name': page.title,
        description,
        'url': canonicalUrl,
        'inLanguage': site.language,
        'isPartOf': { '@id': websiteId },
        ...page.publishedAt ? { datePublished: page.publishedAt } : {},
        ...page.updatedAt ? { dateModified: page.updatedAt } : {},
        ...page.tags?.length ? { keywords: page.tags } : {},
        ...page.image && page.imageAlt
          ? {
              image: {
                '@type': 'ImageObject',
                'url': absoluteUrl(site, page.image),
                'caption': page.imageAlt
              }
            }
          : {},
        'author': { '@id': personId }
      }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [person, pageNode] })
    .replaceAll('<', '\\u003c')
}
