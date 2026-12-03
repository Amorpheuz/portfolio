import { describe, expect, it } from 'vitest'
import { figureTag } from '../../lib/content.figures'
import type { BodyNode } from '../../lib/content.figures'
import { markNewTabLinks, newTabLabel, newTabNotice, opensInNewTab } from '../../lib/content.links'
import { sectionUsesDefinitions } from '../../lib/content.uses'

const origin = 'https://amorpheuz.dev'

describe('Which links open a new tab', () => {
  it.each([
    ['another origin', 'https://www.harness.io/'],
    ['another origin over plain HTTP', 'http://example.com/'],
    ['a subdomain of the site, which is another origin', 'https://timeline.amorpheuz.dev/'],
    ['another origin written without a scheme', '//dev.to/amorpheuz'],
    ['the Published resume', '/resume.pdf'],
    ['the Published resume written out in full', 'https://amorpheuz.dev/resume.pdf']
  ])('opens %s in a new tab', (_, href) => {
    expect(opensInNewTab(href, origin)).toBe(true)
  })

  it.each([
    ['a page of the site', '/posts/i-have-a-portfolio-now'],
    ['a page of the site written out in full', 'https://amorpheuz.dev/'],
    ['an anchor on the page', '#prerequisites'],
    ['a mail address', 'mailto:connect@amorpheuz.dev'],
    ['a destination authored as a bare word, which resolves on the site', 'Dev.to'],
    ['the Published resume in its Markdown form', '/resume.md']
  ])('leaves %s in the tab it is in', (_, href) => {
    expect(opensInNewTab(href, origin)).toBe(false)
  })
})

describe('A new-tab link\'s name', () => {
  it('is the words on screen, white space collapsed, then the notice', () => {
    expect(newTabLabel('  resume\n  (PDF) ')).toBe(`resume (PDF)${newTabNotice}`)
  })

  it('says the notice once', () => {
    expect(newTabLabel(`Harness${newTabNotice}`)).toBe(`Harness${newTabNotice}`)
  })
})

describe('Marking a body\'s new-tab links', () => {
  it('sets the target, adds to the parser\'s rel, and names the link, leaving its words alone', () => {
    expect(markNewTabLinks([
      ['p', {}, 'I work at ', ['a', { href: 'https://www.harness.io/', rel: ['nofollow'] }, 'Harness'], '.']
    ], origin)).toEqual([
      ['p', {}, 'I work at ',
        ['a', { 'href': 'https://www.harness.io/', 'rel': 'nofollow noopener noreferrer', 'target': '_blank', 'aria-label': `Harness${newTabNotice}` }, 'Harness'],
        '.'
      ]
    ])
  })

  it('leaves every link that stays on the site exactly as it was', () => {
    const body: BodyNode[] = [
      ['p', {},
        ['a', { href: 'https://amorpheuz.dev/', rel: ['nofollow'] }, 'this site'],
        ['a', { href: '/posts' }, 'Posts'],
        ['a', { href: '#setup' }, 'Setup'],
        ['a', { href: 'mailto:connect@amorpheuz.dev' }, 'Email']
      ]
    ]

    expect(markNewTabLinks(body, origin)).toEqual(body)
  })

  // The corpus has one such heading. The Contents rail was already written from its
  // words by the time this runs, so only the link inside it changes.
  it('names a link inside a heading by every word it holds, code included', () => {
    expect(markNewTabLinks([
      ['h2', { id: 'how-does-githubworkflowscommiticonsyml-work' },
        'How does ',
        ['a', { href: 'https://github.com/Amorpheuz/Commiticons' }, ['code', {}, '.github/workflows/commiticons.yml']],
        ' work?'
      ]
    ], origin)).toEqual([
      ['h2', { id: 'how-does-githubworkflowscommiticonsyml-work' },
        'How does ',
        ['a', {
          'href': 'https://github.com/Amorpheuz/Commiticons',
          'rel': 'noopener noreferrer',
          'target': '_blank',
          'aria-label': `.github/workflows/commiticons.yml${newTabNotice}`
        }, ['code', {}, '.github/workflows/commiticons.yml']],
        ' work?'
      ]
    ])
  })

  it('says the notice once however many times a body is marked', () => {
    const body: BodyNode[] = [['p', {}, ['a', { href: 'https://dev.to/amorpheuz', rel: ['nofollow'] }, 'DEV']]]
    const once = markNewTabLinks(body, origin)

    expect(markNewTabLinks(once, origin)).toEqual(once)
  })

  // An attribute written in HTML reaches the body under its DOM name, `ariaLabel`.
  it('adds the notice to a label the author gave the link, rather than replacing it', () => {
    expect(markNewTabLinks([
      ['p', {}, ['a', { href: 'https://dev.to/amorpheuz', ariaLabel: 'My DEV profile' }, 'DEV']]
    ], origin)).toEqual([
      ['p', {}, ['a', { 'href': 'https://dev.to/amorpheuz', 'rel': 'noopener noreferrer', 'target': '_blank', 'aria-label': `My DEV profile${newTabNotice}` }, 'DEV']]
    ])
  })

  it('marks the Uses page\'s names as the plain links they became, and its descriptions\' links too', () => {
    const uses = sectionUsesDefinitions([
      ['h2', { id: 'browser' }, 'Browser'],
      ['ul', {},
        ['li', {}, ['a', { href: 'https://www.google.com/chrome/', rel: ['nofollow'] }, 'Chrome'], ' - See ', ['a', { href: 'https://ublockorigin.com/' }, 'uBlock'], '.']
      ]
    ])

    expect(markNewTabLinks(uses, origin)).toEqual([
      ['uses-section', { title: 'Browser', titleId: 'browser' },
        ['dl', {},
          ['div', {},
            ['dt', {}, ['a', { 'href': 'https://www.google.com/chrome/', 'rel': 'nofollow noopener noreferrer', 'class': 'plain-link', 'target': '_blank', 'aria-label': `Chrome${newTabNotice}` }, 'Chrome']],
            ['dd', {}, 'See ', ['a', { 'href': 'https://ublockorigin.com/', 'rel': 'noopener noreferrer', 'target': '_blank', 'aria-label': `uBlock${newTabNotice}` }, 'uBlock'], '.']
          ]
        ]
      ]
    ])
  })

  it('passes a figure through untouched', () => {
    const figure: BodyNode = [figureTag, { src: '/images/projects/furmiliar/furmiliar-general.png', alt: 'Searching', width: 1280, height: 720 }]

    expect(markNewTabLinks([figure], origin)).toEqual([figure])
  })
})
