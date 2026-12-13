/**
 * What counts as a distinct page architecture, and which rendered surface stands for
 * each one.
 *
 * The usability gate asks its questions per architecture rather than per route: an
 * accessibility violation, a broken landmark, or an overflow at 360px belongs to the
 * composition that produced it, so checking all 22 Canonical URLs would re-ask one
 * question six or seven times while telling nobody anything new. What makes two
 * surfaces distinct is which Modules compose the document, not which content it
 * carries.
 *
 * By that test the corpus contains six architectures. Five are compositions inside
 * the Portfolio shell, which owns the header, primary navigation, footer, and skip
 * link. The sixth is the Missing route, which deliberately does not use the shell at
 * all and supplies its own main-content landmark and a header carrying nothing but the
 * site name.
 *
 * Where an architecture ships in two materially different presentations — a Collection
 * index listing project rows or post rows, a Published detail carrying a project's
 * resource links or a post's dates and tags — both variants are kept, because the
 * difference is a different DOM rather than different prose. That is also why the
 * evidence set the specification names is exactly this list: Home, About, Uses, a
 * keyboard, both Collection indexes, both Published detail variants, and the Missing route.
 *
 * The index once shipped two presentations that were obviously distinct: Projects as an
 * image-capable grid of cards, Posts as a dated list. The redesign retired the grid, and
 * both indexes are now the same composition — the title, the lede and count, then one
 * margin section per year of rows. What still separates them is the row itself: a
 * project row names its document with an `h3` and adds a technologies line, a post row
 * is a plain link. That is a different heading structure, so an accessibility result
 * measured on one says nothing about the other, and
 * `tests/generated/usability-gate-sampling.test.ts` fails if the two ever collapse into
 * the same shape, which would make the second surface a duplicate rather than evidence.
 *
 * Which route stands for an architecture is not arbitrary, though. An architecture is
 * only asked the questions its representative happens to render, so a Published detail
 * whose body carries no fenced code reports nothing about the highlighted code every
 * other Published detail carries — the gate passes, and stays silent about the part of
 * the reading frame most likely to fail a contrast threshold. Each Published detail
 * route below is therefore one that exercises as much of the highlighting as any
 * document in its Route namespace does, and
 * `tests/generated/usability-gate-sampling.test.ts` fails if a quieter one is ever
 * substituted.
 *
 * The redesign gave the reading frame two more compositions with the same property. A
 * Figure is a picture with a number and a caption, and a Contents rail is a second
 * navigation inside the document — neither is rendered by a document that does not
 * author one, and an accessibility or keyboard result from a Published detail carrying
 * neither says nothing about either. So the pair of Published detail routes below
 * carries both between them, and the same file fails if a sample ever stops carrying
 * what it stands for.
 */

export interface PageArchitecture {
  /** Stable identifier, used in test titles and screenshot artifact names. */
  id: string
  /**
   * Whether the Portfolio shell owns this document's header, primary navigation,
   * footer, and skip link. Not the main-content landmark: every architecture has one,
   * and an architecture outside the shell supplies its own. False marks a conscious
   * deviation, and the surfaces that deviate assert what they have and what they have
   * not explicitly, so neither can become an accident.
   */
  portfolioShell: boolean
  /**
   * What the browser reports on this architecture because the contract says so, rather
   * than because the page is broken. Anything not listed here fails the run, so an
   * allowance is a decision written down once rather than a silence the gate keeps.
   */
  contractedBrowserReports: readonly RegExp[]
}

/** Home: the shell around an editorial introduction and both published selections. */
export const landing: PageArchitecture = { id: 'landing', portfolioShell: true, contractedBrowserReports: [] }

/** About and Uses: the shell around one linear authored page. */
export const editorialPage: PageArchitecture = { id: 'editorial-page', portfolioShell: true, contractedBrowserReports: [] }

/** A keyboard under Uses: the shell around its specs, its keymap and its authored sections. */
export const keyboardPage: PageArchitecture = { id: 'keyboard-page', portfolioShell: true, contractedBrowserReports: [] }

