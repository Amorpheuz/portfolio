/**
 * What a visitor actually downloads for a picture, and every choice behind it.
 *
 * The site renders images in one place — a Figure in a Published detail's body — and
 * commits the file behind each one. Those files were saved for an archive rather than
 * for a page: 1920px screenshots for a 624px column, and six animated GIFs that are
 * 6.5MB of the 7.3MB the repository publishes. This states how each one is offered
 * instead, so that `modules/image-delivery.ts`, which encodes, and
 * `PublishedFigure.vue`, which renders, are two readers of one decision.
 *
 * Three rules do the whole of it, and two of them are traps rather than arithmetic:
 *
 * - **Never wider than the source.** Upscaling invents pixels. It makes the variant
 *   heavier than the photograph while carrying no more detail than it had.
 * - **Never heavier than the committed file.** A well-compressed PNG re-encoded at its
 *   own size comes out *bigger* — ticket 07 shipped that briefly, at 95,560 bytes
 *   against the 77,265 the repository holds. Where a variant loses, it is not
 *   published and the committed file is served.
 * - **Animation survives.** Flattening an animated GIF to its first frame reports an
 *   enormous saving and publishes a still picture, so a saving is never on its own the
 *   evidence that this worked. The encoder is handed every frame and
 *   `tests/generated/image-delivery-output.test.ts` counts the frames of what is served.
 *
 * ## Why this replaced `@nuxt/image`
 *
 * The site carried `@nuxt/image` from its first commit and no page ever asked it for
 * anything: body images are the only pictures the design renders, and they are written
 * as Markdown rather than as a component. What it did carry was a whole delivery
 * family, `/_ipx/`, whose URLs are transform modifiers over the original path — so a
 * replaced photograph reuses every derivative URL it already had, and no derivative of
 * it could ever be cached beyond a revalidation.
 *
 * Both facts point the same way, so the module was removed rather than adopted. A
 * variant here is named by a digest of its own bytes, which is what a replaced
 * photograph changes, so this family *can* be frozen — and `routes.contract.ts` is
 * where that is recorded, beside the reason `/_ipx/` never could be.
 */

/**
 * The reading column, in CSS pixels. `app/assets/css/main.css` declares it as
 * `--column-text`, and the contract test reads the stylesheet rather than trusting this
 * copy of it: a column that moved without this moving would deliver every picture for a
 * width the page had stopped using.
 */
export const readingColumnWidth = 624

/**
 * What the two gutters either side of the column take when the page is narrower than
 * the column plus them. The stylesheet spells it as `100% - 40px`, which is the 20px
 * gutter of the narrowest breakpoint counted twice.
 */
export const readingColumnGutters = 40

/**
 * The `sizes` a browser reads the offered widths against, stated in the column's own
 * measurements.
 *
 * Without it the widths are unusable: a browser assumes the image fills the viewport
 * and takes the widest thing offered. The breakpoint is the width at which the column
 * plus its gutters stops fitting — below it the column is whatever the viewport leaves,
 * and at or above it the column is its full 624px whatever the window does.
 *
 * It is written with `calc` rather than `min` because `sizes` is read by the preload
 * scanner before anything else about the document is known, and `calc` is the form
 * every browser that understands the attribute at all has always understood.
 */
export const deliverySizes
  = `(max-width: ${readingColumnWidth + readingColumnGutters}px) `
    + `calc(100vw - ${readingColumnGutters}px), ${readingColumnWidth}px`

/**
 * The one modern format every offered variant is encoded in.
 *
 * WebP is the only format that answers the whole corpus with one encoder: it is the
 * only widely delivered modern format that carries animation, and six of the nineteen
 * pictures this site publishes are animated. Offering a second format would mean
 * offering it for the screenshots alone and leaving the recordings — which are the
 * bytes — to the format that already handles them, for a second encode of the part
 * that was never the problem.
 */
export const deliveryFormat = 'webp' as const

/** The media type a browser selects the offer by, which is the format's own. */
export const deliveryMediaType = `image/${deliveryFormat}` as const

