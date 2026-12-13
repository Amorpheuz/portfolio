import { access, readFile, readdir, stat } from 'node:fs/promises'
import { sep } from 'node:path'
import { parse } from 'yaml'
import { darkCounterpartOf } from '../contracts/image-delivery.contract.ts'

/**
 * The authored corpus as a set of addressed references. Every link the published
 * portfolio carries is authored in `content/`, so reading it here — rather than from
 * generated HTML — is what lets the Migration manifest bound off-site destinations
 * before anything is generated, and what lets a deterministic check prove that each
 * authored `href` reached the migrated document exactly as it was published.
 */

const repositoryRoot = new URL('../', import.meta.url)

export interface CorpusReference {
  /** The destination exactly as authored: never normalized, resolved, or encoded. */
  destination: string
  /** Repository-relative authored file carrying the reference. */
  source: string
}

export interface ExternalDestination {
  href: string
  sources: readonly string[]
}

/**
 * Blanks every character one pattern matches, keeping the newlines.
 *
 * What is cut out of a document here is never read again, but where everything else
 * sits is: a reader that reports a finding names the line it found it on, and a reader
 * that orders what it found compares positions. Replacing a region with nothing would
 * move both, so it is replaced with as much blank as it took up.
 */
function blankOut(text: string, pattern: RegExp): string {
  return text.replaceAll(pattern, match => match.replaceAll(/[^\n]/g, ' '))
}

