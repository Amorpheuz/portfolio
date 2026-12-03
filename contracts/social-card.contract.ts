/**
 * The Social card every canonical HTML route carries, and everything about it that is
 * decided rather than drawn.
 *
 * A card is the one image on this site whose audience is other people's crawlers. It is
 * drawn at build time, in the site's own palette and face, from the page's own title —
 * so a shared post looks like the page it points at rather than like a cropped
 * screenshot from its body or one repository-owned image standing in for the whole
 * site.
 *
 * What lives here is what two readers would otherwise have to agree on separately: the
 * size, the format, the colours, the type, and the rule that decides how large a title
 * is set. `app/components/OgImage/SocialCard.takumi.vue` draws exactly this, and
 * `tests/contracts/social-card-contract.test.ts` measures the claims it makes.
 */

/**
 * 1.91:1, the aspect every platform crops a preview to, at the size they all accept.
 * The module's own default is 1200×600, which is close enough to look right in a
 * template and wrong in a timeline, so the size is stated here and configured from here.
 */
export const socialCardDimensions = { width: 1200, height: 630 } as const

/**
 * PNG, chosen for compatibility rather than for bytes.
 *
 * This is the one image on the site whose readers are other people's crawlers, and
 * their format support is both inconsistent and invisible to us: a preview that fails
 * renders as nothing at all, which is worse for the page than a large one that renders.
 * Every platform that shows a preview reads PNG. Delivering the images a *visitor*
 * downloads as few bytes as possible is a different goal with a different answer, and
 * it belongs to the image-delivery ticket rather than to this one.
 */
export const socialCardExtension = 'png' as const

/** The media type the format above is served as, for a seam that asserts the response. */
export const socialCardMediaType = 'image/png' as const

/**
 * The directory every generated card lands in, relative to the root of the generated
 * tree.
 */
export const socialCardDirectory = '_og'

/**
 * Where one route's card is published.
 *
 * The card is named after the page it belongs to. That is not the name the renderer
 * gives it: left alone it spells the facts it drew from into the filename —
 * `a_amorpheuz.dev+-+About,c_SocialCard,title_About,…png` — and Cloudflare answers any
 * asset path containing a comma with a 307 to its percent-encoded form. A redirect is
 * not a failure for a browser, but a card's readers are other people's crawlers, and
 * this is the one image on the site whose whole job is to survive being fetched by
 * software nobody here can test against. A preview that fails renders as nothing at
 * all, so the cards are published where nothing has to be normalised to reach them.
 *
 * Naming them after the route rather than after the drawing is what makes them stable:
 * a card redrawn from an edited title arrives at the URL the old one already had, which
 * is exactly why the family revalidates rather than being frozen.
 *
 * `modules/social-cards.ts` is what moves them there, once the build has drawn them.
 */
export function socialCardPathOf(route: string): string {
  const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')

  return `/${socialCardDirectory}/${name}.${socialCardExtension}`
}

/**
 * The card is one fixed image, so it can only be drawn in one Colour mode, and it is
 * drawn in the light one: the parchment page is the site's own default, and a preview
 * cannot follow the reader's setting however it is drawn.
 *
 * These are the light-mode Palette values, transcribed from `app/assets/css/palette.css`
 * because a Takumi template is rendered without a stylesheet to resolve a token
 * through. The transcription is the only one in the repository, and the contract test
 * reads the stylesheet and fails if either drifts from it.
 */
export const socialCardPalette = {
  /** `--surface`: the page itself. */
  ground: '#f5f4ed',
  /** `--ink`: the title, as the strongest Ink on the page Ground. */
  ink: '#141413',
  /**
   * `--ink-muted`: the origin and the footing.
   *
   * The page sets a margin note in the subtlest Ink, and a card does not, because a
   * card is never read at the size it was drawn. Every platform renders one between a
   * third and a half of 1200px, which puts a note that measured 4.92:1 on the page at
   * around eight pixels in a timeline — a ratio that passes a check and a size that
   * defeats it. One step up the Inks answers at 7.54:1 instead.
   */
  inkMuted: '#504e49'
} as const

/**
 * The face every line of the card is set in. It is the site's own text face, and the
 * card carries no code, so the mono face never reaches one.
 */
export const socialCardFontFamily = 'Noto Serif' as const

/**
 * The font files the card is drawn from, vendored exactly as the site's own are.
 *
 * Both Latin subsets are listed, in the order a renderer should consult them: the basic
 * face sets every title the corpus publishes today, and the extended one is what keeps
 * a title that reaches past ASCII from arriving as a row of missing glyphs. Their
 * ranges are Fontsource's own, as `app/assets/css/typefaces.css` states them for the
 * site.
 *
 * Only the 400 weight is here, because the card sets its one large line at 400: the
 * design separates a title from a note by size and colour rather than by weight, so the
 * 500 the design system also allows never reaches a card. `modules/social-cards.ts`
 * is what hands these to the renderer, and says why that takes a module at all.
 */
