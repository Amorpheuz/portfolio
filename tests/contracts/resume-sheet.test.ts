import { readFile } from 'node:fs/promises'
import { PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { points, resumeDigestKey, resumeFloors, resumeFrame, resumePage, resumeScreenGround, resumeSheet, resumeSource, resumeTitle, resumeType } from '../../contracts/resume.contract'
import { digestResumeInputs, parseResume, phoneNumbersIn, readLightPalette } from '../../lib/resume.sheet'

/**
 * The Resume sheet, held to the Markdown and the palette it is drawn from.
 *
 * The PDF is committed, so nothing regenerates it when the resume changes: a sheet
 * that still says last year's job would be published without a single failing step.
 * The script records a digest of everything that decides the sheet, and the first check
 * here recomputes it. The rest read the committed file the way its readers will — a PDF
 * viewer on screen, a printer, and an applicant tracking system pulling out its text —
 * because each of them can be wrong while the file still opens.
 */

const repositoryRoot = new URL('../../', import.meta.url)
const rerender = 'Run `node scripts/render-resume.ts`, then `node scripts/generate-manifest-inventories.ts`.'

const [markdown, sheetBytes, paletteCss] = await Promise.all([
  readFile(new URL(resumeSource, repositoryRoot), 'utf8'),
  readFile(new URL(resumeSheet, repositoryRoot)),
  readFile(new URL('app/assets/css/palette.css', repositoryRoot), 'utf8')
])
const resume = parseResume(markdown)
const palette = readLightPalette(paletteCss)
const sheet = await PDFDocument.load(sheetBytes)
const info = sheet.context.lookup(sheet.context.trailerInfo.Info, PDFDict)

/** A position's start, from its "Mon YYYY - ..." dates, as a timestamp. */
function startOf(dates: string) {
  return Date.parse(`1 ${dates.split(' - ')[0]}`)
}

/** The committed sheet as pdf.js reads it, which is the viewer Firefox shows it in. */
async function openForReading() {
  const document = await getDocument({ data: new Uint8Array(sheetBytes), useSystemFonts: false }).promise

  return { document, page: await document.getPage(1) }
}

/**
 * The text items and links of every page, in drawing order. Read across pages so that a
 * sheet that has overflowed fails only the one-page check, not every check that reads.
 */
async function readEveryPage() {
  const { document } = await openForReading()
  const items: string[] = []
  const links: string[] = []

  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number)

    items.push(...(await page.getTextContent()).items.map(item => ('str' in item ? item.str : '')))
    links.push(...(await page.getAnnotations()).map(annotation => String(annotation.url ?? annotation.unsafeUrl ?? '')).filter(Boolean))
  }

  return { items, links }
}

/** The colour of the sheet's top-left corner, drawn the way the viewer or the printer draws it. */
async function cornerColour(intent: 'display' | 'print') {
  const { document, page } = await openForReading()
  const viewport = page.getViewport({ scale: 0.25 })
  const { context } = document.canvasFactory.create(viewport.width, viewport.height)

  await page.render({
    canvas: null,
    canvasContext: context,
    viewport,
    intent,
    optionalContentConfigPromise: document.getOptionalContentConfig({ intent })
  }).promise

  const [red, green, blue] = context.getImageData(2, 2, 1, 1).data

  return `#${[red, green, blue].map(channel => channel!.toString(16).padStart(2, '0')).join('')}`
}

