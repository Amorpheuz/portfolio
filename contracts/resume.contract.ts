/**
 * The Resume sheet: the Published resume's PDF, set as a page of this site.
 *
 * The owner writes the resume once, as the Markdown published at `/resume.md`, and the
 * PDF at `/resume.pdf` is drawn from it by `scripts/render-resume.ts` in the site's own
 * face, Inks and Accent, laid out on the site's one structural idea: names in a margin
 * column, everything read in the column beside it. A PDF drawn by hand beside the
 * Markdown could say something the Markdown does not; one drawn from it cannot.
 *
 * Like the Site mark it is rendered and committed rather than drawn by the build,
 * because drawing it takes a browser and the hosted build has none. What lives here is
 * what the script and the check would otherwise have to agree on separately, and
 * `tests/contracts/resume-sheet.test.ts` holds the committed PDF to it.
 */

/** The authored resume, which is also the Published resume's Markdown document. */
export const resumeSource = 'resume/website-1page-2026.md'

/** Where the script writes the sheet, which is also the Published resume's PDF document. */
export const resumeSheet = 'resume/website-1page-2026.pdf'

/**
 * Every file that decides what the sheet looks like. The script records a digest of
 * them inside the PDF, so a change to any of them without a fresh render is a stale
 * sheet the check can name rather than a difference nobody notices.
 */
export const resumeSheetInputs = [
  resumeSource,
  'contracts/resume.contract.ts',
  'lib/resume.sheet.ts',
  'app/assets/css/palette.css'
] as const

/**
 * The paper. A4 is what the owner's previous resume was set on and what a reader in
 * India prints on; it is stated in CSS pixels because the browser lays the page out in
 * them, at 96 to the inch.
 */
export const resumePage = {
  size: 'A4',
  widthMillimetres: 210,
  heightMillimetres: 297
} as const

/** CSS pixels in a point: the browser lays the page out at 96 to the inch, type is sized at 72. */
const pixelsPerPoint = 96 / 72

/** A length given in points, in the CSS pixels the stylesheet is written in. */
export function points(size: number) {
  return Math.round(size * pixelsPerPoint * 1000) / 1000
}

/**
 * The floors print guidance sets for a resume, which the sheet's sizes are chosen from
 * and never tuned below. Body text at 10pt or more and nothing under 9pt are the common
 * readability floor for a printed resume; half an inch is the narrowest margin most
 * printers and readers accept; and 1.4 is the tightest leading that still reads as
 * running text at that size.
 *
 * They exist because the alternative failed once: the sheet's type and spacing were
 * shrunk until this resume fit one page, which leaves the next added line to shrink it
 * again. Content fits the guidelines, not the other way round. When the resume runs
 * past one page, the fix is in the Markdown; `tests/contracts/resume-sheet.test.ts`
 * holds the sizes below to these floors so the type cannot quietly give way instead.
 */
export const resumeFloors = {
  bodyPoints: 10,
  smallestPoints: 9,
  pageMarginInches: 0.5,
  bodyLineHeight: 1.4
} as const

/**
 * The sheet's frame: the page's padding, then the site's margin column, gutter and
 * text column, scaled to the paper. The padding is the half-inch floor on every side, set
 * as the printed page's own margin so that every page keeps it, even one a resume that
 * has outgrown the sheet spills onto.
 * The site's 200px margin against a 624px column becomes 164px against about 506px, a
 * wider margin in proportion, because on the sheet it carries each employer, title and
 * date range as well as the section names: 164px holds "Senior Software Engineer", a
 * title as long as most, on one line at `entry`.
 */
export const resumeFrame = {
  paddingTop: 48,
  paddingInline: 48,
  paddingBottom: 48,
  marginColumn: 164,
  gutter: 28
} as const

/**
 * The print type scale, in points from the floors. It keeps the site's two weights and
 * its proportions rather than its sizes: the body is the 10pt floor, a section name sits
 * a step above it as `text-label` does, and the name is the sheet's one large line, as
 * `text-display` is the page's. The contact line is `meta`, the 9pt floor.
 *
 * `entry` is the one size the site has no counterpart for: the titles and dates in the
 * margin. They are what a recruiter scans the margin for, so they sit a half step
 * under the body rather than at `meta`, in `ink-secondary` and `ink-muted` rather than
 * the faintest Inks, and the employer above them takes weight 500. The site's rule
 * that metadata is set small and faint gives way here to the resume's first reading.
 */
export const resumeType = {
  name: { size: points(22), lineHeight: 1.15, weight: 500 },
  label: { size: points(11), lineHeight: 1.3, weight: 500 },
  body: { size: points(10), lineHeight: 1.45, weight: 400 },
  meta: { size: points(9), lineHeight: 1.4, weight: 400 },
  entry: { size: points(9.5), lineHeight: 1.4, weight: 400 }
} as const

/**
 * The vertical rhythm, in CSS pixels: the name block to the first section, section to
 * section, an employer to the next, and one bullet to the next. Space alone separates
 * them, as it does on the site: no rules, no boxes. These are the values the layout was
 * designed with, before any were narrowed to make one resume fit.
 */
export const resumeSpacing = {
  afterHeader: 38,
  betweenSections: 25,
  afterSectionName: 7,
  betweenEntries: 9,
  betweenItems: 3
} as const

/**
 * The palette tokens the sheet paints with, read from `palette.css` in light mode. A
 * PDF is one image, so it cannot follow a reader's mode, and is drawn in light for the
 * same reason a Social card is.
 */
export const resumePaletteTokens = ['surface', 'ink', 'ink-secondary', 'ink-muted', 'ink-subtle', 'accent', 'accent-underline'] as const

/** The faces, addressed by package specifier as the Site mark's is; the sheet is Latin only. */
export const resumeFontFiles = {
  400: '@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2',
  500: '@fontsource/noto-serif/files/noto-serif-latin-500-normal.woff2'
} as const

/**
 * The parchment Ground, which is the sheet on screen and never on paper.
 *
 * The page is printed with no background at all, and the parchment is painted under it
 * afterwards inside an optional content group that is on for viewing and off for
 * printing. A reader who prints the PDF gets the site's Inks on their own white paper
 * rather than a beige wash; a viewer that ignores optional content, as macOS Preview
 * may, prints the parchment, which is the same as having no layer at all.
 */
export const resumeScreenGround = {
  layerName: 'Screen ground',
  resourceName: 'ScreenGround'
} as const

/**
 * The Info dictionary key the digest of `resumeSheetInputs` is recorded under. It is a
 * key of this repository's own, which PDF allows, so no reader shows it as a keyword.
 */
export const resumeDigestKey = 'AmorpheuzSourceDigest'

/** What a PDF reader's title bar says, with the site's title separator. */
export function resumeTitle(name: string) {
  return `${name} - Resume`
}
