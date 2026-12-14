# Portfolio Publishing

The public identity and publishing language for the portfolio, its authored content, and compatibility with previously published URLs.

## Language

**Canonical URL**:
The single authoritative public HTTPS URL for a page or document, using `amorpheuz.dev` and no trailing slash except the root path.
_Avoid_: Preferred URL, primary URL

**Canonical slug**:
An explicit, stable, lowercase ASCII kebab-case identifier for a published post or project. It is unique within its Route namespace, contains no date segments, and is independent of the content title or filename.
_Avoid_: Filename slug, generated slug

**Legacy alias**:
A previously published or deliberately supported noncanonical URL that redirects directly and permanently to its Canonical URL. It is crawlable but excluded from internal links, canonical metadata, and the sitemap.
_Avoid_: Duplicate route, old canonical

**Route namespace**:
The public path family that owns a Canonical slug. Posts and projects are separate namespaces, so the same slug may identify one item in each.
_Avoid_: Content type path, slug group

**Missing route**:
A URL that is neither a Canonical URL nor a Legacy alias and therefore returns a genuine HTTP 404 response with `noindex, follow` crawler protection. The styled error page, with its fixed title and no canonical or social metadata, is rendered into the static response when the site is built, and like every page it ships no framework script.
_Avoid_: Fallback route, SPA fallback

**Published resume**:
A configured resume document exposed only at the stable Canonical URL `/resume.pdf` or `/resume.md`. The owner writes the Markdown, which is the one authoritative source; the PDF is the Resume sheet drawn from it. Both may change without changing their public identities; source filenames and old versions are not published. The PDF is indexable and listed in the sitemap, while the raw Markdown form remains public but `noindex`.
_Avoid_: Resume asset, versioned resume

**Resume sheet**:
The Published resume's PDF, drawn from its Markdown by `scripts/render-resume.ts` in the site's face, light palette and margin layout, and committed. Section names, employers, roles and dates sit in the margin column; everything read sits in the text column beside it. The parchment Ground is painted in a layer that shows on screen and is left off when printed. `contracts/resume.contract.ts` states every decided value, and a check fails when the committed sheet was not drawn from the current Markdown, contract and palette.
_Avoid_: Resume template, generated resume

**Indexable resource**:
A production Canonical URL intentionally eligible for search results and listed in the sitemap: the 22 canonical HTML routes and `/resume.pdf`. Preview URLs, Legacy aliases, drafts, errors, and `/resume.md` are not Indexable resources.
_Avoid_: Public route, crawlable URL

**Social card**:
The 1200×630 PNG one canonical HTML route offers Open Graph and Twitter, drawn when the site is built, in the site's own Palette and face, from that page's own title. It is the page's opening block rather than a picture of the page: the origin hanging in the margin, the title crossing the frame as the one large line, and whatever the page's margin says about itself — a post's date, the word a project is one of — at the foot. It carries no description, because every platform that shows a card prints one beside it. PNG is chosen for compatibility rather than for bytes: a preview a crawler cannot read renders as nothing at all, which is worse for the page than a large one that renders. It is drawn in the light Colour mode, since one fixed image cannot follow the reader's. Every canonical route has one of its own, so nothing falls back and no document's frontmatter image is a preview any more; the repository-owned image that once stood in for the whole site was retired rather than redrawn. Cards are a Generated path family and are never Indexable resources.
_Avoid_: Social preview fallback, default thumbnail, OG image

**Site mark**:
The site's initial set in its own face on its own Ground, which is the whole of its identity as a picture: the design system has no logo, and says the name set in type is the mark. It is the one image this repository owns, drawn once by a committed script rather than by a build, because unlike a Social card it does not change when the content does. It is published as the favicon at the sizes browser chrome asks for, and it is the one place the Accent is spent on something that is not a link — a rule about Ink on a page, which a mark in browser chrome is not. It is not a Legacy deployment asset any more, so the Migration manifest records it as drawn here and names the migrated file it replaced.
_Avoid_: Logo, brand mark, icon (the published files are favicons; the mark they carry is not)

**Portfolio shell**:
The reusable Module that consumes typed site, navigation, Published resume, and social configuration and owns the responsive header, footer, active navigation, and main-content landmark for every public HTML route.
_Avoid_: App wrapper, global layout component