export const socialCardFaces = [
  {
    family: socialCardFontFamily,
    weight: 400,
    file: '@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2',
    unicodeRange: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
  },
  {
    family: socialCardFontFamily,
    weight: 400,
    file: '@fontsource/noto-serif/files/noto-serif-latin-ext-400-normal.woff2',
    unicodeRange: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'
  }
] as const

/**
 * The card's type, in the one weight a card uses.
 *
 * The site's own display line is 44px in a 624px column; a card is a different medium
 * at a different size, so the scale is the card's own rather than the page's. What it
 * keeps is the relationship: one large line in reading ink, and everything else a note.
 *
 * Every size here is pre-compensated for reduction. A page is read at the size it was
 * set; a card never is, so a size that looks modest at 1200px is the one that survives
 * a timeline and a size that looks careful is the one that disappears.
 */
export const socialCardType = {
  /**
   * The origin and the footing. It is deliberately not the 14px a margin note takes on
   * the page: at the widths a card is rendered, that arrives at six pixels.
   */
  note: { size: 28, weight: 400, lineHeight: 1.45 },
  /** A title short enough to stand alone on one line, which fills the frame. */
  shortTitle: { size: 96, weight: 400, lineHeight: 1.1, letterSpacing: '-0.014em' },
  /** The one large line, at the size a title of ordinary length fills the frame at. */
  title: { size: 72, weight: 400, lineHeight: 1.15, letterSpacing: '-0.01em' },
  /** The same line for a long title, which would otherwise run past three lines. */
  longTitle: { size: 56, weight: 400, lineHeight: 1.18, letterSpacing: '-0.006em' }
} as const

/**
 * The card's grid: the page's own 200px hanging margin and 624px reading column, scaled
 * to the frame the card leaves inside its padding. The origin hangs in the margin and
 * the title crosses both, which is what the design system says the page's one large
 * line does.
 */
export const socialCardFrame = {
  padding: 88,
  /** The page's 200px hanging margin, 48px gutter and 624px reading column, scaled to
   * the 1024px the padding leaves — so the card's grid is the page's grid rather than a
   * second set of measurements that merely looks like it. */
  margin: 235,
  gutter: 56,
  column: 733,
  /** The space between the origin and a title that a footing closes. */
  titleGap: 40
} as const

/**
 * The most lines a title may take before its last one ends in an ellipsis.
 *
 * Five is what the frame holds at the long size between the title's top and the
 * footing; a sixth pushes the footing into the bottom padding. The size steps keep every
 * title the corpus publishes to three lines, so this never cuts one today. It is the
 * floor under a title nobody has written yet, and cutting it costs little, because every
 * platform prints the full title as text beside the card.
 */
export const socialCardTitleLines = 5

/**
 * How long a title has to be before it is set smaller.
 *
 * A card's frame holds about three lines of the large size, and the corpus carries
 * titles from five characters to seventy-five. The threshold is a character count
 * rather than a measurement because the renderer lays the line out itself and reports
 * nothing back, so the rule has to be decidable before it draws. The contract test
 * holds every title the corpus publishes to the budget this rule puts it in, which is
 * what keeps an estimate honest.
 */
export const longSocialCardTitleLength = 60

/**
 * How short a title has to be before it is set larger.
 *
 * A page called `Posts` is five characters in a frame built for seventy-five, and left
 * at the ordinary size it occupies a corner of the card and leaves the rest blank. The
 * largest size is what a title this short is for: one word, one line, filling the frame
 * the way the page's own large line fills its column.
 */
export const shortSocialCardTitleLength = 12

export function socialCardTitleType(title: string) {
  if (title.length <= shortSocialCardTitleLength) {
    return socialCardType.shortTitle
  }

  return title.length > longSocialCardTitleLength ? socialCardType.longTitle : socialCardType.title
}

/**
 * What the card says beneath its title, which is whatever the page's own margin says
 * about itself: a post's publication date, and the word a project is one of. The
 * standard pages and the two Collection indexes say nothing there — the title of a page
 * called About is the whole of what the page is, and a label repeating it would be
 * decoration.
 */
export interface SocialCardSubject {
  /** The page's own title, unsuffixed: what the card is of. */
  title: string
  /** The publication date of a post, as the Published detail's margin formats it. */
  date?: string
  /** The kind a Published detail is one of, where the design names it. */
  kind?: 'Project'
}

export function socialCardFooting(subject: SocialCardSubject): string | undefined {
  return subject.date ?? subject.kind
}

/**
 * The card read aloud.
 *
 * A card is made entirely of type, so its alternative text is the lines it carries in
 * the order it carries them rather than a description of a picture. Nothing is invented
 * for it and nothing it shows is left out, which is what keeps it true of the image
 * after a title or a date changes.
 */
export function socialCardAlt(subject: SocialCardSubject & { origin: string }): string {
  return [subject.origin, subject.title, socialCardFooting(subject)]
    .filter(line => line !== undefined)
    .join(' - ')
}
