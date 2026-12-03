/**
 * The Resume sheet's two pure halves: reading the authored Markdown into the resume's
 * parts, and setting those parts as one HTML page for the browser to print.
 *
 * The Markdown has one shape, and the reader holds it to that shape rather than
 * accepting Markdown in general: a sheet that has to fit one page cannot quietly drop a
 * table or a nested list it has no place for. Anything outside the shape fails with the
 * line that broke it, so the owner fixes the Markdown rather than the PDF.
 *
 *   # Name
 *   Place | email | https://site
 *   ## Section
 *   A paragraph, or a list of `- ` items.
 *   ### Employer | an optional note, such as who acquired it
 *   Role | Start - End
 *   Earlier role | Start - End
 *   - What was done there.
 *
 * Inline, the reader knows `**strong**`, a bare `https://` address and a bare email
 * address. Strong text is set upright at weight 500, as the site sets it.
 */

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dashesIn, emojiIn } from './content.corpus.ts'
import { resumeFrame, resumePage, resumePaletteTokens, resumeSheetInputs, resumeSpacing, resumeTitle, resumeType } from '../contracts/resume.contract.ts'

/**
 * One digest of every file that decides the sheet, each named before its bytes so two
 * files trading content still changes it. The script records it in the PDF and the check
 * recomputes it, which is how a committed sheet is known to be the one these files draw.
 */
export async function digestResumeInputs(repositoryRoot: URL) {
  const hash = createHash('sha256')

  for (const input of resumeSheetInputs) {
    hash.update(`${input}\n`).update(await readFile(new URL(input, repositoryRoot))).update('\n')
  }

  return hash.digest('hex')
}

/** One title held at an employer, and when. */
export interface ResumePosition {
  role: string
  dates: string
}

export interface ResumeEntry {
  /** The employer, or any other `###` heading; absent for a section's own text. */
  title?: string
  /** A note on the employer, written after the heading's ` | `: "acquired by Harness". */
  aside?: string
  /** Each title held there, newest first, as the lines under the heading list them. */
  positions: ResumePosition[]
  paragraphs: string[]
  items: string[]
}

export interface ResumeSection {
  name: string
  entries: ResumeEntry[]
}

export interface Resume {
  name: string
  contact: string[]
  sections: ResumeSection[]
}

export type ResumePalette = Record<(typeof resumePaletteTokens)[number], string>

/** What separates the parts of the contact line and of a position line. */
const fieldSeparator = ' | '

/** Inline Markdown the reader does not set, so it fails rather than printing as punctuation. */
const unsupportedInline = /[`_[\]*]|<[a-z]/i

/**
 * Anything that reads as a telephone number: ten or more digits, optionally led by a
 * country code and broken up by spaces, dots, hyphens or brackets, or a `tel:` address.
 * The Published resume is public and indexed, and the owner chose to keep a number off
 * it, so the sheet refuses one rather than relying on someone noticing.
 */
export function phoneNumbersIn(text: string): string[] {
  return [...text.matchAll(/tel:\S+|\+?\(?\d(?:[\s().-]*\d){9,}/gi)].map(([match]) => match.trim())
}

function failAt(line: number, problem: string): never {
  throw new Error(`The resume's line ${line} ${problem}`)
}

function checkWords(text: string, line: number) {
  const emoji = emojiIn(text)
  const dashes = dashesIn(text)
  const phones = phoneNumbersIn(text)

  if (emoji.length) failAt(line, `carries ${emoji.join(' ')}; the content rules allow no emoji.`)
  if (dashes.length) failAt(line, `carries ${dashes.join(' ')}; use a hyphen with spaces.`)
  if (phones.length) failAt(line, `carries ${phones.join(' ')}; the published resume carries no phone number.`)
  if (unsupportedInline.test(text.replace(/\*\*[^*]+\*\*/g, ''))) {
    failAt(line, `uses Markdown the sheet cannot set: only **strong**, bare addresses and plain text.`)
  }
}