**Collection index**:
The shared Projects or Posts listing surface. Its Interface accepts a collection kind and validated summaries; its implementation owns the page introduction, the count beside it, the deterministic order, the links, and the empty behavior. It sections the collection by calendar year, newest year first, naming each year in the margin beside its rows, so a row's own date says only what its year does not. A summary carries no picture, so a document's frontmatter image never reaches this surface and no Responsive image variant is generated for it.
_Avoid_: Archive page, listing component

**Published detail**:
The shared reading frame for one validated post or project document. It owns the way back to its Collection index, the title, the dates and tags in the margin — and, for a project, links to where its source and any live site are — the description as a lede, the rendered Markdown body, and the pager to the neighbouring documents in its Route namespace, while the route adapter owns lookup by Canonical URL. A document's frontmatter image is never rendered in the frame, and since every route gained a Social card of its own it is no longer its preview either: it reaches the document's structured data and nothing else.
_Avoid_: Content page, detail component

**Keyboard page**:
One keyboard the Uses page lists, at `/uses/<name>`: what it is made of, its keymap drawn as keycaps by chavi-viz, and the owner's notes on it. The keymap is read from the board itself and committed as chavi-viz's two documents beside the page's Markdown. Two keycaps switch its Layers in CSS alone, so the page needs nothing from the Page script. Its keycaps are painted outside the Palette, as the Stock code theme is, in colours of their own that are all Warm. Layer, Label and Role are chavi-viz's terms and mean here what they mean there.
_Avoid_: Keyboard detail, keymap page

**Figure**:
How every image in a Published detail's body is presented: the whole picture at the reading column's width, outlined by the rule hairline, with the author's own words beneath it. It is the presentation rather than the picture, so an image the author gave no words is a Figure too — one without a caption line, and without a number, because the numbering counts what a reader could name. The words are not authored as a caption: today's projects name a screenshot in a one-item list before it, and pairing the two is a rendering rule over the parsed body, which is why the Markdown never changed. A Figure offers its Responsive image variants over the committed file rather than replacing it, so what a visitor downloads follows the width they are reading at while the picture itself never depends on the delivery having worked. A picture committed with a dark counterpart beside it, the same name ending in `-dark`, shows that one in dark mode; every other picture keeps its own colours in both Colour modes.
_Avoid_: Screenshot, illustration, captioned image

**Contents rail**:
The index of its own sections that a Published detail offers beside the reading column, listing every body heading and marking the one being read. It is the document's navigation rather than the site's, so it belongs to the Published detail and a document with fewer than two headings has none. Where the frame folds its margin away it folds with it, into a disclosure under the metadata whose entries are rendered but hidden until a reader opens it — so the opened rail is a Rendered surface no URL reaches.
_Avoid_: Table of contents, contents list, contents block, sidebar, TOC

**Page architecture**:
A distinct composition of shell and body Modules, identified by which Modules build the document rather than by which content it carries. Two Canonical URLs built the same way share one architecture, so usability verification asks its questions once per architecture and keeps both presentations of an architecture that ships two. The corpus has six: the landing page, the editorial page, the Keyboard page, the Collection index, the Published detail, and the self-contained Missing route.
_Avoid_: Page type, template, layout variant

**Rendered surface**:
One instance of a Page architecture as a browser actually presents it, which is what usability verification opens, measures, and photographs. Usually a representative Canonical URL, but not always: three surfaces are reached by a press rather than an address — the collapsed navigation menu, the Contents rail a reader opens where the margin has folded, and the Layer a Keyboard page does not open with — and one architecture contributes two where it ships two materially different presentations.
_Avoid_: Test page, sample route, screen

**Page script**:
The one script a production page runs: everything a page does when pressed — the Colour mode button, Escape on the collapsed menu, copying a code block, and the Contents rail's disclosure and marking — bundled when the site is built and written inline into every page. Pages ship none of the framework's scripts, so components render markup and the Page script binds to it; nothing hydrates, every link is a full page load, and a page is complete before the script runs.
_Avoid_: Client bundle, hydration, enhancement script

**Palette**:
The twelve colours the design system names, stated outright for each Colour mode: four Grounds (the page, the raised fill, the Code ground, inline code), four Inks, the rule hairline, and the Accent with its two companions, the link underline and the selection fill. Every framework Theme token is stated as a reference to one of them, so a framework component and a page built from the design system paint from the same colours. Eleven of the twelve are the site's own choices; the Code ground's light value is not, which is why it is named rather than left a literal in the mapping.
_Avoid_: Colour scheme, colour set, swatches