describe('The resume Markdown', () => {
  it('reads as a name, a contact line and named sections', () => {
    expect(resume.name).toBe('Yash Parthiv Dave')
    expect(resume.contact).toHaveLength(5)
    expect(resume.sections.map(section => section.name)).toEqual(['Summary', 'Skills', 'Experience', 'Education'])
  })

  it('dates every title by month, newest first', () => {
    const month = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \\d{4}'
    const positions = resume.sections.flatMap(section => section.entries).flatMap(entry => entry.positions)

    expect(positions.length).toBeGreaterThan(0)
    for (const { role, dates } of positions) expect(dates, role).toMatch(new RegExp(`^${month} - (${month}|Present)$`))
    expect(positions.map(({ dates }) => startOf(dates))).toEqual(positions.map(({ dates }) => startOf(dates)).toSorted((left, right) => right - left))
  })

  // An employer-level heading with no title under it reads as one more employer: the
  // expert review's "Additional DeepSource Impact", folded into Harness on 2026-10-18.
  it('gives every employer heading a title and dates', () => {
    const employers = resume.sections.find(section => section.name === 'Experience')!.entries

    expect(employers.length).toBeGreaterThan(0)
    for (const employer of employers) expect(employer.positions.length, employer.title).toBeGreaterThan(0)
  })

  /*
   * The summary's years are a claim the dates already make, so it is held to them: the
   * time from the earliest start the resume shows to today, rounded to the nearest year
   * (the owner's call, 2026-10-17: 5 years 11 months reads as 6). The check is meant to
   * fail the month the claim goes stale; the fix is the summary's number and a fresh render.
   */
  it('states the years of experience its own dates add up to', () => {
    const starts = resume.sections.flatMap(section => section.entries).flatMap(entry => entry.positions).map(({ dates }) => startOf(dates))
    const earliest = new Date(Math.min(...starts))
    const today = new Date()
    const months = (today.getFullYear() - earliest.getFullYear()) * 12 + today.getMonth() - earliest.getMonth()
    const years = Math.round(months / 12)
    const summary = resume.sections.find(section => section.name === 'Summary')!.entries.flatMap(entry => entry.paragraphs).join(' ')

    expect(summary, `The summary should say ${years} years, counting from ${earliest.toISOString().slice(0, 7)}. Edit ${resumeSource}, then: ${rerender}`).toMatch(new RegExp(`\\b${years} years\\b`))
  })

  it('carries no phone number, and refuses one', () => {
    expect(phoneNumbersIn(markdown)).toEqual([])
    expect(phoneNumbersIn('Call +91 98765 43210 or (020) 555-0100 or tel:+919876543210')).toEqual(['+91 98765 43210', '(020) 555-0100', 'tel:+919876543210'])
    expect(phoneNumbersIn('Aug 2021 - Sep 2024, 200k+ LOC, 55-hour, (April 2021); 9.15 CGPA, 6s+ to under 2s')).toEqual([])
    expect(() => parseResume('# Name\nPlace | +91 98765 43210\n## Summary\nText.')).toThrow(/line 2 carries \+91 98765 43210; the published resume carries no phone number/)
  })

  // The owner's choice (2026-10-17): one block headed by the current employer, Harness,
  // naming the company it acquired, so both a reader and a tracking system see who
  // employs them now and the earlier title still says where it was held.
  it('reads a note after an employer heading, and heads the experience with the current employer', () => {
    const [entry] = parseResume('# Name\nPlace\n## Experience\n### Old Co | Acquired by New Co\nEngineer | 2021 - Present').sections[0]!.entries
    const [current] = resume.sections.find(section => section.name === 'Experience')!.entries

    expect(entry).toMatchObject({ title: 'Old Co', aside: 'Acquired by New Co' })
    expect(current).toMatchObject({ title: 'Harness', aside: 'Acquired DeepSource (YC W20)' })
    expect(current!.positions[0]!.dates).toMatch(/ - Present$/)
    expect(() => parseResume('# Name\nPlace\n## Experience\n### A | B | C')).toThrow(/line 4 should read "### Employer"/)
  })

  it('reads each title under an employer as a position of its own', () => {
    const [entry] = parseResume('# Name\nPlace\n## Experience\n### Employer\nSenior | 2023 - Present\nJunior | 2021 - 2023\n- Did it.').sections[0]!.entries

    expect(entry!.positions).toEqual([
      { role: 'Senior', dates: '2023 - Present' },
      { role: 'Junior', dates: '2021 - 2023' }
    ])
    expect(entry!.items).toEqual(['Did it.'])
  })

  it('refuses Markdown the sheet has no place for, naming the line', () => {
    expect(() => parseResume('# Name\nPlace\n## Links\n- [Site](https://example.com)')).toThrow(/line 4 uses Markdown/)
    expect(() => parseResume('# Name\nPlace\n## Experience\n### Employer\nRole without dates')).toThrow(/line 5 should read/)
    expect(() => parseResume('# Name\nPlace\n## Summary\n#### Too deep')).toThrow(/line 4 is a heading deeper/)
  })

  it('refuses the dashes and emoji the content rules forbid', () => {
    expect(() => parseResume('# Name\nPlace\n## Experience\n- Shipped it 🎉')).toThrow(/line 4 carries 🎉/)
    expect(() => parseResume('# Name\nPlace\n## Experience\n### Employer\nRole | 2021 – Present')).toThrow(/line 5 carries/)
  })

  it('reads the palette the site paints light mode with', () => {
    expect(palette).toMatchObject({ surface: '#f5f4ed', ink: '#141413', accent: '#1b365d' })
  })
})

