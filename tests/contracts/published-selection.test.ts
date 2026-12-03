import { describe, expect, it } from 'vitest'
import {
  formatPublishedDate,
  formatPublishedDateWithinYear,
  formatPublishedMonth,
  formatPublishedMonthWithinYear,
  formatPublishedYear,
  groupPublishedByYear,
  selectContentsEntries,
  selectCurrentHeading,
  selectHomeDocuments,
  selectNeighbours,
  selectPublishedDocuments
} from '../../app/utils/publishedDocuments'

// Posts and projects share one selection contract, so one suite covers both Collection
// indexes and the Home selections taken from them.
const documents = [
  { slug: 'zebra', publishedAt: '2019-10-12', draft: false },
  { slug: 'alpha', publishedAt: '2019-10-12', draft: false },
  { slug: 'newest-draft', publishedAt: '2025-01-01', draft: true },
  { slug: 'oldest', publishedAt: '2019-09-30', draft: false }
]

describe('Published document selection', () => {
  it('excludes drafts and orders by publication date descending then Canonical slug ascending', () => {
    expect(selectPublishedDocuments(documents).map(document => document.slug)).toEqual([
      'alpha',
      'zebra',
      'oldest'
    ])
  })

  it('takes Home selections from that same deterministic result', () => {
    expect(selectHomeDocuments(documents).documents.map(document => document.slug)).toEqual([
      'alpha',
      'zebra',
      'oldest'
    ])
  })

  it('does not mutate the collection result supplied by Nuxt Content', () => {
    selectPublishedDocuments(documents)

    expect(documents.map(document => document.slug)).toEqual([
      'zebra',
      'alpha',
      'newest-draft',
      'oldest'
    ])
  })
})

/** `count` published documents a day apart, newest first by slug `d1`, `d2`, ... */
function publishedRun(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    slug: `d${index + 1}`,
    publishedAt: `2020-01-${String(28 - index).padStart(2, '0')}`,
    draft: false
  }))
}

describe('Home selection', () => {
  it('lists at most seven documents, newest first, and says when the collection has more', () => {
    const selection = selectHomeDocuments(publishedRun(8))

    expect(selection.documents.map(document => document.slug)).toEqual(['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'])
    expect(selection.hasMore).toBe(true)
  })

  it('has nothing more to offer when exactly seven are published', () => {
    const selection = selectHomeDocuments(publishedRun(7))

    expect(selection.documents).toHaveLength(7)
    expect(selection.hasMore).toBe(false)
  })

  it('does not count a draft as more', () => {
    const selection = selectHomeDocuments([...publishedRun(7), { slug: 'draft', publishedAt: '2099-01-01', draft: true }])

    expect(selection.documents.map(document => document.slug)).not.toContain('draft')
    expect(selection.hasMore).toBe(false)
  })
})

describe('Published detail neighbours', () => {
  it('pairs a document with the next older and the next newer in the same deterministic order', () => {
    const neighbours = selectNeighbours(publishedRun(3), 'd2')

    expect(neighbours.older?.slug).toBe('d3')
    expect(neighbours.newer?.slug).toBe('d1')
  })

  it('omits the side a document at either end of its collection does not have', () => {
    expect(selectNeighbours(publishedRun(3), 'd1')).toEqual({ older: publishedRun(3)[1] })
    expect(selectNeighbours(publishedRun(3), 'd3')).toEqual({ newer: publishedRun(3)[1] })
    expect(selectNeighbours(publishedRun(1), 'd1')).toEqual({})
  })

  it('breaks a shared publication date by Canonical slug, as the indexes do', () => {
    const neighbours = selectNeighbours(documents, 'zebra')

    expect(neighbours.newer?.slug).toBe('alpha')
    expect(neighbours.older?.slug).toBe('oldest')
  })

  it('never offers a draft as a neighbour', () => {
    expect(selectNeighbours(documents, 'alpha').newer).toBeUndefined()
  })

  it('offers nothing for a slug the collection does not publish', () => {
    expect(selectNeighbours(documents, 'missing')).toEqual({})
  })
})

describe('Published detail dates', () => {
  it('dates a document as the day, the month in full, then the year', () => {
    expect(formatPublishedDate('2020-06-17')).toBe('17 June 2020')
    expect(formatPublishedDate('2019-10-07')).toBe('7 October 2019')
  })

  it('reads the calendar date as written, whatever the build machine\'s time zone', () => {
    expect(formatPublishedDate('2019-12-31')).toBe('31 December 2019')
  })
})

describe('Index row dates', () => {
  it('dates a post by its short month and year', () => {
    expect(formatPublishedMonth('2020-08-12')).toBe('Aug 2020')
    expect(formatPublishedMonth('2019-09-30')).toBe('Sep 2019')
  })

  it('dates a project by its year alone', () => {
    expect(formatPublishedYear('2021-05-17')).toBe('2021')
  })

  // The calendar date is the author's, so a date near midnight never moves a month.
  it('reads the calendar date as written, whatever the build machine\'s time zone', () => {
    expect(formatPublishedMonth('2020-01-01')).toBe('Jan 2020')
    expect(formatPublishedYear('2019-12-31')).toBe('2019')
  })
})

/**
 * The same two rows under a year section, which supplies the year so the date does not
 * repeat it.
 *
 * Both forms are held to the month vocabulary the year-bearing forms use, because the
 * two appear on the same site: September is "Sep" on Home and must stay "Sep" under a
 * year heading. British date order alone would give "Sept".
 */