/** Projects and Posts: the shell around the Collection index module. */
export const collectionIndex: PageArchitecture = { id: 'collection-index', portfolioShell: true, contractedBrowserReports: [] }

/** Project and post documents: the shell around the Published detail module. */
export const publishedDetail: PageArchitecture = { id: 'published-detail', portfolioShell: true, contractedBrowserReports: [] }

/**
 * The Missing route. It renders `error.vue` rather than `app.vue`, so it has no
 * primary navigation, footer, or skip link, never runs a client-side content query,
 * and writes the one piece of chrome it does keep — a header holding the site name and
 * nothing else — itself. Nothing about it is reachable through the shell's landmarks, so an
 * accessibility or keyboard result measured on any other surface says nothing about
 * it — which is what makes it distinct rather than an instance of one of the others.
 *
 * It is also the one architecture whose correct behaviour the browser reports as a
 * failure. The document answers a genuine 404 by contract, which the browser logs as a
 * failed resource, and the framework logs the same not-found error it is rendering. A
 * gate that failed on those would be failing on the Missing route working.
 */
export const selfContainedError: PageArchitecture = {
  id: 'self-contained-error',
  portfolioShell: false,
  contractedBrowserReports: [
    /^console error: Failed to load resource: the server responded with a status of 404 \(Not Found\)$/,
    /^console error: \[NUXT_E1005\]/
  ]
}

export interface RenderedSurface {
  /** Evidence name: the screenshot artifact and every test title are filed under it. */
  name: string
  route: string
  architecture: PageArchitecture
}

export const renderedSurfaces: readonly RenderedSurface[] = [
  { name: 'Home', route: '/', architecture: landing },
  { name: 'About', route: '/about', architecture: editorialPage },
  { name: 'Uses', route: '/uses', architecture: editorialPage },
  { name: 'Keyboard', route: '/uses/eave65', architecture: keyboardPage },
  { name: 'Projects index', route: '/projects', architecture: collectionIndex },
  { name: 'Posts index', route: '/posts', architecture: collectionIndex },
  { name: 'Project detail', route: '/projects/commiticons', architecture: publishedDetail },
  { name: 'Post detail', route: '/posts/wsl2-setup-dev-to-with-linux-but-on-windows', architecture: publishedDetail },
  { name: 'Missing route', route: '/no-such-resource', architecture: selfContainedError }
]

export interface EvidenceViewport {
  name: string
  width: number
  height: number
  /**
   * Whether the shell has folded its primary navigation into the menu at this width.
   *
   * It is stated rather than derived because it is the fact that makes a width worth
   * visiting twice: a collapsed shell is a different keyboard surface, with the
   * navigation behind a button instead of in the header. The shell collapses below
   * 600px, so one of the three agreed widths is collapsed and two are not.
   */
  collapsesNavigation: boolean
  /**
   * Whether the frame has folded its margin into the reading column at this width.
   *
   * Stated for the same reason as the collapse, and separately from it because the two
   * thresholds are different: the margin folds below 920px and the navigation below
   * 600px, which is what makes 768px a width of its own rather than a wider 360px or a
   * narrower 1440px. Where the margin has folded, a Published detail's Contents rail is
   * a disclosure rather than a list beside the text.
   */
  foldsMargin: boolean
}

/**
 * The agreed viewport set. The heights are tall enough to photograph a fold without
 * being the thing under test; every width-sensitive assertion reads the width.
 */
export const evidenceViewports: readonly EvidenceViewport[] = [
  { name: '360px', width: 360, height: 800, collapsesNavigation: true, foldsMargin: true },
  { name: '768px', width: 768, height: 900, collapsesNavigation: false, foldsMargin: true },
  { name: '1440px', width: 1440, height: 900, collapsesNavigation: false, foldsMargin: false }
]

/** The widest agreed width, where the shell shows its navigation in full. */
export const widestViewport: EvidenceViewport = evidenceViewports.at(-1)!

/** The narrowest agreed width, the hardest case for anything that has to fit. */
export const narrowestViewport: EvidenceViewport = evidenceViewports[0]!