/**
 * The directory every variant is published under, relative to the root of the generated
 * tree. Variants are published flat inside it so that one `_headers` pattern of a
 * single path label claims the whole family and can reach nothing below it.
 */
export const imageVariantDirectory = '_img'

/**
 * How much of a variant's checksum its name carries. Eight hex characters is what the
 * bundler's own fingerprints use, and the family it has to tell apart is the couple of
 * dozen pictures one corpus publishes rather than a namespace.
 */
export const variantDigestLength = 8

/**
 * The widths one source is offered at: the width the layout uses and twice it, for a
 * retina display, with neither ever past the source's own width.
 *
 * A source narrower than the column yields one width, its own — the two the layout
 * would ask for both collapse onto it, and they would be the same file twice.
 */
export function deliveryWidths(sourceWidth: number): number[] {
  const wanted = [readingColumnWidth, readingColumnWidth * 2]

  return [...new Set(wanted.map(width => Math.min(width, sourceWidth)))]
}

/**
 * Where a picture's dark counterpart is committed, if it has one: beside it, under its
 * own name with `-dark` before the extension. Committing that file is the whole of how
 * an author offers one, so the Markdown names one picture whatever the Colour mode.
 */
export function darkCounterpartOf(source: string): string {
  return source.replace(/(\.[^./]+)$/, '-dark$1')
}

/** One encoded candidate, as the encoder reports it before anything is published. */
export interface EncodedVariant {
  width: number
  bytes: number
}

/**
 * The variants worth publishing, from the candidates the encoder produced.
 *
 * A variant earns its place by being smaller than the committed file it stands in front
 * of, and by every narrower variant having earned its place too. The second half is
 * what keeps the offer honest: a browser that matches a `<source>` never looks at the
 * `<img>` behind it, so an offer whose smallest member is a retina width hands a phone
 * pixels it cannot show. Where the narrowest candidate loses, nothing is offered and
 * the committed file is what the page serves.
 *
 * Candidates arrive ascending, as `deliveryWidths` produces them.
 */
export function offeredVariants<Variant extends EncodedVariant>(
  sourceBytes: number,
  candidates: readonly Variant[]
): Variant[] {
  const losing = candidates.findIndex(candidate => candidate.bytes >= sourceBytes)

  return losing === -1 ? [...candidates] : candidates.slice(0, losing)
}

/**
 * Where one variant is published.
 *
 * The name carries the source's filename so a build's output can be read, the width so
 * two variants of one picture are told apart on sight, and a digest of the variant's
 * own bytes so that a replaced photograph arrives at a URL nobody is holding. The
 * digest is the load-bearing part: it is what makes this family content-addressed, and
 * so the one family of images that can be cached forever.
 */
export function variantFileName(source: string, width: number, digest: string): string {
  const stem = source.split('/').at(-1)!.replace(/\.[^.]+$/, '')

  return `${stem}-${width}.${digest}.${deliveryFormat}`
}

/** The same name as the URL it is published at, which is the only place it is served. */
export function variantPathOf(source: string, width: number, digest: string): string {
  return `/${imageVariantDirectory}/${variantFileName(source, width, digest)}`
}

/** One published variant, as the page offers it. */
export interface ImageVariant {
  path: string
  width: number
}

/** Everything a Figure needs to offer one picture. */
export interface DeliveredImage {
  variants: readonly ImageVariant[]
}

/**
 * Every picture the build encoded, keyed by the committed file each offer stands in
 * front of. A picture nothing was worth offering for is absent rather than present with
 * an empty offer, so a reader asks one question rather than two.
 *
 * It is written to `.data/` by `modules/image-delivery.ts` and read by
 * `content.transformers.ts`, which is why the shape is stated here rather than in
 * either of them.
 */
export type DeliveredImages = Record<string, DeliveredImage | undefined>

/** The offer itself: each variant described by the width it actually is. */
export function srcsetOf(variants: readonly ImageVariant[]): string {
  return variants.map(variant => `${variant.path} ${variant.width}w`).join(', ')
}