describe('Index row dates within a year section', () => {
  it('dates a project by its month alone', () => {
    expect(formatPublishedMonthWithinYear('2021-05-17')).toBe('May')
    expect(formatPublishedMonthWithinYear('2019-09-30')).toBe('Sep')
  })

  it('dates a post by its day and month', () => {
    expect(formatPublishedDateWithinYear('2020-08-21')).toBe('21 Aug')
    expect(formatPublishedDateWithinYear('2019-09-30')).toBe('30 Sep')
  })

  it('leaves a single-digit day unpadded, as the month keeps its own width', () => {
    expect(formatPublishedDateWithinYear('2019-10-07')).toBe('7 Oct')
  })

  it('reads the calendar date as written, whatever the build machine\'s time zone', () => {
    expect(formatPublishedMonthWithinYear('2020-01-01')).toBe('Jan')
    expect(formatPublishedDateWithinYear('2019-12-31')).toBe('31 Dec')
  })
})

describe('Collection index year sections', () => {
  it('groups the published documents into years, newest year first', () => {
    expect(groupPublishedByYear(documents).map(section => section.year)).toEqual(['2019'])
  })

  it('keeps each year\'s documents in the collection\'s own deterministic order', () => {
    const sections = groupPublishedByYear([
      { slug: 'newest', publishedAt: '2021-05-17', draft: false },
      { slug: 'zebra', publishedAt: '2019-10-12', draft: false },
      { slug: 'alpha', publishedAt: '2019-10-12', draft: false },
      { slug: 'oldest', publishedAt: '2018-12-01', draft: false }
    ])

    expect(sections.map(section => [section.year, section.documents.map(document => document.slug)])).toEqual([
      ['2021', ['newest']],
      ['2019', ['alpha', 'zebra']],
      ['2018', ['oldest']]
    ])
  })

  // A draft has no year section of its own, and never opens one either.
  it('leaves drafts out, as the index itself does', () => {
    expect(groupPublishedByYear([
      { slug: 'published', publishedAt: '2019-10-12', draft: false },
      { slug: 'draft', publishedAt: '2025-01-01', draft: true }
    ])).toEqual([{ year: '2019', documents: [{ slug: 'published', publishedAt: '2019-10-12', draft: false }] }])
  })

  it('has no sections at all for a collection that publishes nothing', () => {
    expect(groupPublishedByYear([])).toEqual([])
  })
})

/**
 * The contents list, shaped the way the renderer hands the headings over: `h2`s at the
 * top level, each carrying its `h3`s. The fixture is the real table of contents of the
 * WSL2 post, trimmed, so the shape under test is one the corpus actually produces.
 */
const wsl2Headings = [
  { id: 'prerequisites', depth: 2, text: 'Prerequisites' },
  {
    id: 'installing-the-dev-communitys-prerequisites',
    depth: 2,
    text: 'Installing the DEV community’s prerequisites',
    children: [
      { id: 'ruby-rbenv', depth: 3, text: 'Ruby & rbenv' },
      { id: 'postgresql', depth: 3, text: 'PostgreSQL' }
    ]
  },
  { id: 'end-notes', depth: 2, text: 'End Notes' }
]

describe('Published detail contents', () => {
  it('lists every heading in the order the body renders them, each with the depth that indents it', () => {
    expect(selectContentsEntries(wsl2Headings)).toEqual([
      { id: 'prerequisites', depth: 2, text: 'Prerequisites' },
      { id: 'installing-the-dev-communitys-prerequisites', depth: 2, text: 'Installing the DEV community’s prerequisites' },
      { id: 'ruby-rbenv', depth: 3, text: 'Ruby & rbenv' },
      { id: 'postgresql', depth: 3, text: 'PostgreSQL' },
      { id: 'end-notes', depth: 2, text: 'End Notes' }
    ])
  })

  // One heading is the document's own structure showing through, not a contents list.
  it('offers no contents for a document with fewer than two headings', () => {
    expect(selectContentsEntries([wsl2Headings[0]!])).toEqual([])
    expect(selectContentsEntries([])).toEqual([])
    expect(selectContentsEntries()).toEqual([])
  })
})

/**
 * Which section the rail marks, from where the headings sit in the viewport. The reading
 * line stands a little below the top edge, so a section becomes current as its heading
 * arrives there rather than after it has gone.
 */
describe('Published detail reading position', () => {
  it('marks the last heading to have reached the reading line', () => {
    const positions = [
      { id: 'prerequisites', top: -420 },
      { id: 'installing-dev', top: 40 },
      { id: 'end-notes', top: 900 }
    ]

    expect(selectCurrentHeading(positions)).toBe('installing-dev')
  })

  // The lede is part of the first section as far as a reader is concerned.
  it('marks the first heading while the reader is still above it', () => {
    expect(selectCurrentHeading([
      { id: 'prerequisites', top: 700 },
      { id: 'end-notes', top: 1600 }
    ])).toBe('prerequisites')
  })

  it('marks nothing when the document has no headings', () => {
    expect(selectCurrentHeading([])).toBeUndefined()
  })

  /*
   * A reader who has scrolled as far as the page goes is reading its last section, even
   * though its heading never reaches the line: the page runs out of scroll before it
   * gets there, and the rail would otherwise settle a section short of where they are.
   */
  it('marks the last heading once the document can scroll no further', () => {
    expect(selectCurrentHeading([
      { id: 'installing-dev', top: -900 },
      { id: 'end-notes', top: 420 }
    ], { atDocumentEnd: true })).toBe('end-notes')
  })
})