**Neutral ramp**:
The eleven-step warm scale the framework's numbered steps resolve through, each Rung taken from a neutral the Palette already states in one mode or the other. No Theme token resolves through it; it answers only a component that asks for a numbered step rather than a role, and exists so that answer is a colour the site already uses rather than the framework's fallback. The stylesheet that defines it and the config that selects it resolve it through one shared name, because a build where the two disagree renders colours nobody chose rather than failing.
_Avoid_: Colour scale, greyscale, shade set

**Rung**:
One entry of the Neutral ramp, identified by the step number in its name rather than by the colour it holds. Every rung is Warm, and the ramp darkens monotonically from its lightest rung to its darkest.
_Avoid_: Shade, tint, swatch

**Warm**:
A property of one colour, measured rather than judged: its blue channel trails its red, and its green sits between them. A grey has all three channels equal and a cool grey reverses them, so both fail the same check. Red may tie green, because the Palette's darkest neutrals carry their warmth as a step of blue withheld. Every colour in the Palette but the Accent and its companions is Warm.
_Avoid_: Warm-toned, beige, sepia

**Colour mode**:
Light or dark, the two complete palettes a visitor can arrive in. Each mode states every Theme token outright rather than departing from the other, so neither can inherit the other's values, and a contrast result measured in one says nothing about the other.
_Avoid_: Theme, scheme, dark mode toggle

**Theme token**:
A named role — an Ink, a Ground, a border, or the Accent — that a component references instead of naming a colour. The site's own set is the Palette; the framework's set (`text-muted`, `bg-elevated`, `primary` and the rest) is resolved through it, so a token is a role in either set and the Palette is what it paints in a given Colour mode, not what it is.
_Avoid_: CSS variable, design token, colour variable

**Ink**:
The colour text itself is drawn in, as against the Ground behind it. The Palette has four, strongest first: `ink` for headings and reading text, then secondary, muted and subtle, the last for metadata only. A Colour mode's strongest Ink is the one furthest from its page Ground. The Accent is drawn as an Ink too, but only on link text.
_Avoid_: Foreground, text colour, type colour

**Ground**:
The plane text is set on: the page itself, a muted, elevated, or accented panel within it, or the reversed plane an Inversion sets text on. It is a Theme token rather than a region of a document, so it is not a Rendered surface — one Rendered surface sets text on several Grounds, and both Colour modes choose their page Ground rather than inheriting the framework's.
_Avoid_: Surface, background, backdrop, canvas

**Text ladder**:
The framework's five ordered text tiers — dimmed, muted, toned, default, and highlighted — read as increasing separation from the Ground, and laid over the Palette's four Inks. Default and highlighted are both the strongest Ink, because the design separates headings from reading text by size and weight rather than by a fifth grey; every other pair of tiers must stay both legible and separable, so collapsing any other two is a failure even when every tier clears the Body-text floor.
_Avoid_: Type scale, text hierarchy, emphasis levels

**Pairing**:
One Ink — or one tier of a Text ladder, which is an Ink under the framework's name — read against one Ground in one Colour mode, which is the unit every contrast measurement takes. The palette is held to every Pairing it can produce, not only the ones some page happens to render today.
_Avoid_: Colour combination, contrast pair, cell

**Body-text floor**:
The WCAG 2.1 AA contrast level for body text, which the migration acceptance contract is written against and which every Pairing the corpus renders must clear. It is a text criterion only, so non-text contrast is not measured against it; the two non-text marks a reader relies on, the link underline and the focus ring, are held to 3:1 against the page instead.
_Avoid_: Contrast threshold, AA minimum, accessibility floor

**Inversion**:
A Pairing that flips the page: the page Ground drawn as an Ink on the strongest Ink as a Ground, so an element reads as a reversal of the page rather than a tint of it. Both its Ink and its Ground move, and it is held to the Body-text floor like any other Pairing.
_Avoid_: Reverse video, negative, contrast mode

**Accent**:
The one hue the Palette contains: ink blue, lightened in dark mode from the same hue, with a quieter underline colour and a pale selection fill derived from it. It is spent on link text, list markers, the current contents entry and the focus ring — about 5% of a page at most — and never on text that is not a link. It sits about 1.5:1 from the strongest Ink, too close to tell a link from its sentence by colour alone, so a prose link always keeps its underline. It is a starting value; changing it means re-deriving both companions from the new hue and re-measuring them.
_Avoid_: Brand colour, highlight colour, primary colour, link colour

