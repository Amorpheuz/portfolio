import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib'
// Node resolves no extensions, so the runnable script spells these imports in full.
import {
  resumeDigestKey,
  resumeFontFiles,
  resumeScreenGround,
  resumeSheet,
  resumeSource,
  resumeTitle
} from '../contracts/resume.contract.ts'
import { digestResumeInputs, parseResume, readLightPalette, renderResumeSheet } from '../lib/resume.sheet.ts'
import type { ResumePalette } from '../lib/resume.sheet.ts'

/**
 * Draws the Resume sheet from the authored Markdown and writes the committed PDF.
 *
 * Run it whenever the resume, the sheet's contract or the palette changes;
 * `tests/contracts/resume-sheet.test.ts` fails until it has been, naming this command.
 * Afterwards, `node scripts/generate-manifest-inventories.ts` records the new checksum.
 *
 *   node scripts/render-resume.ts
 */

const repositoryRoot = new URL('../', import.meta.url)
const require = createRequire(import.meta.url)

/**
 * A face as a data URL. The page is set from a string, so it has no address its fonts
 * could be relative to, and a face the browser cannot fetch is silently replaced by
 * Georgia: carrying the bytes in the page leaves nothing to fetch.
 */
async function fontUrl(specifier: string) {
  const bytes = await readFile(require.resolve(specifier))

  return `data:font/woff2;base64,${bytes.toString('base64')}`
}

async function printSheet(html: string) {
  const browser = await chromium.launch()

  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)

    return await page.pdf({
      // The sheet's own `@page` rule names the paper. A size passed here is rounded to
      // whole pixels first, which leaves an A4 page 0.6pt too wide.
      preferCSSPageSize: true,
      printBackground: true,
      // A tagged PDF carries its reading order and headings, for screen readers and for
      // the applicant tracking systems a resume is mostly read by first.
      tagged: true
    })
  } finally {
    await browser.close()
  }
}

/** A colour token as the three fractions a PDF fill operator takes. */
function pdfColour(hex: string) {
  return [1, 3, 5].map(at => (Number.parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(4)).join(' ')
}

/**
 * Lays the parchment under every page, in a layer that is on for viewing and off for
 * printing, and marks it as an artifact so a tagged reading order never reaches it.
 */
function paintScreenGround(document: PDFDocument, palette: ResumePalette) {
  const context = document.context
  const layer = context.register(context.obj({
    Type: 'OCG',
    Name: PDFString.of(resumeScreenGround.layerName),
    Intent: ['View', 'Design'],
    Usage: {
      View: { ViewState: 'ON' },
      Print: { Subtype: 'Print', PrintState: 'OFF' }
    }
  }))

  document.catalog.set(PDFName.of('OCProperties'), context.obj({
    OCGs: [layer],
    D: {
      ON: [layer],
      Order: [],
      // Auto-state: a viewer that reads usage turns the layer off when the event is a print.
      AS: [
        { Event: 'View', OCGs: [layer], Category: ['View'] },
        { Event: 'Print', OCGs: [layer], Category: ['Print'] }
      ]
    }
  }))

  for (const page of document.getPages()) {
    const { width, height } = page.getSize()
    const resources = page.node.Resources()!
    resources.set(PDFName.of('Properties'), context.obj({ [resumeScreenGround.resourceName]: layer }))

    const ground = context.register(context.flateStream(
      `/OC /${resumeScreenGround.resourceName} BDC /Artifact BMC q ${pdfColour(palette.surface)} rg 0 0 ${width} ${height} re f Q EMC EMC\n`
    ))
    const contents = page.node.get(PDFName.of('Contents'))!
    const existing = contents instanceof PDFArray ? contents.asArray() : [contents]

    page.node.set(PDFName.of('Contents'), context.obj([ground, ...existing]))
  }
}

const markdown = await readFile(new URL(resumeSource, repositoryRoot), 'utf8')
const resume = parseResume(markdown)
const palette = readLightPalette(await readFile(new URL('app/assets/css/palette.css', repositoryRoot), 'utf8'))
const fonts = { 400: await fontUrl(resumeFontFiles[400]), 500: await fontUrl(resumeFontFiles[500]) }

const document = await PDFDocument.load(await printSheet(renderResumeSheet(resume, palette, fonts)))

paintScreenGround(document, palette)
document.setTitle(resumeTitle(resume.name), { showInWindowTitleBar: true })
document.setAuthor(resume.name)
document.setLanguage('en')
document.setCreator('amorpheuz.dev scripts/render-resume.ts')
document.context.lookup(document.context.trailerInfo.Info, PDFDict).set(PDFName.of(resumeDigestKey), PDFString.of(await digestResumeInputs(repositoryRoot)))

await writeFile(new URL(resumeSheet, repositoryRoot), await document.save())
console.log(`Wrote ${resumeSheet} (${document.getPageCount()} page) from ${resumeSource}.`)
