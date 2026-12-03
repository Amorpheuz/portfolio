import { describe, expect, it } from 'vitest'
import { figureTag, pairBodyFigures } from '../../lib/content.figures'
import type { BodyNode } from '../../lib/content.figures'

// The Screenshots section of `content/projects/furmiliar.md` as the Markdown parser
// hands it over: a one-item list naming the screenshot, then the screenshot itself.
const furmiliarScreenshots: BodyNode[] = [
  ['h2', { id: 'screenshots' }, 'Screenshots'],
  ['ul', {}, ['li', {}, 'Searching for cat breeds']],
  ['p', {}, ['img', { alt: 'View of Searching for cat breeds', src: '/images/projects/furmiliar/furmiliar-general.png' }]],
  ['ul', {}, ['li', {}, 'Dialog with details of a particular cat breed']],
  ['p', {}, ['img', { alt: 'Dialog with details of a particular cat breed', src: '/images/projects/furmiliar/furmiliar-detail.png' }]]
]

describe('Figure pairing', () => {
  it('turns every list-item-then-image pair of a representative project into one numbered figure', () => {
    expect(pairBodyFigures(furmiliarScreenshots)).toEqual([
      ['h2', { id: 'screenshots' }, 'Screenshots'],
      [figureTag, {
        src: '/images/projects/furmiliar/furmiliar-general.png',
        alt: 'View of Searching for cat breeds',
        caption: { words: 'Searching for cat breeds', number: 1 }
      }],
      [figureTag, {
        src: '/images/projects/furmiliar/furmiliar-detail.png',
        alt: 'Dialog with details of a particular cat breed',
        caption: { words: 'Dialog with details of a particular cat breed', number: 2 }
      }]
    ])
  })

  // The words belong to the author: the renderer numbers them and sets them in italic,
  // and changes nothing else about them.
  it('keeps the list item’s words exactly, punctuation included', () => {
    const [figure] = pairBodyFigures([
      ['ul', {}, ['li', {}, 'Admin/Moderator/Editor Dashboard — “as shipped”.']],
      ['p', {}, ['img', { src: '/images/a.png', alt: 'View' }]]
    ]) as [[string, { caption: { words: string } }]]

    expect(figure[1].caption.words).toBe('Admin/Moderator/Editor Dashboard — “as shipped”.')
  })

  it('leaves an image with no caption words unnumbered, and does not promote its alt text', () => {
    expect(pairBodyFigures([
      ['h2', { id: 'demo' }, 'Demo'],
      ['p', {}, ['img', { alt: 'Commiticons Demo', src: '/images/imported/commiticons/commiticons-demo.gif' }]]
    ])).toEqual([
      ['h2', { id: 'demo' }, 'Demo'],
      [figureTag, { src: '/images/imported/commiticons/commiticons-demo.gif', alt: 'Commiticons Demo' }]
    ])
  })

  // Numbering is the reader's count of captioned figures, so an uncaptioned one between
  // two captioned ones must not silently consume a number nobody ever sees.
  it('numbers captioned figures in page order, counting only those with a caption', () => {
    const numbers = pairBodyFigures([
      ['ul', {}, ['li', {}, 'First']],
      ['p', {}, ['img', { src: '/images/one.png', alt: 'One' }]],
      ['p', {}, ['img', { src: '/images/loose.gif', alt: 'Loose' }]],
      ['ul', {}, ['li', {}, 'Second']],
      ['p', {}, ['img', { src: '/images/two.png', alt: 'Two' }]]
    ]).map(node => (node as [string, { caption?: { number: number } }])[1].caption?.number)

    expect(numbers).toEqual([1, undefined, 2])
  })

  // A list is only a caption when the image follows it directly and it says one thing.
  it('leaves a list that is prose rather than a caption alone', () => {
    const features: BodyNode[] = [
      ['ul', {}, ['li', {}, 'Search and Organization of Content'], ['li', {}, 'Content Reuse']],
      ['p', {}, 'A paragraph between them.'],
      ['ul', {}, ['li', {}, 'Advanced Search Capabilities']]
    ]

    expect(pairBodyFigures(features)).toEqual(features)
  })

  it('leaves a paragraph that carries more than its image alone', () => {
    const prose: BodyNode[] = [
      ['ul', {}, ['li', {}, 'Home page']],
      ['p', {}, 'See ', ['img', { src: '/images/one.png', alt: 'One' }]]
    ]

    expect(pairBodyFigures(prose)).toEqual(prose)
  })

  it('does not mutate the body the renderer handed over', () => {
    const body = structuredClone(furmiliarScreenshots)
    pairBodyFigures(body)

    expect(body).toEqual(furmiliarScreenshots)
  })
})