describe('The committed Resume sheet', () => {
  it('is drawn from the current resume, contract and palette', async () => {
    const recorded = info.lookupMaybe(PDFName.of(resumeDigestKey), PDFString)?.decodeText()

    expect(recorded, `${resumeSheet} is stale. ${rerender}`).toBe(await digestResumeInputs(repositoryRoot))
  })

  it('is one A4 page', () => {
    const toPoints = (millimetres: number) => millimetres / 25.4 * 72
    const { width, height } = sheet.getPage(0).getSize()

    expect(sheet.getPageCount(), `The resume runs past one page. Shorten ${resumeSource}: the sizes come from resumeFloors and are not shrunk to fit.`).toBe(1)
    expect(width).toBeCloseTo(toPoints(resumePage.widthMillimetres), 0)
    expect(height).toBeCloseTo(toPoints(resumePage.heightMillimetres), 0)
  })

  it('names its title, author and language', () => {
    expect(sheet.getTitle()).toBe(resumeTitle(resume.name))
    expect(sheet.getAuthor()).toBe(resume.name)
    expect(sheet.catalog.lookupMaybe(PDFName.of('Lang'), PDFString)?.decodeText()).toBe('en')
  })

  // Chromium embeds the face it actually set, so a font the page failed to load shows
  // up here as Georgia or a sans rather than as a page that merely looks a little off.
  it('is set in Noto Serif alone', () => {
    const faces = sheet.context.enumerateIndirectObjects()
      .map(([, object]) => object)
      .filter((object): object is PDFDict => object instanceof PDFDict && object.get(PDFName.of('Type')) === PDFName.of('Font'))
      .map(font => font.get(PDFName.of('BaseFont'))?.toString())
      .filter(name => name !== undefined)

    expect(faces.length).toBeGreaterThan(0)
    for (const face of faces) expect(face).toMatch(/NotoSerif/)
  })

  it('shows the parchment on screen and leaves the paper white', async () => {
    const layers = [...await (await openForReading()).document.getOptionalContentConfig()]

    expect(layers.map(([, group]) => group.name)).toEqual([resumeScreenGround.layerName])
    expect(await cornerColour('display')).toBe(palette.surface)
    expect(await cornerColour('print')).toBe('#ffffff')
  })

  /*
   * An applicant tracking system that ignores the tags reads the page's text in the
   * order it was drawn. A positioned element is drawn after everything that is not, so
   * bullets drawn with `position: relative` once came after every heading and date on
   * the page: four empty sections, then a block of orphaned bullets.
   */
  it('draws its text in reading order, each employer before its own bullets', async () => {
    const drawn = (await readEveryPage()).items
      .join(' ')
      .replace(/\s+/g, ' ')
    const at = (words: string) => {
      const index = drawn.indexOf(words)

      expect(index, words).toBeGreaterThanOrEqual(0)

      return index
    }

    const landmarks = resume.sections.flatMap(section => [
      section.name,
      ...section.entries.flatMap(entry => [
        ...(entry.title ? [entry.title] : []),
        ...entry.positions.map(position => position.dates),
        ...entry.items.map(item => item.replace(/\*\*/g, '').slice(0, 24))
      ])
    ])
    const positions = landmarks.map(at)

    expect(positions).toEqual(positions.toSorted((left, right) => left - right))
  })

  it('carries every word of the resume as text a machine can read', async () => {
    const text = (await readEveryPage()).items
      .join(' ')
      .replace(/\s+/g, ' ')
    const plain = (words: string) => words.replace(/\*\*/g, '').replace(/https:\/\/(www\.)?/g, '')

    const expected = [
      resume.name,
      ...resume.sections.map(section => section.name),
      ...resume.sections.flatMap(section => section.entries.flatMap(entry => [
        ...(entry.title ? [entry.title] : []),
        ...(entry.aside ? [entry.aside] : []),
        ...entry.positions.flatMap(({ role, dates }) => [role, dates]),
        ...entry.paragraphs,
        ...entry.items
      ]))
    ]

    // Compared without whitespace: where a line wraps decides where the extracted text
    // breaks, and a wrap after "frontend/" reads back as "frontend/ full-stack".
    const unspaced = (words: string) => words.replace(/\s+/g, '')

    for (const words of expected) expect(unspaced(text)).toContain(unspaced(plain(words)))
  })

  // The browser writes a bare origin with its root slash, as every address bar does.
  it('links the email address, the site and both profiles', async () => {
    const { links } = await readEveryPage()

    expect(links).toEqual(['mailto:connect@amorpheuz.dev', 'https://amorpheuz.dev/', 'https://github.com/Amorpheuz', 'https://www.linkedin.com/in/Amorpheuz'])
  })

  it('carries no phone number in its text or its links', async () => {
    const { items, links } = await readEveryPage()
    const text = items.join(' ')

    expect(phoneNumbersIn(text)).toEqual([])
    expect(links.filter(link => link.startsWith('tel:'))).toEqual([])
  })
})