/** The agreed widths a folded margin is measured at, which is both of the narrow two. */
export const foldedViewports: readonly EvidenceViewport[] = evidenceViewports.filter(viewport => viewport.foldsMargin)

/**
 * What a link that opens a new tab says after its own words, in its accessible name
 * alone: nothing on the page shows it, so a spec reading a link's text never finds it,
 * and one finding a link by its name has to ask for it.
 */
export const newTabNotice = ' (opens in new tab)'

/**
 * The destinations the shell offers, in order: the four sections, then the Published
 * resume as the global action that ends the list. Home is reached by the site name
 * instead. Both the shell's own header and the menu it collapses into must present
 * exactly these, so the list lives here rather than being spelled once per spec that
 * checks one of them.
 */
export const primaryNavigationLabels: readonly string[] = ['Projects', 'Posts', 'About', 'Uses', 'Resume']

/**
 * What assistive technology calls each of those destinations. The resume opens in a
 * tab of its own, so its name says so after the word the reader sees.
 */
export const primaryNavigationNames: readonly string[] = primaryNavigationLabels
  .map(label => label === 'Resume' ? `${label}${newTabNotice}` : label)

/**
 * The Rendered surfaces that carry no picture at all.
 *
 * Home and both Collection indexes, which is the imagery rule stated as a list of
 * surfaces rather than as a property of one: a summary carries no picture and the
 * landing page carries no picture, so what a check has to know is which surfaces those
 * are. Named here beside the list that defines them, so a surface added to the corpus is
 * classified in one place rather than found later by a spec that hardcoded three routes.
 */
export const picturelessSurfaces: readonly RenderedSurface[]
  = renderedSurfaces.filter(surface => ['/', '/projects', '/posts'].includes(surface.route))

/**
 * The Published detail whose body authors Figures, which is the one architecture that
 * renders a picture at all. Both Published detail surfaces are reading frames; what
 * makes this one the representative is its content, as with `proseLinkSurface` below.
 */
export const figureBearingSurface: RenderedSurface
  = renderedSurfaces.find(surface => surface.route === '/projects/commiticons')!

/**
 * The Published detail whose body offers a Contents rail, which is the other
 * composition the reading frame gained and the one the gate has to open for itself.
 *
 * Where the margin folds, the rail folds with it into a disclosure: its entries are
 * rendered but hidden, so the keyboard cannot reach one and a checker cannot measure
 * one until a reader presses the button. That makes the opened rail a Rendered surface
 * no URL reaches, exactly as the open Menu is, and the gate audits, traverses and
 * photographs it separately. This is the longest rail the corpus authors —
 * `tests/generated/usability-gate-sampling.test.ts` fails if a shorter one is ever
 * substituted — so the surface the gate opens is the one with the most to get wrong.
 */
export const contentsRailSurface: RenderedSurface
  = renderedSurfaces.find(surface => surface.route === '/posts/wsl2-setup-dev-to-with-linux-but-on-windows')!

/**
 * The Keyboard page, whose second Layer is a Rendered surface no URL reaches: its keys are
 * hidden until the Fn tab is pressed, and they are set in caps the first Layer never shows.
 */
export const keyboardSurface: RenderedSurface
  = renderedSurfaces.find(surface => surface.architecture === keyboardPage)!

/**
 * The portrait the profile record still carries and no surface renders. The design
 * allows it nowhere, and the file is still served, so the check that no page draws it
 * has to name it rather than trust that nothing links to it.
 */
export const unrenderedPortrait = '/images/yash_512.jpg'

/**
 * The authored page whose prose sets links inside a paragraph, which is the only place
 * a reader has to tell a link apart from the sentence around it.
 *
 * Both editorial pages share an architecture, so the architecture cannot select this
 * one: what makes it the representative is its content. It is named here rather than
 * addressed by route from a spec, so the route lives beside the list that defines it.
 */
export const proseLinkSurface: RenderedSurface
  = renderedSurfaces.find(surface => surface.route === '/uses')!

/** The Missing route, addressed by the architecture that defines it rather than by position. */
export const missingRouteSurface: RenderedSurface
  = renderedSurfaces.find(surface => surface.architecture === selfContainedError)!
