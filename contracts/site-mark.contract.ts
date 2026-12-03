/**
 * The site's mark, and everything about it that is decided rather than drawn.
 *
 * The design system says there is no logo and that the name set in type is the mark, so
 * the favicon is the site's initial in the site's own face on the site's own ground.
 * It is the last repository-owned image: the Social card the whole site once shared was
 * retired when every route gained one of its own, and every other picture the site
 * publishes was authored into a document.
 *
 * Unlike a Social card, a favicon is not drawn per page and does not change when the
 * content does, so it is rendered once by `scripts/render-site-mark.ts` and committed.
 * What lives here is what the script and the check would otherwise have to agree on
 * separately, and `tests/contracts/site-mark-contract.test.ts` holds the committed files
 * to it.
 */

/**
 * The letter. The site's name is Yash Dave and a mark this small can carry one glyph,
 * so it carries the initial the name is read by rather than a monogram that would be
 * two shapes fighting for the same 16 pixels.
 */
export const siteMark = 'Y'

/** The light Colour mode's page Ground. A favicon is one image, so it cannot follow a reader's mode; it is drawn in light for the same reason a Social card is. */
export const siteMarkGround = '#f5f4ed'

/**
 * The Accent, which is the one place on this site it is spent on something that is not
 * a link.
 *
 * The rule it bends is about Ink: the Accent is never set on page text that is not a
 * link, because a reader cannot tell an accented word from a link. A favicon carries no
 * text a reader could mistake for one — it is a mark in browser chrome, beside a tab
 * title the site does not draw — and the site's strongest Ink at 16px on parchment is a
 * near-black smudge in a row of coloured marks. The owner chose the Accent for it in
 * ticket 13's sweep.
 */
export const siteMarkColour = '#1b365d'

/**
 * How much of the square the letter fills, as a fraction of the edge.
 *
 * Noto Serif's cap height is 0.714 of the em, so a glyph set at the full edge would
 * stand about five sevenths of it and sit low. Two thirds leaves the mark optically
 * centred with a margin that survives a browser rounding the square down to 16 pixels.
 */
export const siteMarkScale = 2 / 3

/**
 * The face, addressed by package specifier the way the Social card's is. The mark is
 * one Latin capital, so the Latin subset covers it and the extended subset the card
 * also loads is never consulted.
 */
export const siteMarkFontFile = '@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2'

/** The family name the renderer registers the face under and the mark is set in. */
export const siteMarkFontFamily = 'Noto Serif'

/**
 * The size the mark is drawn at before it is reduced.
 *
 * A serif capital rasterised straight into a 16px square loses the thin strokes that
 * make it a serif at all. Drawing it once, large, and reducing it with a resampling
 * filter keeps those strokes as grey rather than dropping them, which is what makes the
 * smallest icon still read as this typeface.
 */
export const siteMarkRenderedEdge = 512

/**
 * The PNG marks the site publishes, by edge length.
 *
 * 16 and 32 are what a browser asks for; 64 and 128 are what a bookmark, a pinned tab,
 * or an operating system's own list reaches for, and they were published before the
 * redesign, so retiring them here would break a reference this ticket never looked at.
 */
export const faviconPngSizes = [16, 32, 64, 128] as const

/** Where one PNG mark is committed, relative to the repository root. */
export function faviconPngPath(edge: number): string {
  return `public/images/favicon-${edge}x${edge}.png`
}

/**
 * The sizes the `.ico` carries. It is the mark a browser falls back to when it reads no
 * `<link>` at all, so it holds the two sizes browser chrome actually draws plus the 48
 * that Windows asks for, each as a PNG inside the container.
 */
export const faviconIcoSizes = [16, 32, 48] as const

/** Where the fallback mark is committed, relative to the repository root. */
export const faviconIcoPath = 'public/favicon.ico'