**Emphasis**:
What marks an element as carrying more weight than the text around it — an inline link, a solid action, a status, or a word an author stressed. A link is marked by the Accent together with a persistent underline, and the underline is the part that satisfies a check that a link is distinguishable, because the Accent's separation from body ink does not. A solid action is marked by an Inversion and a status by an accented Ground, never by the Accent, which is kept for links. The corpus currently carries neither: the redesign left the Missing route stating its code as a line of type in the margin, which was the one status the site showed. A stressed word is marked by the heavier of the two weights, whichever of the two marks the author wrote, because the design has no third weight and spends its one italic on a Figure's caption — so the distinction the markup draws between stress and strong importance is one the page does not draw, which is the design separating by weight and size rather than adding a treatment.
_Avoid_: Highlighting, stress, prominence

**Stock code theme**:
An unmodified published VS Code theme — Light+ in light, Dark+ in dark — that colours every fenced code block. It is the one place the site paints in hues other than the Accent, and no token colour in it is ever substituted: what is tuned to clear the Body-text floor is the Code ground beneath it, because a theme with one colour edited is a bespoke theme wearing a familiar name.
_Avoid_: Syntax theme, highlighter, code palette

**Code ground**:
The Ground a code block sets its Stock code theme's Inks on, chosen per Colour mode so that every Ink the corpus produces clears the Body-text floor without the theme being touched. It is a Palette colour of its own, `surface-code`. The design puts it on the raised Ground, and it moves from there only where a theme's Ink misses: in dark it holds that Ground's value; in light it is Light+'s own pure white, because Light+'s green misses on the raised parchment. It is the one colour in the Palette that is not Warm, and holding it as its own colour is what keeps that exception to the code block. Either way it sits above the page, and its fill is the whole of what marks the block off: the block carries no border.
_Avoid_: Code background, pre surface, block fill

**Marked line**:
One line of a fenced code block the author singles out, marked by a rule down its left edge rather than by a change of Ground. The Ground beneath it stays the Code ground, which is what keeps a Stock code theme's measurements standing for it; the rule is non-text contrast, so the Body-text floor does not reach it, and it is drawn in the strongest Ink so it reads by distance rather than by a hue: it marks a line for attention, not a link, so it is not spent from the Accent. It is deliberately not called highlighted, because a Text ladder spends that word on its top text tier, whatever the framework's fence syntax and emitted class call it.
_Avoid_: Highlighted line, tinted line, emphasized line

**Public delivery contract**:
The repository-owned, build-time description of how the generated site must be served: every Legacy alias and its status, the Published resume documents and their public identities, and the response headers each resource carries. It is rendered into the static host's redirect and header files, so it never becomes runtime code.
_Avoid_: Routing config, redirect map

**Discovery contract**:
The repository-owned, build-time description of what the deployment tells crawlers: the sitemap of Indexable resources, the robots policy, and the global crawler directive every generated route carries. It builds on the Public delivery contract and, like it, is rendered into generated output rather than resolved at request time.
_Avoid_: SEO config, robots setup

**Discovery mode**:
Which of the two discovery policies a build produces. A `production` build permits crawling and advertises the sitemap; every other build is a `preview` that blocks crawlers and advertises nothing. One build resolves one mode, declared by `PORTFOLIO_DISCOVERY` and inferred from nothing; a build that declares nothing produces a preview.
_Avoid_: Environment, stage

**Declared-missing route**:
A representative URL the contract deliberately keeps as a Missing route — a speculative resume filename, a casing variant, an added document slash, or an undated mixed-case post spelling. Declaring one turns an absence into a verified guarantee.
_Avoid_: Negative test path, blocked URL

**Deindexed artifact**:
A generated framework document that the static host also leaves addressable with a successful status, such as the not-found shell and the SPA fallback. It is not an Indexable resource and carries `X-Robots-Tag: noindex, follow`, because its status cannot be corrected without runtime Worker logic.
_Avoid_: Error page route, fallback shell

**Generated path family**:
A set of files a build writes that share one cache policy, because they share the one fact that decides it: whether a file's URL changes when its bytes change. Every family is named in the Public delivery contract with its policy and the reason for it — including the families whose deliberate answer is revalidation, which produce no rule at all, because an absence that was decided fails visibly when it changes and an absence nobody looked at does not.
_Avoid_: Asset type, output directory, path prefix