/** Fenced blocks and inline spans are quoted technical content, never links or copy. */
function withoutCode(markdown: string): string {
  return blankOut(
    blankOut(markdown, /^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[ \t]*$/gm),
    /(`+)(?:(?!\1)[\s\S])*?\1/g
  )
}

/**
 * One source file with its comments blanked, which is the part of it a visitor never
 * reads. The prose in this repository's comments describes the design in full
 * sentences and uses the punctuation prose uses, so a rule about published copy that
 * read them would be a rule about how the code is documented instead.
 *
 * A line comment is only recognised where it opens the line. A `//` inside a line is
 * far more often the middle of a URL than the start of a comment, and mistaking one
 * for the other would blank the rest of a line of copy — a silence, where leaving a
 * trailing comment in view can only produce a finding somebody reads.
 */
function withoutComments(source: string): string {
  return blankOut(
    blankOut(blankOut(source, /\/\*[\s\S]*?\*\//g), /<!--[\s\S]*?-->/g),
    /^[ \t]*\/\/[^\n]*/gm
  )
}

/**
 * Reads the destination of one inline link or image, starting just past its `(`.
 * CommonMark allows balanced parentheses inside a destination and an optional title
 * after it, so both are honored rather than cutting at the first `)` or space.
 */
function readInlineDestination(markdown: string, start: number): { destination: string, end: number } | undefined {
  if (markdown[start] === '<') {
    const close = markdown.indexOf('>', start)
    const end = close === -1 ? -1 : markdown.indexOf(')', close)
    return end === -1 ? undefined : { destination: markdown.slice(start + 1, close), end }
  }

  let depth = 1
  let index = start

  for (; index < markdown.length; index += 1) {
    const character = markdown[index]!
    if (character === '(') depth += 1
    else if (character === ')' && (depth -= 1) === 0) break
    else if (character === '\n') return undefined
  }

  if (depth !== 0) return undefined

  const raw = markdown.slice(start, index).trim()
  const [destination] = raw.split(/\s+/, 1)

  return destination === undefined || destination === '' ? undefined : { destination, end: index }
}

const inlineLinkStart = '!?\\[(?:[^\\]\\\\]|\\\\.)*\\]\\('
const inlineMediaStart = '!\\[(?:[^\\]\\\\]|\\\\.)*\\]\\('
const htmlAttribute = /<(?:a|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g
const htmlMediaAttribute = /<img\b[^>]*?\ssrc="([^"]*)"/g

/**
 * One parser governs the corpus. `media` narrows it to the images a document embeds,
 * which is the subset the Migration manifest has to localize; the wider form is every
 * destination the document addresses. Both read the same prose with code removed.
 */
function scanDestinations(markdown: string, media: boolean): string[] {
  const prose = withoutCode(markdown)
  // A fresh matcher each call: a shared global regex would carry `lastIndex` between
  // documents, and this one is advanced deliberately past each destination it reads.
  const inlineStart = new RegExp(media ? inlineMediaStart : inlineLinkStart, 'g')
  const found: { destination: string, index: number }[] = []

  for (let match = inlineStart.exec(prose); match; match = inlineStart.exec(prose)) {
    const read = readInlineDestination(prose, match.index + match[0].length)
    if (read === undefined) continue

    found.push({ destination: read.destination, index: match.index })
    inlineStart.lastIndex = read.end
  }

  for (const match of prose.matchAll(media ? htmlMediaAttribute : htmlAttribute)) {
    found.push({ destination: match[1]!, index: match.index })
  }

  return found.toSorted((left, right) => left.index - right.index).map(({ destination }) => destination)
}

const frontmatterPattern = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

/** What one authored Markdown document's frontmatter says, before any contract reads it. */
export function frontmatterOf(markdown: string): unknown {
  const frontmatter = markdown.match(frontmatterPattern)?.[1]

  return frontmatter === undefined ? undefined : parse(frontmatter)
}

/**
 * Every destination one authored Markdown document addresses, in document order: what
 * its frontmatter addresses first, since that is where it stands, then its body.
 */
export function markdownDestinations(markdown: string): string[] {
  const frontmatter = frontmatterOf(markdown)

  return [
    ...frontmatter === undefined ? [] : dataDestinations(frontmatter),
    ...scanDestinations(markdown, false)
  ]
}

/** Only the media one authored Markdown document embeds, in document order. */
export function markdownMediaDestinations(markdown: string): string[] {
  return scanDestinations(markdown, true)
}

/**
 * Fields through which authored data addresses something, a document's frontmatter
 * included: a project's `sourceUrl` and `liveUrl` are links its margin renders. `url` on
 * the site record is deliberately absent: it is the Canonical URL origin the Public
 * delivery contract already owns, not a destination the corpus links to. So is a
 * document's `image`, which reaches structured data but no link a visitor follows.
 */
const addressedFields = new Set(['href', 'to', 'src', 'pdfUrl', 'markdownUrl', 'sourceUrl', 'liveUrl'])

/** Every destination one authored data document addresses, in authored order. */
export function dataDestinations(document: unknown): string[] {
  if (Array.isArray(document)) {
    return document.flatMap(entry => dataDestinations(entry))
  }

  if (document === null || typeof document !== 'object') {
    return []
  }

  return Object.entries(document).flatMap(([field, value]) => {
    if (field === 'profiles' && Array.isArray(value)) {
      return value.filter(entry => typeof entry === 'string')
    }

    return addressedFields.has(field) && typeof value === 'string' ? [value] : dataDestinations(value)
  })
}

/**
 * Orders strings by code point rather than locale, so a committed inventory is
 * byte-stable wherever the generator runs and a drift diff names what changed.
 */
export function byCodePoint(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

/** An internal destination is a site-absolute path; everything else leaves the site. */
export function isInternalDestination(destination: string): boolean {
  return destination.startsWith('/')
}

/**
 * Whether a network audit can ask a destination whether it still answers. Mail
 * addresses and the handful of destinations authored as bare words are preserved
 * exactly as published, so they are reported rather than probed.
 */
export function isProbeableDestination(destination: string): boolean {
  const protocol = URL.parse(destination)?.protocol

  return protocol === 'https:' || protocol === 'http:'
}

/**
 * Every committed regular file under one repository directory, as sorted
 * repository-relative paths. Directories that look like documents are excluded rather
 * than assumed away, because the content tree has carried one before.
 */
export async function repositoryFiles(directory: string): Promise<string[]> {
  const entries = await readdir(new URL(directory, repositoryRoot), { recursive: true })
  const paths = await Promise.all(entries.map(async (entry) => {
    const path = `${directory}${entry.split(sep).join('/')}`
    return (await stat(new URL(path, repositoryRoot))).isFile() ? path : undefined
  }))

  return paths.filter(path => path !== undefined).toSorted()
}

async function authoredFiles(): Promise<string[]> {
  return (await repositoryFiles('content/'))
    .filter(entry => entry.endsWith('.md') || entry.endsWith('.yml'))
}

/**
 * The site's own sources, which carry the copy no authored document does: the chrome,
 * the labels a page architecture writes for itself, the words a component puts around
 * what it renders, and the repository's contracts — which publish copy of their own,
 * such as the separator a Social card's alternative text is joined with.
 */
async function componentSources(): Promise<string[]> {
  return [
    ...(await repositoryFiles('app/')).filter(entry => /\.(vue|ts|css)$/.test(entry)),
    ...(await repositoryFiles('contracts/')).filter(entry => entry.endsWith('.contract.ts'))
  ].toSorted()
}

/**
 * Link forms this reader deliberately does not understand. The corpus has never used
 * one, and the Migration manifest is the completeness boundary, so a destination that
 * would silently vanish from the inventory has to fail a check instead — either the
 * form is authored deliberately and this reader learns it, or it is a mistake.
 */
const unreadableForms: readonly [string, RegExp][] = [
  ['autolink', /<https?:\/\/[^>\s]+>/g],
  ['reference definition', /^[ \t]*\[[^\]]+\]:[ \t]*\S+/gm],
  ['reference link', /\]\[[^\]]*\]/g],
  ['addressed tag other than a or img', /<(?!\/?(?:a|img)\b)[a-zA-Z][^>]*\s(?:href|src)=/g],
  ['single-quoted address', /\s(?:href|src)='/g]
]

/** Every link form in one document that `markdownDestinations` would not read. */
export function unreadableLinkForms(markdown: string): string[] {
  const prose = withoutCode(markdown)

  return unreadableForms.flatMap(([form, pattern]) =>
    [...prose.matchAll(pattern)].map(match => `${form}: ${match[0]}`))
}

/**
 * Internal destinations hardcoded in route components. They are not authored content,
 * but they are links the deployment publishes, so the same Canonical URL rule binds
 * them. Only static attributes are read; a bound destination is exercised end to end.
 */
export async function collectComponentReferences(): Promise<CorpusReference[]> {
  const references: CorpusReference[] = []

  for (const source of (await repositoryFiles('app/')).filter(entry => entry.endsWith('.vue'))) {
    const markup = await readFile(new URL(source, repositoryRoot), 'utf8')

    references.push(...[...markup.matchAll(/\s(?:to|href)="(\/[^"]*)"/g)]
      .map(match => ({ destination: match[1]!, source })))
  }

  return references
}

/**
 * The design system's emoji rule allows no emoji in copy or chrome, but the legal marks
 * are symbols copy may set as text, with or without emoji presentation.
 */
const legalMark = /^[©®™]\uFE0F?$/u

/**
 * Extended_Pictographic covers nearly every emoji; flags are built from regional
 * indicators and keycaps from a digit and U+20E3, neither of which it includes.
 */
const emojiCharacter = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u20E3]/u

/**
 * Every emoji one text carries, in order. Read by grapheme, so a flag, a keycap, a skin
 * tone or a joined sequence is reported as the one emoji a reader sees.
 */
export function emojiIn(text: string): string[] {
  return [...new Intl.Segmenter().segment(text)]
    .map(({ segment }) => segment)
    .filter(segment => emojiCharacter.test(segment) && !legalMark.test(segment))
}

/**
 * The em and en dashes the design system's copy rules allow nowhere: a range or a
 * title separator is a hyphen with spaces. The minus sign and the horizontal bar are
 * read too, because a reader sees them as the same mark and a copy-paste produces them
 * as readily.
 */
const disallowedDashes = /[–—―−]/gu

/** Every disallowed dash one text carries, in order. */
export function dashesIn(text: string): string[] {
  return [...text.matchAll(disallowedDashes)].map(([dash]) => dash)
}

/**
 * Every character one reader objects to, attributed to the file and line carrying it.
 *
 * Two rules are held over the corpus this way — no emoji, no em or en dash — and a
 * third would be held the same way, so the walk, the attribution and the report form
 * are written once. What differs between them is which characters are objectionable
 * and which part of a file counts as copy, and both arrive as arguments.
 */
async function findCharacters(
  sources: readonly string[],
  offendingCharacters: (text: string) => string[],
  copyOf: (source: string, text: string) => string = (_source, text) => text
): Promise<string[]> {
  const findings: string[] = []

  for (const source of sources) {
    const text = await readFile(new URL(source, repositoryRoot), 'utf8')

    for (const [index, line] of copyOf(source, text).split('\n').entries()) {
      findings.push(...offendingCharacters(line).map(character => `${source}:${index + 1} ${character}`))
    }
  }

  return findings
}

/**
 * Every emoji in the authored corpus, each as `source:line emoji`.
 *
 * Read whole, where the dash rule below reads a document with its code blanked. The two
 * rules share a walk but not a reading, deliberately: an emoji inside a fence is still
 * an emoji this site publishes, and the design system bans it outright, while a dash
 * inside a fence belongs to whatever was quoted there — a command, a log line, a file —
 * and a rule about how this site writes has nothing to say about it.
 */
export async function collectAuthoredEmoji(): Promise<string[]> {
  return findCharacters(await authoredFiles(), emojiIn)
}

/**
 * Every emoji the site's own components set, each as `source:line emoji`. Like
 * `collectComponentReferences`, this reads what route components hardcode, which the
 * authored corpus does not cover.
 */
export async function collectComponentEmoji(): Promise<string[]> {
  return findCharacters(await componentSources(), emojiIn)
}

/**
 * Every em or en dash in the authored corpus, each as `source:line dash`.
 *
 * A Markdown document is read with its code blanked. A fence and an inline span quote
 * something that was published elsewhere — a command, a file, a log line — and the
 * design system's copy rules describe the site's own writing, not what it is quoting.
 * A data record has no such part and is read whole.
 */
export async function collectAuthoredDashes(): Promise<string[]> {
  return findCharacters(
    await authoredFiles(),
    dashesIn,
    (source, text) => source.endsWith('.md') ? withoutCode(text) : text
  )
}

/** Every em or en dash the site's own components set, each as `source:line dash`. */
export async function collectComponentDashes(): Promise<string[]> {
  return findCharacters(await componentSources(), dashesIn, (_source, text) => withoutComments(text))
}

/** Every reference the authored corpus carries, ordered by source then document order. */
export async function collectCorpusReferences(): Promise<CorpusReference[]> {
  const references: CorpusReference[] = []

  for (const source of await authoredFiles()) {
    const text = await readFile(new URL(source, repositoryRoot), 'utf8')
    const destinations = source.endsWith('.md') ? markdownDestinations(text) : dataDestinations(parse(text))

    references.push(...destinations.map(destination => ({ destination, source })))
  }

  return references
}

/** The dark counterpart committed beside a picture, or nothing where there is none. */
export async function committedDarkCounterpart(source: string): Promise<string | undefined> {
  const counterpart = darkCounterpartOf(source)

  try {
    await access(new URL(`public${counterpart}`, repositoryRoot))
  } catch {
    return undefined
  }

  return counterpart
}

/**
 * Every committed image a Published detail's body renders, once each and sorted, the
 * dark counterparts its Figures show in dark mode included.
 *
 * This is the set the image delivery is built for, and it is read from the corpus
 * rather than from `public/`: the directory also holds the favicons a `<link>`
 * addresses and files no page renders any more, and encoding variants of those would
 * publish a family for pictures nobody downloads. A document's frontmatter `image` is
 * absent for the same reason — it reaches structured data and nothing a visitor sees.
 */
export async function collectRenderedImages(): Promise<string[]> {
  const images = new Set<string>()

  for (const source of (await authoredFiles()).filter(entry => entry.endsWith('.md'))) {
    const text = await readFile(new URL(source, repositoryRoot), 'utf8')

    for (const destination of markdownMediaDestinations(text)) {
      if (isInternalDestination(destination)) {
        images.add(destination)

        const dark = await committedDarkCounterpart(destination)
        if (dark !== undefined) {
          images.add(dark)
        }
      }
    }
  }

  return [...images].toSorted(byCodePoint)
}

/** The off-site inventory the Migration manifest pins, ordered for review. */
export async function deriveExternalDestinations(): Promise<ExternalDestination[]> {
  const sourcesByHref = new Map<string, Set<string>>()

  for (const { destination, source } of await collectCorpusReferences()) {
    if (isInternalDestination(destination)) continue

    sourcesByHref.set(destination, (sourcesByHref.get(destination) ?? new Set()).add(source))
  }

  return [...sourcesByHref]
    .map(([href, sources]) => ({ href, sources: [...sources].toSorted() }))
    .toSorted((left, right) => byCodePoint(left.href, right.href))
}