/*
 * The type and margins are set from print guidance and never tuned to make a resume fit.
 * These hold the contract and the printed PDF to those floors, so when the resume grows
 * the one-page check fails and the words give way, not the type.
 */
describe('The Resume sheet\'s guideline floors', () => {
  it('sets the body at 10pt or more and nothing under 9pt', () => {
    const sizes = Object.entries(resumeType)

    expect(resumeType.body.size).toBeGreaterThanOrEqual(points(resumeFloors.bodyPoints))
    expect(resumeType.body.lineHeight).toBeGreaterThanOrEqual(resumeFloors.bodyLineHeight)
    for (const [name, { size }] of sizes) expect(size, name).toBeGreaterThanOrEqual(points(resumeFloors.smallestPoints))
  })

  it('keeps at least half an inch of paper on every side', () => {
    const inch = 96

    for (const side of ['paddingTop', 'paddingInline', 'paddingBottom'] as const) {
      expect(resumeFrame[side], side).toBeGreaterThanOrEqual(resumeFloors.pageMarginInches * inch)
    }
  })

  // Read from the PDF itself, so a stylesheet rule that overrides the contract cannot
  // shrink anything past the floor unseen. A PDF's user space is in points.
  it('prints no text under 9pt, sets most of it at 10pt or more, and keeps it off the margins', async () => {
    const document = await getDocument({ data: new Uint8Array(sheetBytes), useSystemFonts: false }).promise
    const margin = resumeFloors.pageMarginInches * 72
    const sizes: number[] = []

    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number)
      const [, , width, height] = page.view

      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item) || !item.str.trim()) continue
        const [a, b, , , x, y] = item.transform
        const size = Math.hypot(a, b)

        sizes.push(size)
        expect(size, item.str).toBeGreaterThanOrEqual(resumeFloors.smallestPoints - 0.01)
        expect(x, item.str).toBeGreaterThanOrEqual(margin - 0.5)
        expect(x + item.width, item.str).toBeLessThanOrEqual(width! - margin + 0.5)
        expect(y, item.str).toBeGreaterThanOrEqual(margin - 0.5)
        // Noto Serif's capitals stand 0.714 of the size above the baseline; the rest of
        // the em is space the face reserves, not ink.
        expect(y + size * 0.714, item.str).toBeLessThanOrEqual(height! - margin + 0.5)
      }
    }

    const counts = new Map<number, number>()
    for (const size of sizes) counts.set(Math.round(size * 100) / 100, (counts.get(Math.round(size * 100) / 100) ?? 0) + 1)
    const [mostCommon] = [...counts].toSorted(([, left], [, right]) => right - left)[0]!

    expect(mostCommon).toBeGreaterThanOrEqual(resumeFloors.bodyPoints - 0.01)
  })
})