**Fingerprinted asset**:
A generated JavaScript, CSS, WebAssembly, or font payload whose filename carries a hash of its own bytes, so the URL identifies the content rather than a role. Its bytes cannot change without its URL changing, which is what makes a year-long immutable cache safe rather than merely fast: a rebuilt payload arrives at a new URL, so nothing a visitor already holds ever needs to expire.
_Avoid_: Hashed asset, versioned asset, bundle

**Deployment pointer**:
The one generated file a client re-fetches to notice that a deployment happened, republished at the same URL by every build so that its contents rather than its address carry the news. It ships in the same tree as the Fingerprinted assets but is emphatically not one of them: a visitor holding a frozen copy is never told a newer build exists, so it alone must keep revalidating. A sibling record addressed by build id is not a pointer at all, since only the build already running it ever asks for it.
_Avoid_: Build manifest, latest.json, version file

**Responsive image variant**:
One re-encoding of a committed image, in the one modern format the site delivers and at one of the widths the reading column actually uses — the column's own width, and twice it for a retina display, neither ever wider than the source. A variant exists only where it is smaller than the committed file it stands in front of, and only while every narrower variant is too, so the picture is offered rather than substituted: the committed file stays published as the fallback and is what every variant is measured against. It is named after a digest of its own encoded bytes, which is what a replaced photograph changes, so a variant is a Fingerprinted asset in everything but the directory it sits in and is the one family of images that can be frozen. The transform-addressed derivative that preceded it could not be, which is why it and the image pipeline that produced it were retired rather than configured.
_Avoid_: Optimized image derivative, resized image, thumbnail, IPX asset

**Legacy deployment**:
The existing Cloudflare-hosted portfolio that exclusively serves `amorpheuz.dev` until Production cutover and remains intact for the rollback window afterward.
_Avoid_: Old site, current production

**Cutover candidate**:
A generated release of the migrated portfolio that has passed the migration acceptance contract, is reviewable on a noncanonical Cloudflare preview URL, and has received explicit owner approval to take the production hostname.
_Avoid_: Staging site, release build

**Production cutover**:
The deliberate transfer of `amorpheuz.dev` from the Legacy deployment to an approved Cutover candidate, followed immediately by production verification. It is distinct from routine post-cutover releases.
_Avoid_: Deploy, launch push

**External destination**:
An off-site address the authored corpus links to, recorded in the Migration manifest exactly as it was published — scheme, casing, and trailing slash included — together with the authored files that carry it. Its availability is audited and reported, never gated, because a historical service retiring is not a regression in this repository.
_Avoid_: Outbound link, third-party URL

**Migration manifest**:
The repository-owned, exact inventory of source documents, Canonical URLs, Legacy aliases, Published resume files, local assets, the Site mark, localized remote media, generated public assets, External destinations, provenance, and checksums that automated migration verification treats as the completeness boundary. A local asset is recorded as byte-identical to the file it came from, so a committed file this repository has since drawn for itself is recorded separately and names the one it replaced: the inventory's job is to say where every published byte came from, and a redrawn image whose checksum was simply updated would say it came from somewhere it did not. A document written in this repository after the migration is inside the boundary too, recorded with no source document, because it came from nowhere else; an image added with it names its origin instead.
_Avoid_: Content list, asset checklist

**Generated-output digest**:
The `sha256:` digest of one generated artifact, taken over every file under the generated public directory keyed by its path. It is the third thing that identifies a Cutover candidate, alongside its commit and its immutable preview URL, because a commit says what was built and a preview URL says where it was served — neither says which bytes came out. One command produces it, so two people describing one candidate produce one string. It spans a whole artifact and is never written into a filename, so it is a different thing from the hash that makes a Fingerprinted asset.
_Avoid_: Build hash, checksum, build fingerprint

**Acceptance report**:
The auditable record for one Cutover candidate, tying its commit and immutable preview URL to automated results, completed manual checks, approved exceptions, and the owner's explicit launch decision.
_Avoid_: QA notes, launch checklist

**Acceptance exception**:
An owner-approved, documented deviation for an external historical dependency or irretrievable remote asset, including its impact and follow-up. It cannot waive completeness, canonical behavior, internal correctness, required metadata, sitemap inventory, Published resume behavior, genuine 404 status, or serious accessibility failures.
_Avoid_: Known issue, accepted failure
