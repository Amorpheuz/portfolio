import { describe, expect, it } from 'vitest'
import {
  collectAuthoredDashes,
  collectAuthoredEmoji,
  collectComponentDashes,
  collectComponentEmoji,
  collectCorpusReferences,
  dashesIn,
  dataDestinations,
  deriveExternalDestinations,
  emojiIn,
  isInternalDestination,
  isProbeableDestination,
  markdownDestinations
} from '../../lib/content.corpus'

describe('Authored link extraction', () => {
  it('reads inline links, images, and raw HTML in document order', () => {
    expect(markdownDestinations([
      'Text with [a link](https://example.com/one) and ![art](/images/two.png).',
      '<a href="https://example.com/three">three</a> and <img src="/images/four.png" alt="four">'
    ].join('\n\n'))).toEqual([
      'https://example.com/one',
      '/images/two.png',
      'https://example.com/three',
      '/images/four.png'
    ])
  })

  // Authored technical content quotes URLs that were never links, so code stays literal.
  it('ignores destinations inside fenced and inline code', () => {
    expect(markdownDestinations([
      'Inline `[Test](google.com)` stays prose.',
      '```md',
      '[Fenced](https://example.com/fenced)',
      '```',
      '[Real](https://example.com/real)'
    ].join('\n'))).toEqual(['https://example.com/real'])
  })

  // A destination is preserved exactly as authored: balanced parentheses belong to the
  // URL, a title does not, and a bare word that was never absolute stays a bare word.
  it('preserves each destination exactly as authored', () => {
    expect(markdownDestinations([
      '[tr](https://en.wikipedia.org/wiki/Tr_(Unix))',
      '[titled](https://example.com/titled "A title")',
      '[bracketed](<https://example.com/spaced path>)',
      '[Dev.to](Dev.to)'
    ].join('\n\n'))).toEqual([
      'https://en.wikipedia.org/wiki/Tr_(Unix)',
      'https://example.com/titled',
      'https://example.com/spaced path',
      'Dev.to'
    ])
  })

  // The margin links a project's source and live site from its frontmatter, so those
  // leave the site as surely as a body link does. Its `image` does not: no page links it.
  it('reads the source and live site a project\'s frontmatter addresses, ahead of its body', () => {
    expect(markdownDestinations([
      '---',
      'title: Furmiliar',
      'image: /images/projects/furmiliar/furmiliar-general.png',
      'sourceUrl: https://github.com/Amorpheuz/fur-miliar',
      'liveUrl: https://furmiliar.amorpheuz.dev/',
      '---',
      '',
      'Checkout the project at [its site](https://furmiliar.amorpheuz.dev/).'
    ].join('\n'))).toEqual([
      'https://github.com/Amorpheuz/fur-miliar',
      'https://furmiliar.amorpheuz.dev/',
      'https://furmiliar.amorpheuz.dev/'
    ])
  })
})

describe('Authored data destinations', () => {
  it('reads every addressed field and the site profile identities', () => {
    expect(dataDestinations({
      kind: 'site',
      url: 'https://amorpheuz.dev',
      profiles: ['https://github.com/Amorpheuz'],
      portrait: { src: '/images/yash_512.jpg' },
      items: [{ label: 'Home', to: '/' }],
      employer: { href: 'https://deepsource.io/' },
      pdfUrl: '/resume.pdf'
    })).toEqual([
      'https://github.com/Amorpheuz',
      '/images/yash_512.jpg',
      '/',
      'https://deepsource.io/',
      '/resume.pdf'
    ])
  })
})