/** The authored Markdown, read into the resume's parts. */
export function parseResume(markdown: string): Resume {
  const resume: Resume = { name: '', contact: [], sections: [] }
  let section: ResumeSection | undefined
  let entry: ResumeEntry | undefined

  for (const [index, raw] of markdown.split('\n').entries()) {
    const line = index + 1
    const text = raw.trim()

    if (!text) continue
    checkWords(text.replace(/^#+ |^- /, ''), line)

    if (text.startsWith('# ')) {
      if (resume.name) failAt(line, 'names the resume a second time.')
      resume.name = text.slice(2)
    } else if (text.startsWith('## ')) {
      section = { name: text.slice(3), entries: [] }
      entry = undefined
      resume.sections.push(section)
    } else if (text.startsWith('### ')) {
      if (!section) failAt(line, 'starts an entry before any section.')
      const [title, aside, ...rest] = text.slice(4).split(fieldSeparator)

      if (rest.length) failAt(line, `should read "### Employer" or "### Employer${fieldSeparator}note".`)
      entry = { title: title!, ...(aside ? { aside } : {}), positions: [], paragraphs: [], items: [] }
      section.entries.push(entry)
    } else if (text.startsWith('#')) {
      failAt(line, 'is a heading deeper than the sheet has a place for.')
    } else if (!section) {
      if (!resume.name) failAt(line, 'comes before the name.')
      if (resume.contact.length) failAt(line, 'is a second contact line.')
      resume.contact = text.split(fieldSeparator)
    } else {
      if (!entry) {
        entry = { positions: [], paragraphs: [], items: [] }
        section.entries.push(entry)
      }

      if (text.startsWith('- ')) {
        entry.items.push(text.slice(2))
      } else if (entry.title && !entry.items.length && !entry.paragraphs.length && text.includes(fieldSeparator)) {
        const fields = text.split(fieldSeparator)

        if (fields.length !== 2) failAt(line, `should read "Role${fieldSeparator}Start - End" under its employer.`)
        entry.positions.push({ role: fields[0]!, dates: fields[1]! })
      } else if (entry.title && !entry.positions.length && !entry.items.length && !entry.paragraphs.length) {
        failAt(line, `should read "Role${fieldSeparator}Start - End" under its employer.`)
      } else {
        entry.paragraphs.push(text)
      }
    }
  }

  if (!resume.name) throw new Error('The resume names nobody: it starts with "# Name".')
  if (!resume.contact.length) throw new Error('The resume has no contact line under the name.')

  return resume
}

/** The light palette, read from the site's own stylesheet so the sheet cannot drift from it. */
export function readLightPalette(css: string): ResumePalette {
  const light = /\.light\s*\{([^}]*)\}/.exec(css)?.[1]

  if (!light) throw new Error('palette.css has no light block for the sheet to read.')

  return Object.fromEntries(resumePaletteTokens.map((token) => {
    const value = new RegExp(`--${token}:\\s*(#[0-9a-f]{6});`, 'i').exec(light)?.[1]

    if (!value) throw new Error(`palette.css states no light --${token}.`)

    return [token, value]
  })) as ResumePalette
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** One run of authored text, with its strong spans and bare addresses set. */
function setInline(text: string) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/https:\/\/[^\s|]+/g, address => `<a href="${address}">${address.replace(/^https:\/\/(www\.)?/, '')}</a>`)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, address => `<a href="mailto:${address}">${address}</a>`)
}

/**
 * The margin beside an entry: the employer, then each title held there with its dates
 * under it, newest first, as an IndexRow's role variant reads but stacked to fit the
 * column. The title is what a reader scans the margin for, so it is set a step stronger
 * than the dates beside it.
 */
function setEntryMargin(entry: ResumeEntry) {
  if (!entry.title) return ''

  const positions = entry.positions
    .map(({ role, dates }) => `<p class="position"><span class="role">${setInline(role)}</span><br><span class="dates">${setInline(dates)}</span></p>`)
    .join('')

  const aside = entry.aside ? `<p class="aside">${setInline(entry.aside)}</p>` : ''

  return `<h3>${setInline(entry.title)}</h3>${aside}${positions}`
}

function setEntryText(entry: ResumeEntry) {
  const paragraphs = entry.paragraphs.map(paragraph => `<p>${setInline(paragraph)}</p>`).join('')
  const items = entry.items.length ? `<ul>${entry.items.map(item => `<li>${setInline(item)}</li>`).join('')}</ul>` : ''

  return paragraphs + items
}

/**
 * One section. A section of plain text or a plain list sets its name beside its first
 * line, as a MarginSection does. A section of employers gives its name a line of its
 * own, so each employer's margin block starts level with that employer's first bullet.
 */
