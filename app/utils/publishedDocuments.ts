export interface PublishableDocument {
  slug: string
  publishedAt: string
  draft?: boolean
}

export function selectPublishedDocuments<Document extends PublishableDocument>(
  documents: readonly Document[]
): Document[] {
  return documents
    .filter(document => !document.draft)
    .toSorted((left, right) => right.publishedAt.localeCompare(left.publishedAt)
      || left.slug.localeCompare(right.slug))
}

/** How many projects and how many posts Home lists before pointing at the full index. */
export const homeSelectionLimit = 7

export interface HomeSelection<Document> {
  documents: Document[]
  /** Whether the collection publishes more than Home lists, so an "All ..." link follows. */
  hasMore: boolean
}

/** The newest published documents Home lists, taken from the same deterministic order as the index. */
export function selectHomeDocuments<Document extends PublishableDocument>(
  documents: readonly Document[]
): HomeSelection<Document> {
  const publishedDocuments = selectPublishedDocuments(documents)

  return {
    documents: publishedDocuments.slice(0, homeSelectionLimit),
    hasMore: publishedDocuments.length > homeSelectionLimit
  }
}

export interface Neighbours<Document> {
  /** The document published just before, when there is one. */
  older?: Document
  /** The document published just after, when there is one. */
  newer?: Document
}

/**
 * The documents either side of one in its Route namespace, for the pager at the end of
 * a Published detail. They are read from the same deterministic order the index lists,
 * so the pager walks the collection exactly as the index does, a day's ties included.
 */
export function selectNeighbours<Document extends PublishableDocument>(
  documents: readonly Document[],
  slug: string
): Neighbours<Document> {
  const publishedDocuments = selectPublishedDocuments(documents)
  const index = publishedDocuments.findIndex(document => document.slug === slug)

  if (index < 0) {
    return {}
  }

  const older = publishedDocuments[index + 1]
  const newer = publishedDocuments[index - 1]

  return {
    ...(older && { older }),
    ...(newer && { newer })
  }
}

// British order gives the design's "17 June 2020" without assembling it by hand.
const publicationDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
})

/** A document's date on its Published detail: "17 June 2020". */
export function formatPublishedDate(date: string): string {
  return publicationDateFormatter.format(new Date(`${date}T00:00:00Z`))
}

const publicationMonthFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
})

/** A post's date in an index row: "Aug 2020". */
export function formatPublishedMonth(date: string): string {
  return publicationMonthFormatter.format(new Date(`${date}T00:00:00Z`))
}

/** A project's date in an index row: the year alone. */
export function formatPublishedYear(date: string): string {
  return date.slice(0, 4)
}

const publicationMonthOnlyFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  timeZone: 'UTC'
})

/** A project's date under a year section, which already carries the year: "May". */
export function formatPublishedMonthWithinYear(date: string): string {
  return publicationMonthOnlyFormatter.format(new Date(`${date}T00:00:00Z`))
}

const publicationDayFormatter = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  timeZone: 'UTC'
})

/**
 * A post's date under a year section: "21 Aug".
 *
 * British order over the same month names the year-bearing forms use, rather than an
 * `en-GB` formatter, which abbreviates September to "Sept". The same post reads "Sep
 * 2019" on Home, and one list may not rename a month the other spells out.
 */
export function formatPublishedDateWithinYear(date: string): string {
  const day = publicationDayFormatter.format(new Date(`${date}T00:00:00Z`))

  return `${day} ${formatPublishedMonthWithinYear(date)}`
}

/** One year's worth of a collection, as the Collection index sections it. */
export interface PublicationYear<Document> {
  /** The year, which is also the section's name. */
  year: string
  documents: Document[]
}

/**
 * A collection split into the year sections its index lists it under, newest year
 * first.
 *
 * The split is taken from the same deterministic order the index itself publishes, so
 * sectioning rearranges nothing: each year holds its documents in the order they would
 * have appeared in one flat list, and the years follow in the order their newest
 * document does.
 */
export function groupPublishedByYear<Document extends PublishableDocument>(
  documents: readonly Document[]
): PublicationYear<Document>[] {
  const sections: PublicationYear<Document>[] = []

  for (const document of selectPublishedDocuments(documents)) {
    const year = formatPublishedYear(document.publishedAt)
    const current = sections.at(-1)

    if (current?.year === year) {
      current.documents.push(document)
    } else {
      sections.push({ year, documents: [document] })
    }
  }

  return sections
}

/** One heading of a rendered body, as the renderer's table of contents hands it over. */
export interface DocumentHeading {
  id: string
  depth: number
  text: string
  /** The `h3`s under an `h2`; the renderer nests them rather than listing them flat. */
  children?: DocumentHeading[]
}

/** One line of a Published detail's contents list. */
export interface ContentsEntry {
  id: string
  depth: number
  text: string
}

/** Every heading in the order the reader meets them, an `h3` following the `h2` it sits under. */
function flattenHeadings(headings: readonly DocumentHeading[]): ContentsEntry[] {
  return headings.flatMap(({ id, depth, text, children }) => [
    { id, depth, text },
    ...flattenHeadings(children ?? [])
  ])
}

/**
 * A document's contents list: its body headings flattened, because the list indents an
 * `h3` rather than nesting it.
 *
 * A document with a single heading gets none. A list of one entry says nothing a reader
 * cannot see from the page itself, so it is the document's own structure showing
 * through rather than a way around it.
 */
export function selectContentsEntries(headings: readonly DocumentHeading[] = []): ContentsEntry[] {
  const entries = flattenHeadings(headings)

  return entries.length > 1 ? entries : []
}

/**
 * How far below the top of the viewport a heading counts as the one being read. It
 * stands off the edge by about a heading's own height, so a section becomes current as
 * its heading arrives rather than once it has already scrolled away.
 */
export const contentsReadingLine = 96

/** Where one heading sits in the viewport: its distance from the top edge, which goes negative above it. */
export interface HeadingPosition {
  id: string
  top: number
}

/**
 * The heading a reader is under: the last one to have passed the reading line, or the
 * first heading while they are still above all of them, since the lede belongs to the
 * section it opens.
 *
 * The end of the document is the one place the line cannot answer. A page stops
 * scrolling with its last section on screen and that section's heading still below the
 * line, so the reader would be left marked a section behind where they are reading —
 * and an entry they had just pressed would slide back off under them.
 */
export function selectCurrentHeading(
  positions: readonly HeadingPosition[],
  { atDocumentEnd = false }: { atDocumentEnd?: boolean } = {}
): string | undefined {
  if (atDocumentEnd) {
    return positions.at(-1)?.id
  }

  const passed = positions.findLast(position => position.top <= contentsReadingLine)

  return (passed ?? positions[0])?.id
}
