import { describe, expect, it } from 'vitest'
import { sectionUsesDefinitions, usesSectionTag } from '../../lib/content.uses'
import type { BodyNode } from '../../lib/content.figures'

// The Browser section of `content/pages/uses.md` as the Markdown parser hands it over:
// the section name, then the tools as a list. A section may carry a sentence introducing
// it under its name, so this one is given one.
const browser: BodyNode[] = [
  ['h2', { id: 'browser' }, 'Browser'],
  ['p', {}, 'A sentence introducing the section.'],
  ['ul', {},
    ['li', {}, ['a', { href: 'https://www.google.com/chrome/', rel: ['nofollow'] }, 'Chrome'], ' - My browser, kept to a single extension.'],
    ['li', {}, ['a', { href: 'https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh', rel: ['nofollow'] }, 'uBlock Origin Lite'], ' - Blocks ads. Any devtools I need are installed per project instead.']
  ]
]

describe('Uses definitions', () => {
  it('turns a section into its margin section, keeping the introduction above the list', () => {
    expect(sectionUsesDefinitions(browser)).toEqual([
      [usesSectionTag, { title: 'Browser', titleId: 'browser' },
        ['p', {}, 'A sentence introducing the section.'],
        ['dl', {},
          ['div', {},
            ['dt', {}, ['a', { href: 'https://www.google.com/chrome/', rel: ['nofollow'], class: 'plain-link' }, 'Chrome']],
            ['dd', {}, 'My browser, kept to a single extension.']
          ],
          ['div', {},
            ['dt', {}, ['a', { href: 'https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh', rel: ['nofollow'], class: 'plain-link' }, 'uBlock Origin Lite']],
            ['dd', {}, 'Blocks ads. Any devtools I need are installed per project instead.']
          ]
        ]
      ]
    ])
  })

  /*
   * The separator is a hyphen with spaces around it, and an entry's own name may contain
   * one: "WSL - Ubuntu" is the authored text of a single link. Only the text the author
   * wrote between the links can separate a name from its description, so the rule reads
   * the item's own text nodes and never descends into one.
   */
  it('splits on the item’s own text, never inside a link whose words contain the separator', () => {
    const [[, , list]] = sectionUsesDefinitions([
      ['h2', { id: 'command-line' }, 'Command line'],
      ['ul', {},
        ['li', {}, ['a', { href: 'https://learn.microsoft.com/en-us/windows/wsl/' }, 'WSL - Ubuntu'], ' - All my development on Windows happens here now.']
      ]
    ]) as [[string, object, [string, object, BodyNode]]]

    expect(list).toEqual(['dl', {},
      ['div', {},
        ['dt', {}, ['a', { href: 'https://learn.microsoft.com/en-us/windows/wsl/', class: 'plain-link' }, 'WSL - Ubuntu']],
        ['dd', {}, 'All my development on Windows happens here now.']
      ]
    ])
  })

  // The Terminal entry: a name that is words and a link, and a nested list of the
  // terminal and shell each machine runs, whose links stay prose links.
  it('keeps every word and link in a name and carries a nested list into the description', () => {
    const [[, , list]] = sectionUsesDefinitions([
      ['h2', { id: 'command-line' }, 'Command line'],
      ['ul', {},
        ['li', {},
          'Terminal with ',
          ['a', { href: 'https://starship.rs/' }, 'Starship'],
          ' - The prompt is the same on both machines.\n',
          ['ul', {},
            ['li', {}, ['a', { href: 'https://github.com/microsoft/terminal' }, 'Windows Terminal'], ' running ', ['code', {}, 'bash'], ' in WSL.'],
            ['li', {}, ['a', { href: 'https://ghostty.org/' }, 'Ghostty'], ' running ', ['code', {}, 'zsh'], ' on macOS.']
          ]
        ]
      ]
    ]) as [[string, object, [string, object, BodyNode]]]

    expect(list).toEqual(['dl', {},
      ['div', {},
        ['dt', {},
          'Terminal with ',
          ['a', { href: 'https://starship.rs/', class: 'plain-link' }, 'Starship']
        ],
        ['dd', {},
          'The prompt is the same on both machines.\n',
          ['ul', {},
            ['li', {}, ['a', { href: 'https://github.com/microsoft/terminal' }, 'Windows Terminal'], ' running ', ['code', {}, 'bash'], ' in WSL.'],
            ['li', {}, ['a', { href: 'https://ghostty.org/' }, 'Ghostty'], ' running ', ['code', {}, 'zsh'], ' on macOS.']
          ]
        ]
      ]
    ])
  })

  /*
   * A section runs from its name to the end of its list. The page's opening and its
   * closing credit are the page's own words, so they stay where the author put them
   * rather than being swept into the section above or below them. The opening's title
   * stands on its own, and the words under it read beside "Setup" in the margin.
   */
  it('leaves the page’s opening and closing words outside every section', () => {
    expect(sectionUsesDefinitions([
      ['h1', { id: 'uses' }, 'Uses'],
      ['p', {}, 'This page lists everything that I use.'],
      ['h2', { id: 'editor' }, 'Editor'],
      ['ul', {}, ['li', {}, 'Editor - ', ['a', { href: 'https://zed.dev/' }, 'Zed'], ', my editor of choice.']],
      ['p', {}, 'Inspired by a DEV post.']
    ])).toEqual([
      ['section', { 'class': 'uses-opening page-opening', 'aria-label': 'Introduction' },
        ['h1', { id: 'uses' }, 'Uses'],
        ['div', { class: 'uses-introduction margin-grid' },
          ['div', { class: 'margin-name' }, 'Setup'],
          ['div', { class: 'uses-introduction-copy' },
            ['p', {}, 'This page lists everything that I use.']
          ]
        ]
      ],
      [usesSectionTag, { title: 'Editor', titleId: 'editor' },
        ['dl', {},
          ['div', {},
            ['dt', {}, 'Editor'],
            ['dd', {}, ['a', { href: 'https://zed.dev/' }, 'Zed'], ', my editor of choice.']
          ]
        ]
      ],
      ['div', { class: 'column-note' },
        ['p', {}, 'Inspired by a DEV post.']
      ]
    ])
  })

  /*
   * The page has three places to put something: before the first section, inside one,
   * and after the last. Words between two sections belong to none of them, and the
   * closing bucket would carry them to the foot of the page — the author's paragraph
   * silently several sections away from where they wrote it. Refused instead.
   */
  it('refuses words between two sections rather than moving them to the page’s foot', () => {
    expect(() => sectionUsesDefinitions([
      ['h2', { id: 'editor' }, 'Editor'],
      ['ul', {}, ['li', {}, 'Editor - a description.']],
      ['p', {}, 'A stray paragraph between two sections.'],
      ['h2', { id: 'browser' }, 'Browser'],
      ['ul', {}, ['li', {}, 'Chrome - a description.']]
    ])).toThrow(/Browser/)
  })

  /*
   * Every entry is a name and a description. An entry the author left without a
   * separator has no name to set in the column, and a definition list with a silently
   * empty term reads as a rendering fault rather than as the authoring one it is.
   */
  it('refuses an entry that names nothing, rather than emitting an empty term', () => {
    expect(() => sectionUsesDefinitions([
      ['h2', { id: 'editor' }, 'Editor'],
      ['ul', {}, ['li', {}, 'My editor of choice is ', ['a', { href: 'https://zed.dev/' }, 'Zed'], '.']]
    ])).toThrow(/Editor/)
  })
})