function setSection(section: ResumeSection) {
  const hasEmployers = section.entries.some(entry => entry.title)
  const name = `<h2>${setInline(section.name)}</h2>`

  if (hasEmployers) {
    const rows = section.entries.map(entry => `<div class="row"><div class="margin">${setEntryMargin(entry)}</div><div class="text">${setEntryText(entry)}</div></div>`)

    return `<section><div class="row section-name">${name}</div>${rows.join('')}</section>`
  }

  return `<section><div class="row"><div class="margin">${name}</div><div class="text">${section.entries.map(setEntryText).join('')}</div></div></section>`
}

const px = (value: number) => `${value}px`

function stylesheet(palette: ResumePalette, fonts: Record<400 | 500, string>) {
  const { name, label, body, meta, entry } = resumeType

  return `
@font-face { font-family: "Noto Serif"; font-style: normal; font-weight: 400; src: url(${fonts[400]}) format("woff2"); }
@font-face { font-family: "Noto Serif"; font-style: normal; font-weight: 500; src: url(${fonts[500]}) format("woff2"); }
@page { size: ${resumePage.size}; margin: ${px(resumeFrame.paddingTop)} ${px(resumeFrame.paddingInline)} ${px(resumeFrame.paddingBottom)}; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: transparent; }
body {
  font-family: "Noto Serif", Georgia, serif;
  font-size: ${px(body.size)};
  line-height: ${body.lineHeight};
  font-weight: ${body.weight};
  font-variant-numeric: lining-nums tabular-nums;
  color: ${palette.ink};
}
.row { display: grid; grid-template-columns: ${px(resumeFrame.marginColumn)} 1fr; column-gap: ${px(resumeFrame.gutter)}; }
.row + .row { margin-top: ${px(resumeSpacing.betweenEntries)}; }
header { margin-bottom: ${px(resumeSpacing.afterHeader)}; }
h1 { font-size: ${px(name.size)}; line-height: ${name.lineHeight}; font-weight: ${name.weight}; letter-spacing: -0.01em; margin-bottom: 4px; }
.contact { display: flex; flex-wrap: wrap; column-gap: 12px; font-size: ${px(meta.size)}; line-height: ${meta.lineHeight}; color: ${palette['ink-secondary']}; }
.contact span { white-space: nowrap; }
section + section { margin-top: ${px(resumeSpacing.betweenSections)}; }
h2 { font-size: ${px(label.size)}; line-height: ${label.lineHeight}; font-weight: ${label.weight}; }
.row.section-name { margin-bottom: ${px(resumeSpacing.afterSectionName)}; }
.row.section-name + .row { margin-top: 0; }
h3 { font-size: ${px(body.size)}; line-height: 1.4; font-weight: 500; }
.position { font-size: ${px(entry.size)}; line-height: ${entry.lineHeight}; margin-top: 2px; }
.aside { font-size: ${px(entry.size)}; line-height: ${entry.lineHeight}; color: ${palette['ink-muted']}; margin-bottom: 4px; }
.role { color: ${palette['ink-secondary']}; }
.dates { color: ${palette['ink-muted']}; }
p, li { text-wrap: pretty; }
strong { font-weight: 500; }
a { color: ${palette.accent}; text-decoration: underline 1px ${palette['accent-underline']}; text-underline-offset: 0.18em; }
ul { padding-left: 1.05em; }
li + li { margin-top: ${px(resumeSpacing.betweenItems)}; }
li::marker { color: ${palette.accent}; }
`
}

/**
 * The resume as one HTML page, ready for the browser to print. The fonts are passed in
 * as URLs, because how they reach the browser is the script's business; the page itself
 * paints no background, so the screen-only Ground can be laid under it afterwards.
 */
export function renderResumeSheet(resume: Resume, palette: ResumePalette, fonts: Record<400 | 500, string>) {
  // Each detail is kept whole and spaced from the next, so a contact line long enough to
  // wrap breaks between details, never leaving a separator to start the second line.
  const contact = resume.contact.map(detail => `<span>${setInline(detail)}</span>`).join(' ')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(resumeTitle(resume.name))}</title>
<style>${stylesheet(palette, fonts)}</style>
</head>
<body>
<main class="sheet">
<header class="row"><div></div><div><h1>${setInline(resume.name)}</h1><p class="contact">${contact}</p></div></header>
${resume.sections.map(setSection).join('\n')}
</main>
</body>
</html>
`
}