describe('Emoji detection', () => {
  it('finds each emoji whole, including flags, keycaps, skin tones and joined sequences', () => {
    expect(emojiIn('Done! 🎉 From 🇮🇳, step 1️⃣, 👍🏽 by 👨‍💻 ✍')).toEqual(['🎉', '🇮🇳', '1️⃣', '👍🏽', '👨‍💻', '✍'])
  })

  // The legal marks are symbols copy may set as text; a heart is an emoji like any other.
  it('allows the copyright, registered and trademark symbols', () => {
    expect(emojiIn('© 2020 Brand® and Name™ ©️')).toEqual([])
  })

  it('finds hearts, alone or joined into a longer emoji', () => {
    expect(emojiIn('♥ ❤ ❤️ ❤️‍🔥 💙')).toEqual(['♥', '❤', '❤️', '❤️‍🔥', '💙'])
  })

  it('leaves prose and text emoticons alone', () => {
    expect(emojiIn('Looks like you made it here! :P and :D')).toEqual([])
  })
})

describe('Dash detection', () => {
  it('finds the em and en dashes, and the two marks a reader cannot tell from them', () => {
    expect(dashesIn('Aug 2021 — Present, 2019–2020, a ― and a −'))
      .toEqual(['—', '–', '―', '−'])
  })

  // The design's own separator, and the punctuation a hyphen shares a page with.
  it('leaves the hyphen and the characters built from one alone', () => {
    expect(dashesIn('Dev Diary - Hacktoberfest 2019, a well-written page, a --flag')).toEqual([])
  })
})

describe('Destination classification', () => {
  it('separates internal paths, probeable destinations, and preserved oddities', () => {
    expect(isInternalDestination('/projects/furmiliar')).toBe(true)
    expect(isInternalDestination('https://example.com/')).toBe(false)
    expect(isInternalDestination('Dev.to')).toBe(false)

    expect(isProbeableDestination('https://example.com/')).toBe(true)
    expect(isProbeableDestination('http://docs.dev.to/')).toBe(true)
    expect(isProbeableDestination('mailto:connect@amorpheuz.dev')).toBe(false)
    expect(isProbeableDestination('Dev.to')).toBe(false)
  })
})

describe('Authored corpus', () => {
  it('attributes every reference to the authored file that carries it', async () => {
    const references = await collectCorpusReferences()
    const sources = new Set(references.map(reference => reference.source))

    expect(references.length).toBeGreaterThan(0)
    expect([...sources].every(source => source.startsWith('content/'))).toBe(true)
    expect(sources.has('content/pages/uses.md')).toBe(true)
    expect(sources.has('content/data/socials.yml')).toBe(true)
  })

  it('derives a deduplicated external inventory ordered for review', async () => {
    const destinations = await deriveExternalDestinations()

    expect(destinations.map(destination => destination.href))
      .toEqual(destinations.map(destination => destination.href).toSorted())
    expect(destinations.every(destination => !isInternalDestination(destination.href))).toBe(true)
    expect(new Set(destinations.map(destination => destination.href)).size).toBe(destinations.length)

    const checkout = destinations.find(destination => destination.href === 'https://github.com/actions/checkout')
    expect(checkout?.sources).toEqual([
      'content/posts/commiticons-identify-commits-with-avatars-via-actions.md',
      'content/projects/commiticons.md'
    ])
  })

  // The design system's emoji rule: titles and copy carry none, and a body keeps its
  // tone as a text emoticon. Each finding names the file, line and emoji to fix.
  it('carries no emoji anywhere in the authored corpus', async () => {
    expect(await collectAuthoredEmoji()).toEqual([])
  })

  // The rule covers the site's own pages and chrome too, the footer included: it
  // carries the copyright rather than a heart.
  it('carries no emoji in the site components', async () => {
    expect(await collectComponentEmoji()).toEqual([])
  })

  /*
   * The design system's dash rule: no em or en dash anywhere, with a hyphen and spaces
   * for the ranges and title separators that would otherwise reach for one. It is held
   * over the same three surfaces the emoji rule is — authored documents, data records,
   * and the copy the site's own sources carry — because a rule about how the site is
   * written has nothing to say about which file the words were typed into.
   */
  it('carries no em or en dash anywhere in the authored corpus', async () => {
    expect(await collectAuthoredDashes()).toEqual([])
  })

  it('carries no em or en dash in the site components', async () => {
    expect(await collectComponentDashes()).toEqual([])
  })
})
