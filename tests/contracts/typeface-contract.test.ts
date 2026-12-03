import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { declarationsIn } from '../support/palette'
import { claims, describeFace, firstScreenFaces, readFaces, unquote } from '../support/typefaces'

/**
 * The typefaces the site loads, measured on the authored stylesheets.
 *
 * The design system names Noto Serif for text and JetBrains Mono for code, at two
 * weights and one italic. Everything here is a claim a browser acts on without saying
 * so: a face that is not declared is synthesised, a face that claims no range is
 * fetched for any character it might cover, and a face without `swap` holds text
 * invisible while it loads. None of those shows up as a broken page, so each is asked
 * of the stylesheet directly.
 *
 * The site ships in English, and the design system names Noto Serif Gujarati as the
 * serif's partner for a Gujarati version later. Those faces are not declared yet — the
 * Gujarati ticket adds them — but the rules a second script's faces must follow are
 * asserted here already, over every face that is not Latin, so they hold from the
 * moment one is added.
 */

const repositoryRoot = new URL('../../', import.meta.url)

const [typefaces, main, preload] = await Promise.all([
  readFile(new URL('app/assets/css/typefaces.css', repositoryRoot), 'utf8'),
  readFile(new URL('app/assets/css/main.css', repositoryRoot), 'utf8'),
  readFile(new URL('app/plugins/typeface-preload.ts', repositoryRoot), 'utf8')
])

const faces = readFaces(typefaces)

/** The theme variables `main.css` states, which is where the family stacks live. */
const theme = declarationsIn(main.match(/@theme\s*\{([^}]*)\}/)?.[1] ?? '')

function stack(variable: string): string[] {
  return (theme.get(variable) ?? '').split(',').map(unquote)
}

const serif = 'Noto Serif'
const mono = 'JetBrains Mono'

/** The families that set Latin text, which is every family the site ships today. */
const latinFamilies = [serif, mono]

/** Printable ASCII, which every English sentence on the site is written in. */
const basicLatin = [0x0020, 0x007E] as const

/**
 * The zero-width non-joiner and joiner. Emoji such as 👨‍💻 are built with the joiner,
 * and English pages here carry several.
 */
const joiners = [0x200C, 0x200D]

function codePoints([start, end]: readonly [number, number]): number[] {
  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset)
}

describe('The declared faces', () => {
  it('declares exactly the cuts the design system names for English, and no others', () => {
    // Two weights and one italic. There is no bold, and the italic exists for figure
    // captions alone — a cut declared beyond these is a file some page may fetch for a
    // style the design never uses.
    expect([...new Set(faces.map(describeFace))].toSorted()).toEqual([
      `${mono} 400 normal`,
      `${serif} 400 italic`,
      `${serif} 400 normal`,
      `${serif} 500 normal`
    ])
  })

  it('swaps every face in rather than holding text invisible while it loads', () => {
    expect(faces.filter(face => face.display !== 'swap').map(describeFace)).toEqual([])
  })

  it('serves every face from the site itself rather than from a font service', () => {
    const remote = faces.flatMap(face => face.sources).filter(source => /^(https?:)?\/\//.test(source))

    expect(remote).toEqual([])
  })

  it('names the range every face covers, so no face is fetched for a script it does not carry', () => {
    // A face with no `unicode-range` claims every character, and a browser falling back
    // through the stack fetches it for any glyph the faces before it lack — an emoji,
    // a symbol — whatever script the page is in. This is what lets a second script's
    // faces be added without an English page paying for them.
    expect(faces.filter(face => face.ranges.length === 0).map(describeFace)).toEqual([])
  })

  it('covers every character of an English sentence in each Latin cut', () => {
    const latinFaces = faces.filter(face => latinFamilies.includes(face.family))
    const cuts = [...new Set(latinFaces.map(describeFace))]
    const uncovered = cuts.filter(cut => !codePoints(basicLatin).every(point =>
      latinFaces.some(face => describeFace(face) === cut && claims(face, point))))

    expect(uncovered).toEqual([])
  })
})

/**
 * What any face for another script must leave alone. No such face is declared today, so
 * these pass on an empty set; they are here so the first one added is held to them.
 */
describe('Faces for any other script', () => {
  const otherScripts = faces.filter(face => !latinFamilies.includes(face.family))

  it('stay off every character of an English sentence', () => {
    // This is what keeps such a file a download only a page in that script pays for,
    // and it keeps Latin names inside such a passage in Noto Serif, as the design
    // system asks for Gujarati.
    const claimed = otherScripts.filter(face => codePoints(basicLatin).some(point => claims(face, point)))

    expect(claimed.map(describeFace)).toEqual([])
  })

  it('stay off the joiners an emoji sequence is built from', () => {
    // No serif draws an emoji, so a browser falls back through the stack for the whole
    // cluster and fetches any face that claims one of its characters. Fontsource's
    // Gujarati range claims both joiners; declared as published, the browser gate
    // caught every English page with such an emoji fetching the Gujarati file.
    const claimed = otherScripts.filter(face => joiners.some(point => claims(face, point)))

    expect(claimed.map(describeFace)).toEqual([])
  })
})

describe('The family stacks', () => {
  it('sets every page in Noto Serif, with Georgia behind it and room for a partner between', () => {
    // A second script's family joins the stack after Noto Serif and before Georgia, so
    // Latin stays in Noto Serif and the fallback stays last.
    expect(stack('--font-serif')[0]).toBe(serif)
    expect(stack('--font-serif').slice(-2)).toEqual(['Georgia', 'serif'])
    expect(theme.get('--default-font-family')).toBe('var(--font-serif)')
  })

  it('sets code in JetBrains Mono', () => {
    expect(stack('--font-mono')[0]).toBe(mono)
    expect(theme.get('--default-mono-font-family')).toBe('var(--font-mono)')
  })

  it('refuses to synthesise a weight the families do not carry', () => {
    // The framework still asks for semibold and bold in places. With only 400 and 500
    // declared, a browser would otherwise smear a fake bold out of the 500 cut; refusing
    // it renders those requests in the 500, the design's heaviest weight.
    expect(main).toMatch(/font-synthesis-weight:\s*none/)
  })
})

describe('The preloaded faces', () => {
  it('preloads the files the first screen of every page is set in: Noto Serif at 400 and 500, Latin', () => {
    const imported = [...preload.matchAll(/from '([^']+\.woff2)\?url'/g)].map(([, path]) => path)
    const firstScreen = firstScreenFaces(faces)

    expect(firstScreen).toBeDefined()
    expect(imported).toEqual(firstScreen!.flatMap(face => face.sources.filter(source => source.endsWith('.woff2'))))
  })
})
