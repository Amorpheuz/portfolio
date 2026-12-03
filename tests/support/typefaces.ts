import { declarationsIn } from './palette'

/**
 * The faces a stylesheet declares, read from its `@font-face` rules.
 *
 * Shared by the two seams that ask about type, because they ask the same question of
 * different text: the contract asks it of the authored stylesheet, and the generated
 * check asks it of the bundle the build wrote — where the source paths have become
 * fingerprinted URLs and the files the documents preload have to be found by what
 * their rules say rather than by its name.
 */

export interface Face {
  family: string
  weight: string
  style: string
  display: string | undefined
  /** Every range the rule claims, as inclusive code point pairs. Empty when it claims none. */
  ranges: Array<[number, number]>
  /** The URLs in `src`, in order, unquoted. */
  sources: string[]
}

/** A CSS string or family name without its quotes. */
export function unquote(value: string): string {
  return value.trim().replace(/^(['"])(.*)\1$/, '$2')
}

function readRanges(value: string | undefined): Array<[number, number]> {
  if (!value) {
    return []
  }

  // A range is a single point, a span, or a wildcard — `U+??` is `U+0000-00FF`, which is
  // the form a minifier writes the Latin range in, so it is read here rather than refused.
  return value.split(',').map((range) => {
    const digits = range.trim().replace(/^U\+/i, '')
    if (digits.includes('?')) {
      return [Number.parseInt(digits.replaceAll('?', '0'), 16), Number.parseInt(digits.replaceAll('?', 'F'), 16)]
    }
    const [start, end = start] = digits.split('-')
    return [Number.parseInt(start!, 16), Number.parseInt(end!, 16)]
  })
}

export function readFaces(css: string): Face[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')

  return [...withoutComments.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const declarations = declarationsIn(body!)

    return {
      family: unquote(declarations.get('font-family') ?? ''),
      weight: declarations.get('font-weight') ?? '400',
      style: declarations.get('font-style') ?? 'normal',
      display: declarations.get('font-display'),
      ranges: readRanges(declarations.get('unicode-range')),
      sources: [...(declarations.get('src') ?? '').matchAll(/url\(([^)]+)\)/g)].map(([, url]) => unquote(url!))
    }
  })
}

/** Whether a face claims a code point, which is what decides whether the browser fetches it for one. */
export function claims(face: Face, codePoint: number): boolean {
  return face.ranges.some(([start, end]) => codePoint >= start && codePoint <= end)
}

/**
 * The faces the first screen of every page is set in, which are the files preloaded:
 * Noto Serif upright for Latin, at 400 for the text and at 500 for the site's name,
 * in that order. Undefined unless exactly one declared face is each.
 */
export function firstScreenFaces(faces: readonly Face[]): [Face, Face] | undefined {
  const latinUpright = (weight: string) => faces.filter(face =>
    face.family === 'Noto Serif' && face.weight === weight && face.style === 'normal' && claims(face, 'a'.codePointAt(0)!))
  const [text, name] = [latinUpright('400'), latinUpright('500')]

  return text.length === 1 && name.length === 1 ? [text[0]!, name[0]!] : undefined
}

/** One line per face, the shape the assertions compare against. */
export function describeFace(face: Face): string {
  return `${face.family} ${face.weight} ${face.style}`
}
