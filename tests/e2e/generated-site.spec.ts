import { expect, test } from '../support/rendered-page'
import type { Locator, Page } from '@playwright/test'
import { canonicalOrigin, canonicalRoutes, publishedResumeDocuments } from '../../contracts/routes.contract'
import { socialCardDirectory } from '../../contracts/social-card.contract'
import { keymapOf, openFnLayer } from '../support/keyboard-layers'
import { box, readingColumnOffset, subpixelTolerance, tokenColor } from '../support/layout'
import { missingRouteSurface, newTabNotice, primaryNavigationLabels } from '../support/page-architectures'
import { expectedTitleOf } from '../support/page-metadata'

// The site name is the way Home, so Home marks no navigation item as current.

/**
 * Where the page comes to rest, once whatever the last press started has finished.
 *
 * A press does not move the page in the frame it lands in: measured on this site, the
 * hash it sets arrives up to 90ms after the click returns, and the scroll another frame
 * or two after that. So for about a tenth of a second the page sits exactly where it
 * was, and rest cannot mean two readings a tenth of a second apart agreeing — that is a
 * page that has not started, read as one that has finished.
 *
 * The browser's own `scrollend` cannot stand in for it either, because Playwright
 * scrolls a control into view before pressing it: the first end-of-scroll announced
 * after a press is that one, at the position the press has not moved yet.
 *
 * Rest is therefore five readings 150ms apart agreeing — three quarters of a second,
 * about eight times the delay the press was measured to take. A jump that never happens
 * still comes to rest, at the position the page never left, which is the answer its
 * caller is asking about; a page still travelling after ten seconds has not come to
 * rest at all, and says so rather than handing back a position mid-flight for a caller
 * to assert about.
 */
async function restingScrollTop(page: Page): Promise<number> {
  return await page.evaluate(async () => {
    const readingsAtRest = 5
    const betweenReadings = 150
    const giveUpAfter = 10_000
    const positions: number[] = []

    while (positions.length < readingsAtRest || new Set(positions.slice(-readingsAtRest)).size > 1) {
      if (positions.length * betweenReadings > giveUpAfter) {
        throw new Error(`the page was still moving after ${giveUpAfter}ms: ${positions.slice(-readingsAtRest).join(', ')}`)
      }

      await new Promise(resolve => setTimeout(resolve, betweenReadings))
      positions.push(Math.round(window.scrollY))
    }

    return positions.at(-1)!
  })
}

// A heading is found by its accessible name, and Home's names the link to Harness by its
// label, notice and all.
const routes = [
  { path: '/', heading: `I’m Yash Dave, a senior software engineer at Harness${newTabNotice}.`, active: undefined },
  { path: '/about', heading: 'About me', active: 'About' },
  { path: '/uses', heading: 'Uses', active: 'Uses' },
  { path: '/uses/eave65', heading: 'Swagkeys Eave65 Plus', active: 'Uses' },
  { path: '/projects', heading: 'Projects', active: 'Projects' },
  { path: '/posts', heading: 'Posts', active: 'Posts' }
]

const projectRoutes = [
  { path: '/projects/chavi-viz', heading: 'chavi-viz', body: 'draws a keyboard on a web page', resource: ['Amorpheuz/chavi-viz', 'https://github.com/Amorpheuz/chavi-viz'] },
  { path: '/projects/cot', heading: 'cot', body: 'with no cloud service and no account', resource: ['cot-intelligence/cot', 'https://github.com/cot-intelligence/cot'] },
  { path: '/projects/pin', heading: 'pin', body: 'resolves a version to the hash behind it', resource: ['pin.actsense.dev', 'https://pin.actsense.dev/'] },
  { path: '/projects/furmiliar', heading: 'Furmiliar', body: 'Fur~miliar is a Vue.js app', resource: ['Amorpheuz/fur-miliar', 'https://github.com/Amorpheuz/fur-miliar'] },
  { path: '/projects/commiticons', heading: 'Commiticons', body: 'Why should users have all the fun?', resource: ['.github/workflows/commiticons.yml', 'https://github.com/Amorpheuz/Commiticons/blob/main/.github/workflows/commiticons.yml'] },
  { path: '/projects/onion-rooting', heading: 'The Onion Rooting', body: 'Vegetable prices have surged by 33% in 2019', resource: ['Mozfam-app', 'https://github.com/Amorpheuz/mozfam-app'] },
  { path: '/projects/gadget-cms', heading: 'GadgetCMS', body: 'Digital Asset Management System', resource: ['GadgetCMS', 'https://github.com/Amorpheuz/gadgetcms'] },
  { path: '/projects/admission-system', heading: 'University Admission System', body: 'TF Admission System', resource: ['AdmissionSysMain', 'https://github.com/Amorpheuz/AdmissionSysMain'] },
  { path: '/projects/intelligent-donor', heading: 'The Intelligent Donor', body: 'People in need of blood', resource: ['BloodDonation', 'https://github.com/Amorpheuz/BloodDonation'] }
]
const postRoutes = [
  { path: '/posts/commiticons-identify-commits-with-avatars-via-actions', heading: 'Commiticons - Hashes are boring, Identify commits with Avatars via Actions', body: 'the birds are chirping outside your window', resource: ['actions/checkout', 'https://github.com/actions/checkout'] },
  { path: '/posts/wsl2-setup-dev-to-with-linux-but-on-windows', heading: 'WSL2 - Setup DEV.to with Linux but on Windows!', body: 'WSL was the first time where I was able to work with a Linux environment', resource: ['Rbenv', 'https://github.com/rbenv/rbenv'] },
  { path: '/posts/i-have-a-portfolio-now', heading: 'I have a Portfolio now', body: 'I am originally a front-end developer', resource: ['Blogging for Devs', 'https://bloggingfordevs.com/'] },
  { path: '/posts/dev-notes-hacktoberfest-week-2-3', heading: 'Dev Diary - Hacktoberfest 2019, Week 2 & 3 - Refactors and Bug Fixes!', body: 'During week 1, I had sent out my first PR', resource: ['Issue #3777', 'https://github.com/thepracticaldev/dev.to/issues/3777'] },
  { path: '/posts/adding-dev-badge-to-github-starter', heading: 'Adding the DEV badge to github.dev starter website', body: 'Getting my portfolio site has always been on the back of my mind', resource: ['github/personal-website', 'https://github.com/github/personal-website'] },
  { path: '/posts/dev-notes-hacktoberfest-week-1', heading: 'Dev Diary - Hacktoberfest 2019, Week 1 - Regex & Ruby', body: 'I would love to share my journey throughout Hacktoberfest', resource: ['PR', 'https://github.com/thepracticaldev/dev.to/pull/4155'] },
  { path: '/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest', heading: 'Setting up Dev.to on Manjaro Linux for Hacktoberfest', body: 'The guide is no longer up to date', resource: ['Installation guide', 'https://manjaro.org/support/userguide/'] }
]

for (const route of routes) {
  test(`generated route ${route.path} is a complete Portfolio shell`, async ({ page, request }) => {
    const response = await request.get(route.path)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/html')

    const browserWarnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        browserWarnings.push(message.text())
      }
    })

    await page.goto(route.path)

    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('contentinfo')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible()

    const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' })
    await expect(primaryNavigation.getByRole('link').allTextContents()).resolves.toEqual(primaryNavigationLabels)
    await expect(primaryNavigation.locator('[aria-current="page"]').allTextContents())
      .resolves.toEqual(route.active ? [route.active] : [])
    await expect(page.getByRole('banner').getByRole('link', { name: 'Yash Dave' })).toHaveAttribute('href', '/')
    expect(browserWarnings).toEqual([])
  })
}

/**
 * A document belongs to its collection's section, so the header marks that section
 * current on every post and project, not only on the index.
 */
for (const [path, section] of [['/posts/i-have-a-portfolio-now', 'Posts'], ['/projects/commiticons', 'Projects']]) {
  test(`the header marks ${section} current on ${path}`, async ({ page }) => {
    await page.goto(path!)

    const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' })
    await expect(primaryNavigation.locator('[aria-current="page"]').allTextContents()).resolves.toEqual([section])
  })
}

/**
 * The Published resume is a global action rather than a section: it ends the header
 * navigation, opens the PDF in a tab of its own, and is never the current page.
 */
test('the header ends its navigation with the Published resume', async ({ page }) => {
  await page.goto('/about')

  const resume = page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link').last()
  await expect(resume).toHaveText('Resume')
  await expect(resume).toHaveAccessibleName(`Resume${newTabNotice}`)
  await expect(resume).toHaveAttribute('href', '/resume.pdf')
  await expect(resume).not.toHaveAttribute('aria-current', /.*/)
})

/*
 * The design renders no portrait — no picture at all on About, and none anywhere else
 * the shell carries. The photograph itself is still a committed public resource served
 * at the path the owner chose, so this asserts that the page stopped asking for it
 * rather than that the file went.
 */
test('About renders no portrait, though the photograph is still served', async ({ page, request }) => {
  await page.goto('/about')

  await expect(page.getByRole('img')).toHaveCount(0)

  const photograph = await request.get('/images/yash_512.jpg')
  expect(photograph.status()).toBe(200)
})

// One employer is one row however many roles were held there, so a promotion reads as a
// step inside a job rather than as a second job.
test('About names each employer once, with the roles held there in order', async ({ page }) => {
  await page.goto('/about')

  const employers = page.getByRole('region', { name: 'Experience' }).getByRole('listitem')
  await expect(employers).toHaveCount(5)
  await expect(employers.allInnerTexts()).resolves.toEqual([
    expect.stringMatching(/^Harness\s+Senior Software Engineer\s+Sep 2026 - Present$/),
    expect.stringMatching(/^DeepSource \(YC W20, acquired by Harness\)\s+Software\sEngineer, then Senior\sSoftware\sEngineer\s+Aug 2021 - Aug 2026$/),
    expect.stringMatching(/^Bitpod\s+Trainee Engineer\s+Nov 2020 - Jun 2021$/),
    expect.stringMatching(/^Gateway NINtec Pvt\. Ltd\.\s+Software Intern\s+Jan 2019 - May 2019$/),
    expect.stringMatching(/^Potent Embedded Systems\s+Software Intern\s+May 2018 - Jun 2018$/)
  ])
})

/**
 * About opens as Home does: its title across the frame, then the biography in the
 * reading column with "Biography" in the margin beside the lede. The name is set as the
 * sections' names are but is text rather than a heading, since it names the paragraphs
 * rather than opening a section. The title stands off the biography by the design
 * system's `space-40` on the full frame; folded, by `space-32`, with the name 8px above
 * the lede, as on Home.
 */
function aboutIntroduction(page: Page) {
  const introduction = page.getByRole('region', { name: 'Introduction' })
  return {
    introduction,
    title: introduction.getByRole('heading', { level: 1 }),
    name: introduction.getByText('Biography', { exact: true }),
    lede: introduction.locator('p').first()
  }
}

test('About names its biography in the margin beside the lede at 1280px, as text rather than a heading', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/about')

  const { introduction, title, name, lede } = aboutIntroduction(page)
  await expect(introduction.getByRole('heading')).toHaveCount(1)
  await expect(title).toHaveText('About me')
  await expect(introduction).toHaveText(/^About me\s*Biography\s*Hi, I’m Yash Dave/)
  await expect(lede).toHaveText(/^Hi, I’m Yash Dave/)

  const frame = await box(page.locator('main#main-content'))
  const titleBox = await box(title)
  const nameBox = await box(name)
  const ledeBox = await box(lede)

  expect(titleBox.width, 'the title crosses the frame').toBeCloseTo(frame.width, 0)
  expect(nameBox.x, 'the name hangs in the margin').toBeCloseTo(frame.x, 0)
  expect(ledeBox.x, 'the lede reads in the reading column').toBeCloseTo(frame.x + readingColumnOffset, 0)
  expect(nameBox.y, 'the name sits on the lede\'s first line').toBeLessThan(ledeBox.y + nameBox.height)
  expect(nameBox.y + nameBox.height).toBeGreaterThan(ledeBox.y)
  expect(ledeBox.y - (titleBox.y + titleBox.height), 'space-40 from the title to the lede').toBeCloseTo(40, 0)

  // Set exactly as the sections' names are, down to the colour.
  const sectionName = page.getByRole('heading', { level: 2, name: 'Technologies' })
  for (const property of ['font-size', 'font-weight', 'line-height', 'color']) {
    await expect(name).toHaveCSS(property, await sectionName.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property))
  }
})

for (const width of [768, 390]) {
  test(`About folds the biography's name above the lede at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/about')

    const { introduction, title, name, lede } = aboutIntroduction(page)
    await expect(introduction.getByRole('heading')).toHaveCount(1)

    const frame = await box(page.locator('main#main-content'))
    const titleBox = await box(title)
    const nameBox = await box(name)
    const ledeBox = await box(lede)

    expect(nameBox.x).toBeCloseTo(frame.x, 0)
    expect(ledeBox.x).toBeCloseTo(frame.x, 0)
    expect(ledeBox.y, 'the name sits above the lede').toBeGreaterThanOrEqual(nameBox.y + nameBox.height - subpixelTolerance)
    expect(ledeBox.y - (nameBox.y + nameBox.height), 'the name sits just above the lede').toBeCloseTo(8, 0)
    expect(nameBox.y - (titleBox.y + titleBox.height), 'space-32 from the title to the name').toBeCloseTo(32, 0)
  })
}

/**
 * Uses opens as About does: its title across the frame, then the introduction in the
 * reading column with "Setup" in the margin beside it. The name is set as the sections'
 * names are but is text rather than a heading, since it names the introduction rather
 * than opening a section. The title stands off the introduction by the design system's
 * `space-40` on the full frame; folded, by `space-32`, with the name 8px above the
 * introduction, as on About and Home.
 */
function usesIntroduction(page: Page) {
  const introduction = page.getByRole('region', { name: 'Introduction' })
  return {
    introduction,
    title: introduction.getByRole('heading', { level: 1 }),
    name: introduction.getByText('Setup', { exact: true }),
    copy: introduction.locator('p').first()
  }
}

test('Uses names its introduction in the margin at 1280px, as text rather than a heading', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/uses')

  const { introduction, title, name, copy } = usesIntroduction(page)
  await expect(introduction.getByRole('heading')).toHaveCount(1)
  await expect(title).toHaveText('Uses')
  await expect(introduction).toHaveText(/^Uses\s*Setup\s*This page lists everything I use/)
  await expect(copy).toContainText('in my day-to-day life as a developer')
  await expect(copy).toContainText('My personal machine runs Windows, with all my development in WSL, and my work machine is a Mac.')

  const frame = await box(page.locator('main#main-content'))
  const titleBox = await box(title)
  const nameBox = await box(name)
  const copyBox = await box(copy)

  expect(titleBox.width, 'the title crosses the frame').toBeCloseTo(frame.width, 0)
  expect(nameBox.x, 'the name hangs in the margin').toBeCloseTo(frame.x, 0)
  expect(copyBox.x, 'the introduction reads in the reading column').toBeCloseTo(frame.x + readingColumnOffset, 0)
  expect(nameBox.y, 'the name sits on the introduction\'s first line').toBeLessThan(copyBox.y + nameBox.height)
  expect(nameBox.y + nameBox.height).toBeGreaterThan(copyBox.y)
  expect(copyBox.y - (titleBox.y + titleBox.height), 'space-40 from the title to the introduction').toBeCloseTo(40, 0)

  // Set exactly as the sections' names are, down to the colour.
  const sectionName = page.getByRole('heading', { level: 2, name: 'Editor', exact: true })
  for (const property of ['font-size', 'font-weight', 'line-height', 'color']) {
    await expect(name).toHaveCSS(property, await sectionName.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property))
  }
})

for (const width of [768, 390]) {
  test(`Uses folds its introduction's name above the introduction at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/uses')

    const { introduction, title, name, copy } = usesIntroduction(page)
    await expect(introduction.getByRole('heading')).toHaveCount(1)

    const frame = await box(page.locator('main#main-content'))
    const titleBox = await box(title)
    const nameBox = await box(name)
    const copyBox = await box(copy)

    expect(nameBox.x).toBeCloseTo(frame.x, 0)
    expect(copyBox.x).toBeCloseTo(frame.x, 0)
    expect(copyBox.y, 'the name sits above the introduction').toBeGreaterThanOrEqual(nameBox.y + nameBox.height - subpixelTolerance)
    expect(copyBox.y - (nameBox.y + nameBox.height), 'the name sits just above the introduction').toBeCloseTo(8, 0)
    expect(nameBox.y - (titleBox.y + titleBox.height), 'space-32 from the title to the name').toBeCloseTo(32, 0)
  })
}

/**
 * The Collection indexes and the Missing route open alike: the title across the frame,
 * then the label in the margin beside the lede. The title stands off them by the design
 * system's `space-40` on the full frame, where the label hangs level with the lede;
 * folded, by `space-32` to the label, which is now a band above the lede.
 */
const openingPages = [
  { path: '/projects', label: /^\d+ projects?$/ },
  { path: '/posts', label: /^\d+ posts?$/ },
  { path: missingRouteSurface.route, label: /^Error 404$/, architecture: missingRouteSurface.architecture }
]

for (const { path, label, architecture } of openingPages) {
  test.describe(`${path} opening`, () => {
    // The Missing route answers a genuine 404, which the browser reports by contract.
    if (architecture) {
      test.use({ pageArchitecture: architecture })
    }

    for (const width of [1280, 768, 390]) {
      const folded = width < 920
      test(`${path} stands its title off the page by ${folded ? 'space-32' : 'space-40'} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(path)

        const main = page.locator('main#main-content')
        const titleBox = await box(main.getByRole('heading', { level: 1 }))
        const labelBox = await box(main.getByText(label))
        const ledeBox = await box(main.locator('.page-opening-lede'))
        const titleBottom = titleBox.y + titleBox.height

        if (folded) {
          expect(labelBox.y - titleBottom, 'space-32 from the title to the label').toBeCloseTo(32, 0)
        } else {
          expect(ledeBox.y - titleBottom, 'space-40 from the title to the lede').toBeCloseTo(40, 0)
        }
      })
    }
  })
}

/**
 * A Published detail's title stands off what follows it as every other page's does:
 * `space-40` to the lede on the full frame, where the metadata hangs in the margin;
 * folded, `space-32` to the metadata, which is now a band under the title.
 */
for (const path of ['/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest', '/projects/gadget-cms']) {
  for (const width of [1280, 768, 390]) {
    const folded = width < 920
    test(`${path} stands its title off the document by ${folded ? 'space-32' : 'space-40'} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)

      const article = page.locator('main#main-content article')
      const titleBox = await box(article.getByRole('heading', { level: 1 }))
      const titleBottom = titleBox.y + titleBox.height

      if (folded) {
        const dateBox = await box(article.locator('.published-metadata-date'))
        expect(dateBox.y - titleBottom, 'space-32 from the title to the metadata').toBeCloseTo(32, 0)
      } else {
        const ledeBox = await box(article.locator('.published-lede'))
        expect(ledeBox.y - titleBottom, 'space-40 from the title to the lede').toBeCloseTo(40, 0)
      }
    })
  }
}

/**
 * Every page starts the same distance below the header at a given width: the design
 * system's `space-96` on the full frame, `space-48` once the margin folds, and
 * `space-40` on a phone. A Published detail opens with its way back rather than with
 * its title, and starts there all the same.
 */
const pageTops = [[1280, 96], [768, 48], [390, 40]] as const
const detailPaths = ['/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest', '/projects/gadget-cms']

for (const path of ['/', '/projects', '/posts', '/about', '/uses', ...detailPaths]) {
  for (const [width, gap] of pageTops) {
    test(`${path} starts space-${gap} below the header at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)

      const headerBox = await box(page.getByRole('banner'))
      const firstBox = await box(page.locator('main#main-content > * > :first-child').first())
      expect(firstBox.y - (headerBox.y + headerBox.height), `space-${gap} from the header to the page`).toBeCloseTo(gap, 0)
    })
  }
}

/** A Published detail's pager stands `space-48` under the document at every width. */
for (const path of detailPaths) {
  for (const width of [1280, 768, 390]) {
    test(`${path} stands its pager space-48 under the document at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)

      const main = page.locator('main#main-content')
      const articleBox = await box(main.locator('article'))
      const pagerBox = await box(main.getByRole('navigation', { name: /^More (posts|projects)$/ }))
      expect(pagerBox.y - (articleBox.y + articleBox.height), 'space-48 from the document to the pager').toBeCloseTo(48, 0)
    })
  }
}

/**
 * The vertical distance between each paragraph and the next one in `selector`, in page
 * order. Adjacent sibling paragraphs only, so what is measured is one paragraph to the
 * next rather than a paragraph to a heading or a list.
 */
async function paragraphGaps(page: Page, selector: string): Promise<number[]> {
  return await page.locator(selector).evaluate(container =>
    [...container.querySelectorAll(':scope > p + p')].map((paragraph) => {
      const previous = paragraph.previousElementSibling!.getBoundingClientRect()
      return paragraph.getBoundingClientRect().top - previous.bottom
    }))
}

/**
 * Paragraphs stand the design system's `space-20` apart wherever they stack: a post's
 * or project's body, and About's biography, its lede included, at every width.
 */
const paragraphPages = [
  { path: '/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest', selector: '.published-prose' },
  { path: '/projects/gadget-cms', selector: '.published-prose' },
  { path: '/about', selector: '.about-biography-copy' }
]

for (const { path, selector } of paragraphPages) {
  for (const width of [1280, 768, 390]) {
    test(`${path} sets its paragraphs space-20 apart at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)

      const gaps = await paragraphGaps(page, selector)
      expect(gaps.length, 'the page stacks paragraphs to measure').toBeGreaterThan(0)
      for (const gap of gaps) {
        expect(gap, 'space-20 between paragraphs').toBeCloseTo(20, 0)
      }
    })
  }
}

/**
 * Every link on every page either stays in the tab it is in or opens a new one and says
 * so, and nothing a sighted reader sees tells the two apart.
 *
 * A link leaves in a new tab when it goes to another origin, or when it is the
 * Published resume, which the browser opens in its own viewer. That is decided here
 * from the address alone rather than by the rule the site applies, so a link the rule
 * missed fails rather than agreeing with itself. Addresses are read against the site's
 * own origin, not the preview's, so a page of the site written out in full stays a page
 * of the site.
 *
 * The notice is in the link's label, which begins with exactly the words on screen, so
 * a reader who calls a link by what they see still reaches it by voice (WCAG 2.5.3).
 * Nothing inside the link is hidden, since any element after its last letter would
 * nudge the words beside it. The hydrated page is read, so a label the prerendered
 * markup had and hydration lost would fail too. The collapsed Menu's links are in the
 * document at every width, so one width reads them all.
 */
const resumePdf = publishedResumeDocuments.find(document => document.mediaType === 'application/pdf')!.publicPath

interface PageLink {
  href: string
  target: string | null
  rel: string[]
  label: string | null
  /** The link's words as a reader sees them, white space collapsed. */
  text: string
  /** Descendants drawn without taking any room, which only a screen reader would read. */
  hiddenDescendants: number
}

async function pageLinks(page: Page): Promise<PageLink[]> {
  return await page.locator('a[href]').evaluateAll(links => links.map(link => ({
    href: link.getAttribute('href')!,
    target: link.getAttribute('target'),
    rel: (link.getAttribute('rel') ?? '').split(/\s+/).filter(Boolean),
    label: link.getAttribute('aria-label'),
    text: (link.textContent ?? '').replaceAll(/\s+/g, ' ').trim(),
    hiddenDescendants: [...link.querySelectorAll('*')].filter((element) => {
      const { width, height } = element.getBoundingClientRect()
      return getComputedStyle(element).position === 'absolute' && width <= 1 && height <= 1
    }).length
  })))
}

function leavesInNewTab(href: string): boolean {
  const destination = new URL(href, canonicalOrigin)

  if (destination.protocol !== 'https:' && destination.protocol !== 'http:') {
    return false
  }

  return destination.origin !== canonicalOrigin || destination.pathname === resumePdf
}

test.describe('links that leave the site', () => {
  for (const route of canonicalRoutes) {
    test(`${route} opens every external link and the resume in a new tab, and says so`, async ({ page }) => {
      await page.goto(route)

      const links = await pageLinks(page)
      const leaving = links.filter(link => leavesInNewTab(link.href))

      // Every shell page carries the resume and the owner's profiles at the least.
      expect(leaving.length).toBeGreaterThanOrEqual(5)

      for (const link of leaving) {
        expect(link.target, link.href).toBe('_blank')
        expect(link.rel, link.href).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
        expect(link.text, link.href).not.toBe('')
        expect(link.label, link.href).toBe(`${link.text}${newTabNotice}`)
        expect(link.hiddenDescendants, link.href).toBe(0)
      }

      for (const link of links.filter(link => !leavesInNewTab(link.href))) {
        expect(link.target, link.href).toBeNull()
        expect(link.label ?? '', link.href).not.toContain(newTabNotice.trim())
      }
    })
  }

  test.describe(() => {
    test.use({ pageArchitecture: missingRouteSurface.architecture })

    test('the Missing route has no link that leaves the site, and opens none in a new tab', async ({ page }) => {
      await page.goto(missingRouteSurface.route)

      for (const link of await pageLinks(page)) {
        expect(leavesInNewTab(link.href), link.href).toBe(false)
        expect(link.target, link.href).toBeNull()
      }
    })
  })

  // The notice is part of what the link is called, after its own words, and of nothing
  // the page shows.
  test('a new-tab link is named by its words and then the notice', async ({ page }) => {
    await page.goto('/')

    const harness = page.getByRole('link', { name: `Harness${newTabNotice}`, exact: true })
    await expect(harness).toHaveAttribute('href', 'https://www.harness.io/')
    await expect(harness).toHaveText('Harness')
    await expect(page.getByRole('link', { name: `resume (PDF)${newTabNotice}`, exact: true })).toHaveAttribute('href', resumePdf)
    await expect(page.getByRole('link', { name: 'connect@amorpheuz.dev', exact: true })).not.toHaveAttribute('target', /.*/)

    // A heading holding a new-tab link is named through the link's label.
    await page.goto('/projects/commiticons')
    await expect(page.getByRole('heading', {
      level: 2,
      name: `How does .github/workflows/commiticons.yml${newTabNotice} work?`,
      exact: true
    })).toHaveCount(1)
  })
})

test('missing routes return the generated 404 page', async ({ request }) => {
  const response = await request.get('/definitely-missing')

  expect(response.status()).toBe(404)
  expect(response.headers()['content-type']).toContain('text/html')
})

test('color mode control switches the framework palette', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const lightColors = await page.locator('body').evaluate((element) => {
    const style = getComputedStyle(element)
    return { background: style.backgroundColor, foreground: style.color }
  })

  const colorModeButton = page.getByRole('button', { name: 'Switch to dark mode' })
  await expect(colorModeButton).toBeVisible()
  await colorModeButton.click()
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()

  const darkColors = await page.locator('body').evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      foreground: style.color
    }
  })

  expect(darkColors.background).not.toBe(lightColors.background)
  expect(darkColors.foreground).not.toBe(lightColors.foreground)
})

/**
 * The system setting decides until the visitor presses the button; after that the
 * choice is theirs and survives the next page load. The label always names the action.
 */
test('color mode control follows the system until pressed, then remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)

  const toLight = page.getByRole('button', { name: 'Switch to light mode' })
  const box = (await toLight.boundingBox())!
  expect([box.width, box.height], 'a 44px target').toEqual([44, 44])

  await toLight.click()
  await expect(page.locator('html')).toHaveClass(/\blight\b/)

  await page.reload()
  await expect(page.locator('html')).toHaveClass(/\blight\b/)
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
})

test('general-page headings read as editorial labels rather than function calls', async ({ page }) => {
  for (const route of ['/', '/about', '/uses']) {
    await page.goto(route)
    const headings = (await page.getByRole('heading').allTextContents()).map(heading => heading.trim())

    expect(headings, route).not.toContainEqual(expect.stringMatching(/^(?:fetch|hello|about)[A-Z]\w+$/))
  }
})

test('footer omits the retired Terminal attribution', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('contentinfo')).not.toContainText('Based on Terminal by Paul Scanlon')
})

/**
 * The closing line of every page: the copyright, and the owner's profiles. Email lives
 * in the home introduction instead, so the two never repeat one another.
 */
test('footer carries the copyright and the profile links', async ({ page }) => {
  await page.goto('/uses')

  const footer = page.getByRole('contentinfo')
  await expect(footer.getByText(`© ${new Date().getFullYear()} Yash Dave`, { exact: true })).toBeVisible()

  const profiles = footer.getByRole('navigation', { name: 'Contact and social links' }).getByRole('link')
  await expect(profiles.allTextContents()).resolves.toEqual(['GitHub', 'LinkedIn', 'DEV', 'X'])
  await expect(profiles.evaluateAll(links => links.map(link => link.getAttribute('href')))).resolves.toEqual([
    'https://github.com/Amorpheuz/',
    'https://www.linkedin.com/in/Amorpheuz/',
    'https://dev.to/amorpheuz',
    'https://twitter.com/Amorpheuz/'
  ])
})

test('below 600px the footer sets its profile links above the copyright, as 44px targets', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/uses')

  const footer = page.getByRole('contentinfo')
  const profiles = footer.getByRole('navigation', { name: 'Contact and social links' })
  const copyright = footer.getByText(/^© \d{4} Yash Dave$/)

  const profilesBox = (await profiles.boundingBox())!
  expect(profilesBox.y + profilesBox.height).toBeLessThanOrEqual((await copyright.boundingBox())!.y)

  for (const link of await profiles.getByRole('link').all()) {
    expect((await link.boundingBox())!.height, await link.textContent() ?? '').toBeGreaterThanOrEqual(44)
  }
})

test('document reserves a stable scrollbar gutter', async ({ page }) => {
  await page.goto('/')

  const scrollbarGutter = await page.locator('html').evaluate(element => getComputedStyle(element).scrollbarGutter)
  expect(scrollbarGutter).toBe('stable')
})

test('Projects and Home expose the same deterministic published selection', async ({ page }) => {
  const expectedPaths = projectRoutes.map(project => project.path)

  await page.goto('/projects')
  const projectLinks = page.locator('main a[href^="/projects/"]')
  await expect(projectLinks).toHaveCount(9)
  await expect(projectLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))).resolves.toEqual(expectedPaths)

  // Home lists at most seven, so the two oldest of the nine are left to "All projects".
  await page.goto('/')
  const selectedProjectLinks = page.locator('main a[href^="/projects/"]')
  await expect(selectedProjectLinks).toHaveCount(7)
  await expect(selectedProjectLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))).resolves.toEqual(expectedPaths.slice(0, 7))
  await expect(page.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '/projects')
})

test('Posts and Home expose the same deterministic published selection', async ({ page }) => {
  const expectedPaths = postRoutes.map(post => post.path)

  await page.goto('/posts')
  const postLinks = page.locator('main a[href^="/posts/"]')
  await expect(postLinks).toHaveCount(7)
  await expect(postLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))).resolves.toEqual(expectedPaths)

  // Exactly seven are published, which is as many as Home lists, so none is left over.
  await page.goto('/')
  const recentPostLinks = page.locator('main a[href^="/posts/"]')
  await expect(recentPostLinks).toHaveCount(7)
  await expect(recentPostLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))).resolves.toEqual(expectedPaths)
  await expect(page.getByRole('link', { name: 'All posts' })).toHaveCount(0)
})

for (const project of projectRoutes) {
  test(`project detail ${project.path} publishes a complete document`, async ({ page, request }) => {
    const response = await request.get(project.path)
    expect(response.status()).toBe(200)

    const browserWarnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        browserWarnings.push(message.text())
      }
    })

    await page.goto(project.path)

    await expect(page.getByRole('heading', { level: 1, name: project.heading })).toBeVisible()
    await expect(page.getByRole('article')).toContainText(project.body)
    await expect(page.getByRole('article').getByRole('link', { name: `${project.resource[0]}${newTabNotice}`, exact: true }).first()).toHaveAttribute('href', project.resource[1])
    await expect(page.locator('.published-metadata time').first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Projects' })).toHaveAttribute('href', '/projects')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://amorpheuz.dev${project.path}`)
    expect(browserWarnings).toEqual([])
  })
}

for (const post of postRoutes) {
  test(`post detail ${post.path} publishes a complete document`, async ({ page, request }) => {
    const response = await request.get(post.path)
    expect(response.status()).toBe(200)

    const browserWarnings: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        browserWarnings.push(message.text())
      }
    })

    await page.goto(post.path)

    await expect(page).toHaveTitle(expectedTitleOf(post.path))
    await expect(page.getByRole('heading', { level: 1, name: post.heading })).toBeVisible()
    await expect(page.getByRole('article')).toContainText(post.body)
    await expect(page.getByRole('article').getByRole('link', { name: `${post.resource[0]}${newTabNotice}`, exact: true }).first()).toHaveAttribute('href', post.resource[1])
    await expect(page.locator('.published-metadata time').first()).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/)
    await expect(page.getByRole('link', { name: 'Back to Posts' })).toHaveAttribute('href', '/posts')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://amorpheuz.dev${post.path}`)
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article')
    expect(browserWarnings).toEqual([])
  })
}

test('post code and inline expressions remain literal after Markdown rendering', async ({ page }) => {
  await page.goto('/posts/adding-dev-badge-to-github-starter')
  await expect(page.locator('.published-body pre')).toContainText('profile_url_prefix: https://dev.to/')
  await expect(page.locator('.published-body pre')).toContainText('<svg xmlns="http://www.w3.org/2000/svg"')

  await page.goto('/posts/dev-notes-hacktoberfest-week-1')
  await expect(page.locator('.published-body')).toContainText('/^(http(s*):\\/\\/)/m')

  await page.goto('/projects/commiticons')
  await expect(page.locator('.published-body')).toContainText('${{ secrets.GITHUB_TOKEN }}')

  await page.goto('/posts/commiticons-identify-commits-with-avatars-via-actions')
  await expect(page.locator('.published-body')).toContainText('${{ secrets.GITHUB_TOKEN }}')

  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  await expect(page.locator('.published-body')).toContainText('DATABASE_URL: postgresql://USERNAME:PASSWORD@localhost')
  await expect(page.locator('.published-body kbd')).toHaveCount(2)
})

test('all localized 2019 post media loads with meaningful alternative text', async ({ page }) => {
  await page.goto('/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest')
  const manjaroMedia = page.locator('.published-body img')
  await expect(manjaroMedia).toHaveCount(3)
  await expect(manjaroMedia.evaluateAll(images => images.map(image => image.getAttribute('alt')))).resolves.toEqual([
    'Personal Requirements done',
    'Almost done...',
    'Amazing!'
  ])
  for (const image of await manjaroMedia.all()) {
    await expect(image).toHaveJSProperty('complete', true)
    expect(await image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }

  await page.goto('/posts/adding-dev-badge-to-github-starter')
  const badge = page.getByRole('img', { name: 'How the logo looks on my site' })
  await expect(badge).toHaveJSProperty('complete', true)
  expect(await badge.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
})

test('the margin dates a document, adds an Updated date only when it has one, and lists its tags', async ({ page }) => {
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  const wsl2Metadata = page.locator('.published-metadata')
  await expect(wsl2Metadata.locator('time[datetime="2020-06-17"]')).toHaveText('17 June 2020')
  await expect(wsl2Metadata.getByText('Updated 18 June 2020')).toBeVisible()
  await expect(wsl2Metadata.locator('time[datetime="2020-06-18"]')).toHaveText('18 June 2020')
  await expect(wsl2Metadata).toContainText('tutorial, wsl, DEV Community, contribute, guide, windows')

  await page.goto('/posts/i-have-a-portfolio-now')
  const announcementMetadata = page.locator('.published-metadata')
  await expect(announcementMetadata.locator('time[datetime="2020-05-31"]')).toHaveText('31 May 2020')
  await expect(announcementMetadata).not.toContainText('Updated')
})

test('the margin sets the date apart from the quieter metadata beside it', async ({ page }) => {
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  const inkSecondary = await tokenColor(page, '--ink-secondary')
  const inkSubtle = await tokenColor(page, '--ink-subtle')

  await expect(page.locator('.published-metadata-date')).toHaveCSS('color', inkSecondary)
  await expect(page.locator('.published-metadata-updated')).toHaveCSS('color', inkSubtle)
  await expect(page.locator('.published-metadata-tags')).toHaveCSS('color', inkSubtle)
})

// Where a project's code and running site live is what a reader of a portfolio looks
// for first, so the margin carries it rather than a sentence somewhere in the body.
test('the margin links a project to its source and, where it has one, its live site', async ({ page }) => {
  await page.goto('/projects/furmiliar')
  const accent = await tokenColor(page, '--accent')
  const links = page.locator('.published-margin .published-metadata-links').getByRole('link')

  await expect(links).toHaveText(['Source on GitHub', 'Live site'])
  await expect(links.evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')))).resolves.toEqual([
    'https://github.com/Amorpheuz/fur-miliar',
    'https://furmiliar.amorpheuz.dev/'
  ])

  // They are links set apart from the metadata around them the way prose links are.
  for (const link of await links.all()) {
    await expect(link).toHaveCSS('color', accent)
    await expect(link).toHaveCSS('text-decoration-line', 'underline')
  }

  await page.goto('/projects/commiticons')
  await expect(page.locator('.published-metadata-links').getByRole('link')).toHaveText(['Source on GitHub'])

  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  await expect(page.locator('.published-metadata-links')).toHaveCount(0)
})

test('below 600px a project\'s margin links are 44px targets on a line of their own', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/projects/furmiliar')

  const tags = (await page.locator('.published-metadata-tags').boundingBox())!
  const links = page.locator('.published-metadata-links')
  expect((await links.boundingBox())!.y).toBeGreaterThanOrEqual(tags.y + tags.height)

  for (const link of await links.getByRole('link').all()) {
    expect((await link.boundingBox())!.height, await link.textContent() ?? '').toBeGreaterThanOrEqual(44)
  }
})

test('the description opens the reading column as its lede', async ({ page }) => {
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  const firstParagraph = page.locator('.published-body p').first()

  await expect(firstParagraph).toHaveText('A guide to running the DEV Community website on Windows with every dependency installed under WSL2.')
  await expect(firstParagraph).toHaveCSS('font-size', '20px')
})

test('a project is previewed by its own card rather than by its first screenshot', async ({ page }) => {
  for (const path of ['/projects/furmiliar', '/projects/gadget-cms', '/projects/admission-system', '/projects/intelligent-donor']) {
    await page.goto(path)
    const image = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(image, path).toContain(`/${socialCardDirectory}/`)
    expect(image, path).not.toContain('/images/')

    // Every image the page shows is one the author placed in the body.
    await expect(page.getByRole('main').locator('img'), path).toHaveCount(await page.locator('.published-body img').count())
  }
})

test('all localized 2020 post media loads with meaningful alternative text', async ({ page }) => {
  await page.goto('/posts/i-have-a-portfolio-now')
  const announcementMedia = page.locator('.published-body img')
  await expect(announcementMedia).toHaveCount(2)
  await expect(announcementMedia.evaluateAll(images => images.map(image => image.getAttribute('alt')))).resolves.toEqual([
    'Donald Duck getting excited on viewing my portfolio',
    'Jafar unfurling a long list of items to the king, like I am to you'
  ])

  for (const image of await announcementMedia.all()) {
    await expect(image).toHaveJSProperty('complete', true)
    expect(await image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }

  for (const path of ['/posts/wsl2-setup-dev-to-with-linux-but-on-windows', '/posts/commiticons-identify-commits-with-avatars-via-actions']) {
    await page.goto(path)
    await expect(page.locator('.published-body img')).toHaveCount(0)
  }
})

test('all authored project media loads with meaningful alternative text', async ({ page }) => {
  const routesWithLocalScreenshots = [
    ['/projects/chavi-viz', 1],
    ['/projects/furmiliar', 2],
    ['/projects/gadget-cms', 4],
    ['/projects/admission-system', 3],
    ['/projects/intelligent-donor', 3]
  ] as const

  for (const [path, screenshotCount] of routesWithLocalScreenshots) {
    await page.goto(path)
    const screenshots = page.locator('.published-body img').filter({ visible: true })
    await expect(screenshots).toHaveCount(screenshotCount)

    for (const screenshot of await screenshots.all()) {
      expect(await screenshot.getAttribute('alt')).toBeTruthy()
      await expect(screenshot).toHaveJSProperty('complete', true)
      expect(await screenshot.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
  }

  await page.goto('/projects/commiticons')
  const commiticonsDemo = page.getByRole('img', { name: 'Commiticons Demo' }).first()
  await expect(commiticonsDemo).toHaveJSProperty('complete', true)
  expect(await commiticonsDemo.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

  await page.goto('/projects/onion-rooting')
  await expect(page.getByRole('article').locator('img')).toHaveCount(0)
})

for (const width of [360, 768, 1440]) {
  test(`Published detail keeps its reading flow responsive at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })

    for (const path of ['/projects/admission-system', '/posts/adding-dev-badge-to-github-starter']) {
      await page.goto(path)

      const titleBox = (await page.getByRole('heading', { level: 1 }).boundingBox())!
      const metadataBox = (await page.locator('.published-metadata').boundingBox())!
      const bodyBox = (await page.locator('.published-body').boundingBox())!

      if (width >= 920) {
        // The metadata hangs in the margin beside the reading column, below the title.
        expect(metadataBox.x + metadataBox.width, path).toBeLessThanOrEqual(bodyBox.x)
        expect(metadataBox.y, path).toBeGreaterThanOrEqual(titleBox.y + titleBox.height)
        expect(Math.round(bodyBox.width), path).toBe(624)
      } else {
        // Folded, it sits under the title and above the text.
        expect(metadataBox.y, path).toBeGreaterThanOrEqual(titleBox.y + titleBox.height)
        expect(metadataBox.y + metadataBox.height, path).toBeLessThanOrEqual(bodyBox.y)

        // Where the viewport has room, the one column keeps the reading measure.
        if (width >= 624 + 2 * 20) {
          expect(Math.round(bodyBox.width), path).toBe(624)
        }
      }

      const dimensions = await page.evaluate(() => ({
        viewportWidth: document.documentElement.clientWidth,
        contentWidth: document.documentElement.scrollWidth
      }))
      expect(dimensions.contentWidth, path).toBeLessThanOrEqual(dimensions.viewportWidth)
    }
  })
}

test('Published detail sets its body in the design system\'s reading type', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  const body = page.locator('.published-body')

  const paragraph = body.locator('p').nth(1)
  await expect(paragraph).toHaveCSS('font-size', '18px')
  // 18px at 1.55.
  await expect(paragraph).toHaveCSS('line-height', '27.9px')

  const heading = body.getByRole('heading', { level: 2 }).first()
  await expect(heading).toHaveCSS('font-size', '24px')
  await expect(heading).toHaveCSS('font-weight', '500')

  const subheading = body.getByRole('heading', { level: 3 }).first()
  await expect(subheading).toHaveCSS('font-size', '20px')
  await expect(subheading).toHaveCSS('font-weight', '500')

  // List markers are one of the few places the Accent is spent.
  const marker = await body.locator('li').first().evaluate(item => getComputedStyle(item, '::marker').color)
  expect(marker).toBe(await tokenColor(page, '--accent'))

  const inlineCode = body.locator('p code').first()
  await expect(inlineCode).toHaveCSS('border-top-width', '0px')
  await expect(inlineCode).toHaveCSS('font-weight', '400')
})

for (const width of [360, 1440]) {
  test(`fenced code scrolls inside its own block rather than wrapping or widening the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
    const block = page.locator('.published-body pre').first()

    await expect(block).toHaveCSS('white-space', 'pre')
    await expect(block).toHaveCSS('border-top-width', '0px')
    await expect(block).toHaveCSS('font-size', width < 600 ? '13px' : '14px')

    const overflow = await block.evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }))
    expect(overflow.scroll).toBeGreaterThan(overflow.client)

    // Scrolled to its end, the longest line stops as far from the right edge as every
    // line starts from the left, rather than running into the block's edge.
    const edges = await block.evaluate((element) => {
      element.scrollLeft = element.scrollWidth
      const range = document.createRange()
      const lineEnds = [...element.querySelectorAll('.line')].map((line) => {
        range.selectNodeContents(line)
        return Math.max(...[...range.getClientRects()].map(rect => rect.right))
      })
      const style = getComputedStyle(element)

      return {
        start: parseFloat(style.paddingLeft),
        end: element.getBoundingClientRect().right - parseFloat(style.borderRightWidth) - Math.max(...lineEnds)
      }
    })
    expect(Math.round(edges.end)).toBe(edges.start)

    // Where the platform lets a page ask, the scrollbar that says so stays in view, as a
    // thin thumb in the quietest Ink that still reads against the code's own Ground.
    await expect(block).toHaveCSS('scrollbar-width', 'thin')
    await expect(block).toHaveCSS('scrollbar-color', `${await tokenColor(page, '--ink-subtle')} rgba(0, 0, 0, 0)`)

    // A region that scrolls is one stop for the keyboard: the block, not its wrapper.
    await expect(block).toHaveAttribute('tabindex', '0')
    await expect(block.locator('xpath=..')).not.toHaveAttribute('tabindex')

    const dimensions = await page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      contentWidth: document.documentElement.scrollWidth
    }))
    expect(dimensions.contentWidth).toBeLessThanOrEqual(dimensions.viewportWidth)
  })
}

test.describe('the code block strip', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('gives the copy button a place of its own above the code', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
    const blocks = page.locator('.code-block')
    await expect(blocks).toHaveCount(13)

    for (const block of await blocks.all()) {
      const button = (await block.getByRole('button', { name: /^Copy/ }).boundingBox())!
      const code = (await block.locator('pre').boundingBox())!

      // The button never stands over the code, at the width where it used to.
      expect(button.y + button.height).toBeLessThanOrEqual(code.y)
      expect(button.height).toBeGreaterThanOrEqual(44)
    }
  })

  test('names the file a captioned block belongs to, and names the block by it', async ({ page }) => {
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
    const captioned = page.locator('.code-block', { has: page.locator('.code-block-caption') })
    await expect(captioned).toHaveCount(2)

    const caption = captioned.first().locator('.code-block-caption')
    await expect(caption).toHaveText('config/application.yml')
    await expect(caption).toHaveCSS('font-family', /JetBrains Mono/)

    // The block a keyboard reaches announces as the file rather than as an unnamed region.
    await expect(captioned.first().locator('pre')).toHaveAttribute('aria-label', 'config/application.yml')

    // A block of commands belongs to no file, so it carries no caption and no name.
    const plain = page.locator('.code-block').first()
    await expect(plain.locator('.code-block-caption')).toHaveCount(0)
    await expect(plain.locator('pre')).not.toHaveAttribute('aria-label')
  })

  test('copies the block it stands in and says so', async ({ page }) => {
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
    const block = page.locator('.code-block', { has: page.locator('.code-block-caption') }).first()
    const button = block.getByRole('button', { name: 'Copy config/application.yml' })

    // The strip's own size, not the reading size around it.
    await expect(button).toHaveCSS('font-size', '14px')
    await expect(button).toHaveText('Copy')
    await button.click()

    await expect(button).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText()))
      .toBe('DATABASE_URL: postgresql://USERNAME:PASSWORD@localhost \n')

    // The label goes back, so a second block's button never reads as already copied.
    await expect(button).toHaveText('Copy', { timeout: 4000 })
  })

  test('captions every fence whose file the corpus names', async ({ page }) => {
    const captions = [
      ['/posts/wsl2-setup-dev-to-with-linux-but-on-windows', ['config/application.yml', 'config/application.yml']],
      ['/posts/adding-dev-badge-to-github-starter', ['_data/social_media.yml']],
      ['/posts/commiticons-identify-commits-with-avatars-via-actions', ['.github/workflows/commiticons.yml']]
    ] as const

    for (const [path, expected] of captions) {
      await page.goto(path)
      await expect(page.locator('.code-block-caption'), path).toHaveText([...expected])
    }
  })
})

test('body headings link to themselves so a section can be linked to directly', async ({ page }) => {
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')

  for (const level of [2, 3] as const) {
    const heading = page.getByRole('heading', { level }).first()
    const id = await heading.getAttribute('id')
    expect(id, `h${level} carries an id`).toBeTruthy()
    await expect(heading.getByRole('link')).toHaveAttribute('href', `#${id}`)
  }
})

/*
 * A heading the author put a link inside cannot also be a link: nesting them is invalid,
 * the parser rewrites it, and the page hydrates against markup it did not render.
 */
test('leaves a heading that already carries a link alone', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      warnings.push(message.text())
    }
  })

  await page.goto('/projects/commiticons')
  const heading = page.getByRole('heading', { level: 2, name: /How does .* work\?/ })
  const links = heading.getByRole('link')

  await expect(links).toHaveCount(1)
  await expect(links).toHaveAttribute('href', 'https://github.com/Amorpheuz/Commiticons/blob/main/.github/workflows/commiticons.yml')
  expect(warnings).toEqual([])
})

/**
 * The contents list of a Published detail: a rail in the margin while the page is wide
 * enough for one, a collapsible block under the metadata once the margin folds.
 *
 * The WSL2 post is the sample throughout: it is the corpus document with the most
 * headings, and the only one whose list carries both levels deep enough to see the
 * reader move through it.
 */
test.describe('the contents rail', () => {
  const contentedPost = '/posts/wsl2-setup-dev-to-with-linux-but-on-windows'

  test('lists every body section, linked to a heading the page actually renders', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(contentedPost)
    const contents = page.getByRole('navigation', { name: 'Contents' })

    const entries = contents.getByRole('link')
    await expect(entries).toHaveCount(11)
    await expect(entries.first()).toHaveText('Prerequisites')
    await expect(entries.last()).toHaveText('End Notes')

    // An entry that points at nothing is worse than no entry: the reader presses it and
    // stays where they are. Every one is held against the body it claims to index.
    for (const href of await entries.evaluateAll(links => links.map(link => link.getAttribute('href')!))) {
      expect(href, 'an entry links to a heading on this page').toMatch(/^#.+/)
      await expect(page.locator(`.published-body [id="${href.slice(1)}"]`), href).toHaveCount(1)
    }

    // A subsection hangs under the section it belongs to rather than beside it.
    const section = contents.locator('li').first()
    const subsection = contents.locator('li.published-contents-subsection').first()
    await expect(section.getByRole('link')).toHaveCSS('padding-left', '14px')
    await expect(subsection.getByRole('link')).toHaveCSS('padding-left', '28px')
  })

  test('marks the section being read, and moves the moment an entry is pressed', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(contentedPost)
    const contents = page.getByRole('navigation', { name: 'Contents' })

    // Before anything is scrolled, the reader is in the first section, lede and all.
    await expect(contents.locator('[aria-current="location"]')).toHaveText('Prerequisites')

    /*
     * Read as far as that section: the heading at the top of the viewport is the one the
     * reader is under, which is the position the rail answers. The scroll is repeated
     * because the page is still settling — lazy images and the web fonts arrive after
     * the load and move the text under the reader, and the rail follows the page rather
     * than the scroll that was asked for.
     */
    await expect(async () => {
      await page.locator('.published-body [id="installing-dev"]')
        .evaluate(heading => heading.scrollIntoView({ block: 'start', behavior: 'instant' }))
      await expect(contents.locator('[aria-current="location"]')).toHaveText('Installing DEV', { timeout: 2000 })
    }).toPass({ timeout: 20000 })

    await contents.getByRole('link', { name: 'PostgreSQL' }).click()
    await expect(contents.locator('[aria-current="location"]')).toHaveText('PostgreSQL')
    await expect(page).toHaveURL(new RegExp(`${contentedPost}#postgresql$`))

    // The section pressed arrives at the top of the page, level with the contents list,
    // rather than at the distance the framework reserves for a header that travels.
    await expect.poll(async () => Math.round(await page.locator('.published-body [id="postgresql"]')
      .evaluate(heading => heading.getBoundingClientRect().top))).toBe(24)

    // The rail is the only mark the current entry carries: no bullet, no fill. Every
    // entry reserves the 2px, so what marks one is the colour in it and nothing else.
    const current = contents.locator('[aria-current="location"]')
    const unmarked = contents.getByRole('link', { name: 'End Notes' })
    await expect(current).toHaveCSS('border-left-color', await tokenColor(page, '--accent'))
    await expect(unmarked).toHaveCSS('border-left-color', 'rgba(0, 0, 0, 0)')
    await expect(current).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(current).toHaveCSS('list-style-type', 'none')

    // The last section is reachable too, although the page stops scrolling before its
    // heading reaches the top.
    await contents.getByRole('link', { name: 'End Notes' }).click()
    await expect(contents.locator('[aria-current="location"]')).toHaveText('End Notes')
  })

  test('stays in view while the post scrolls, without ever reaching the footer', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(contentedPost)
    const margin = page.locator('.published-margin')

    await expect(margin).toHaveCSS('position', 'sticky')
    await expect(margin).toHaveCSS('top', '24px')

    await page.locator('.published-body [id="installing-dev"]')
      .evaluate(heading => heading.scrollIntoView({ block: 'start', behavior: 'instant' }))
    expect(Math.round((await margin.boundingBox())!.y), 'the list holds 24px from the top').toBe(24)

    // Sticky within the document, not over the page: at the bottom it has stopped
    // travelling well above the pager and the footer beneath it.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const marginBox = (await margin.boundingBox())!
    for (const region of [page.getByRole('navigation', { name: 'More posts' }), page.getByRole('contentinfo')]) {
      expect(marginBox.y + marginBox.height).toBeLessThanOrEqual((await region.boundingBox())!.y)
    }
  })

  test('hands the keyboard the contents after the way back and before the body', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(contentedPost)

    await page.getByRole('link', { name: 'Back to Posts' }).focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('navigation', { name: 'Contents' }).getByRole('link').first()).toBeFocused()

    // The metadata offers the keyboard no stop of its own, so where the list sits in the
    // reading order is a question about the document: after the one, before the other.
    expect(await page.evaluate(() => {
      const contents = document.querySelector('.published-contents')!
      const follows = document.querySelector('.published-metadata')!.compareDocumentPosition(contents)
      const precedes = contents.compareDocumentPosition(document.querySelector('.published-body')!)
      return [follows & Node.DOCUMENT_POSITION_FOLLOWING, precedes & Node.DOCUMENT_POSITION_FOLLOWING].map(Boolean)
    })).toEqual([true, true])
  })

  for (const width of [360, 768]) {
    test(`folds into a block the reader opens for themselves at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(contentedPost)

      const contents = page.getByRole('navigation', { name: 'Contents' })
      const toggle = contents.getByRole('button', { name: 'Contents' })
      const list = page.locator('#published-contents-list')

      // Collapsed to begin with, so the reader meets the text rather than its index.
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(toggle).toHaveAttribute('aria-controls', 'published-contents-list')
      await expect(toggle).toContainText('Show')
      await expect(list).toBeHidden()
      expect((await toggle.boundingBox())!.height).toBe(48)

      // It sits under the metadata and above the text, where the margin used to be.
      const toggleBox = (await toggle.boundingBox())!
      expect(toggleBox.y).toBeGreaterThanOrEqual((await page.locator('.published-metadata').boundingBox())!.y)
      expect(toggleBox.y).toBeLessThanOrEqual((await page.locator('.published-body').boundingBox())!.y)

      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await expect(toggle).toContainText('Hide')
      await expect(list).toBeVisible()

      // The label that names the list is hidden at this width; the name it gives is not.
      await expect(page.locator('.published-contents-label')).toBeHidden()
      await expect(contents).toHaveCount(1)
      await expect(list.locator('li.published-contents-subsection a').first()).toHaveCSS('padding-left', '30px')

      // Every entry is a target a thumb can hit.
      for (const height of await list.getByRole('link').evaluateAll(links => links.map(link => link.getBoundingClientRect().height))) {
        expect(height).toBeGreaterThanOrEqual(44)
      }

      await contents.getByRole('link', { name: 'End Notes' }).click()
      await expect(page).toHaveURL(new RegExp(`${contentedPost}#end-notes$`))
    })
  }

  /* One heading is the document's own structure showing through, not a contents list. */
  test('offers no contents to a document with fewer than two headings', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    for (const path of ['/posts/i-have-a-portfolio-now', '/projects/furmiliar']) {
      await page.goto(path)
      await expect(page.getByRole('navigation', { name: 'Contents' }), path).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Contents' }), path).toHaveCount(0)
    }
  })

  /*
   * Motion is direct feedback only, so a reader who asked for none is taken to the
   * section at once. The stylesheet is asserted and then the jump itself: where the page
   * stands the instant the press returns is the whole answer under reduced motion, and
   * only the start of one when the page is free to travel.
   */
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`jumps to a section ${reducedMotion === 'reduce' ? 'instantly under reduced motion' : 'smoothly otherwise'}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(contentedPost)
      await expect(page.locator('html')).toHaveCSS('scroll-behavior', reducedMotion === 'reduce' ? 'auto' : 'smooth')

      /*
       * The press waits for the page to finish arriving. The framework's own first
       * navigation settles a little after the document is interactive, and it settles on
       * the address the server rendered — which has no hash. A press that lands in that
       * window is undone: the jump starts, the navigation completes behind it, the hash
       * the press set is cleared and the page is returned to the top. Observed once in
       * roughly twelve runs, always with the same signature, and it is the page rather
       * than the press that is early, so what this waits for is the page.
       */
      await page.waitForLoadState('networkidle')

      await page.getByRole('navigation', { name: 'Contents' }).getByRole('link', { name: 'End Notes' }).click()
      const arrival = await page.evaluate(() => Math.round(window.scrollY))
      const resting = await restingScrollTop(page)

      expect(resting, 'the press moved the page').toBeGreaterThan(0)
      if (reducedMotion === 'reduce') {
        expect(arrival, 'the page was already there').toBe(resting)
      } else {
        expect(arrival, 'the page was still on its way').toBeLessThan(resting)
      }
    })
  }
})

test('the pager links the neighbouring posts by publish date', async ({ page }) => {
  await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
  const pager = page.getByRole('navigation', { name: 'More posts' })

  await expect(pager.getByRole('link')).toHaveCount(2)
  await expect(pager.getByRole('link', { name: 'Older I have a Portfolio now' })).toHaveAttribute('href', '/posts/i-have-a-portfolio-now')
  await expect(pager.getByRole('link', { name: 'Newer Commiticons - Hashes are boring, Identify commits with Avatars via Actions' }))
    .toHaveAttribute('href', '/posts/commiticons-identify-commits-with-avatars-via-actions')
})

test('the pager omits the side a document at either end does not have', async ({ page }) => {
  await page.goto('/posts/commiticons-identify-commits-with-avatars-via-actions')
  const newestPager = page.getByRole('navigation', { name: 'More posts' })
  await expect(newestPager.getByRole('link')).toHaveCount(1)
  await expect(newestPager).toContainText('Older')
  await expect(newestPager).not.toContainText('Newer')

  await page.goto('/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest')
  const oldestPager = page.getByRole('navigation', { name: 'More posts' })
  await expect(oldestPager.getByRole('link')).toHaveCount(1)
  await expect(oldestPager).toContainText('Newer')
  await expect(oldestPager).not.toContainText('Older')
})

test('the pager keeps projects within the Projects namespace', async ({ page }) => {
  await page.goto('/projects/gadget-cms')
  const pager = page.getByRole('navigation', { name: 'More projects' })

  await expect(pager.getByRole('link', { name: 'Older University Admission System' })).toHaveAttribute('href', '/projects/admission-system')
  await expect(pager.getByRole('link', { name: 'Newer The Onion Rooting' })).toHaveAttribute('href', '/projects/onion-rooting')
  await expect(page.getByRole('navigation', { name: 'More posts' })).toHaveCount(0)
})

for (const width of [360, 1440]) {
  test(`the pager ${width < 600 ? 'stacks its links' : 'sets its links side by side'} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/posts/wsl2-setup-dev-to-with-linux-but-on-windows')
    const pager = page.getByRole('navigation', { name: 'More posts' })
    const older = (await pager.getByRole('link').first().boundingBox())!
    const newer = (await pager.getByRole('link').last().boundingBox())!

    if (width < 600) {
      expect(newer.y).toBeGreaterThanOrEqual(older.y + older.height)
      expect(Math.round(newer.x)).toBe(Math.round(older.x))
    } else {
      expect(newer.x).toBeGreaterThanOrEqual(older.x + older.width)
      expect(Math.round(newer.y)).toBe(Math.round(older.y))
    }
  })
}

test('project visitors can return to the Projects index', async ({ page }) => {
  await page.goto('/projects/furmiliar')
  await page.getByRole('link', { name: 'Back to Projects' }).click()

  await expect(page).toHaveURL(/\/projects$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
})

test('post visitors can return to the Posts index', async ({ page }) => {
  await page.goto('/posts/dev-notes-hacktoberfest-week-1')
  await page.getByRole('link', { name: 'Back to Posts' }).click()

  await expect(page).toHaveURL(/\/posts$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Posts' })).toBeVisible()
})

/**
 * Screenshots as the design system's Figure. GadgetCMS is the sample: it carries the
 * most captioned screenshots in the corpus, so one page shows the numbering running and
 * a caption long enough to wrap.
 */
test.describe('project figures', () => {
  const gadgetCmsCaptions = [
    'Home page',
    'Admin/Moderator/Editor Dashboard',
    'Gadget Comparison page',
    'Article Management Dashboard'
  ]

  test('numbers each screenshot and captions it in the author’s own words', async ({ page }) => {
    await page.goto('/projects/gadget-cms')
    const figures = page.locator('.published-figure')
    await expect(figures).toHaveCount(4)

    await expect(page.locator('.published-figure-number')).toHaveText(
      gadgetCmsCaptions.map((_, index) => `Figure ${index + 1}`)
    )
    await expect(page.locator('.published-figure-text')).toHaveText(gadgetCmsCaptions)

    // The words are the figure's now: the list item they were written as is gone.
    for (const caption of gadgetCmsCaptions) {
      await expect(page.getByRole('listitem').filter({ hasText: caption })).toHaveCount(0)
    }
  })

  test('sets the caption as the design does, with a wrapped line hanging under its text', async ({ page }) => {
    // The corpus's longest caption, at the narrowest width the site supports, so the
    // second line is there to be placed rather than only provided for.
    await page.setViewportSize({ width: 320, height: 900 })
    await page.goto('/projects/furmiliar')
    const caption = page.locator('.published-figure').nth(1)

    const label = caption.locator('.published-figure-number')
    await expect(label).toHaveCSS('font-size', '14px')
    await expect(label).toHaveCSS('font-weight', '500')
    await expect(label).toHaveCSS('font-style', 'normal')

    // Italic is reserved for exactly this, which is why the italic face is fetched here.
    const text = caption.locator('.published-figure-text')
    await expect(text).toHaveCSS('font-style', 'italic')
    await expect(text).toHaveCSS('color', await tokenColor(page, '--ink-muted'))

    // The label keeps its own column: a caption that wraps hangs under its own words.
    const labelBox = (await label.boundingBox())!
    const textBox = (await text.boundingBox())!
    expect(textBox.x).toBeGreaterThanOrEqual(labelBox.x + labelBox.width)
    expect(textBox.height).toBeGreaterThan(labelBox.height)
  })

  // The two distances the design states, measured where they land rather than read off
  // the stylesheet: a figure's own top margin has to survive collapsing with whatever
  // the author put above it.
  test('stands 28px below what precedes it and carries its caption 12px under the image', async ({ page }) => {
    await page.goto('/projects/gadget-cms')
    const figures = page.locator('.published-figure')

    const first = (await figures.first().boundingBox())!
    const heading = (await page.getByRole('heading', { name: 'Screenshots' }).boundingBox())!
    expect(Math.round(first.y - (heading.y + heading.height))).toBe(28)

    const caption = (await figures.first().locator('figcaption').boundingBox())!
    const image = (await figures.first().locator('img').boundingBox())!
    expect(Math.round(caption.y - (image.y + image.height))).toBe(12)

    // And the next figure clears this one's caption by the same distance.
    const second = (await figures.nth(1).boundingBox())!
    expect(Math.round(second.y - (caption.y + caption.height))).toBe(28)
  })

  test('shows the whole screenshot at the column’s width, outlined by the rule', async ({ page }) => {
    await page.goto('/projects/gadget-cms')
    const image = page.locator('.published-figure img').first()

    // The outline is the whole frame, so a pale screenshot cannot dissolve into the page.
    await expect(image).toHaveCSS('outline-color', await tokenColor(page, '--rule'))
    await expect(image).toHaveCSS('outline-style', 'solid')
    await expect(image).toHaveCSS('outline-width', '1px')

    // Uncropped: what is drawn keeps the shape of the file, at the width of the text.
    //
    // What actually loads is a variant rather than the committed file, which is the
    // delivery working — a real browser choosing from the offer, at this viewport. So
    // the stated size is no longer the size of what arrived, and it is not supposed to
    // be: it is the committed file's, which is what reserves the right box before
    // anything arrives. The two are held to the same *shape* instead, which is what
    // makes the reservation correct and the picture uncropped.
    const drawn = await image.evaluate((element: HTMLImageElement) => ({
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      stated: [element.getAttribute('width'), element.getAttribute('height')].map(Number),
      loaded: element.currentSrc,
      fit: getComputedStyle(element).objectFit
    }))

    expect(drawn.loaded).toContain('/_img/')
    expect(drawn.stated[1]! / drawn.stated[0]!)
      .toBeCloseTo(drawn.naturalHeight / drawn.naturalWidth, 2)
    expect(drawn.fit).toBe('fill')
    expect(drawn.height / drawn.width)
      .toBeCloseTo(drawn.naturalHeight / drawn.naturalWidth, 2)

    const column = (await page.locator('.published-lede').boundingBox())!
    expect(Math.round(drawn.width)).toBe(Math.round(column.width))
  })

  /**
   * A screenshot is evidence of the shipped thing, so dark mode leaves its own colours
   * alone rather than dimming or inverting it the way a diagram could stand.
   */
  test('leaves a screenshot’s own colours alone in dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/projects/gadget-cms')
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)

    // Both the image and the `<picture>` around it: either could dim a screenshot, and
    // a rule on the wrapper would be invisible to a check that only read the image.
    for (const element of ['.published-figure picture', '.published-figure img']) {
      const drawn = page.locator(element).first()

      await expect(drawn, element).toHaveCSS('filter', 'none')
      await expect(drawn, element).toHaveCSS('opacity', '1')
      await expect(drawn, element).toHaveCSS('mix-blend-mode', 'normal')
    }
  })

  /**
   * A picture with a dark counterpart follows the page's Colour mode, so it follows the
   * toggle against the system's preference, and only the one on show is downloaded.
   */
  test('shows a picture’s dark counterpart once the button picks dark mode, and fetches it only then', async ({ page }) => {
    const fetched: string[] = []
    page.on('request', request => fetched.push(new URL(request.url()).pathname))

    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/projects/chavi-viz')

    const pictures = page.locator('.published-figure img')
    const light = pictures.nth(0)
    const dark = pictures.nth(1)
    const loaded = (image: typeof light) => image.evaluate((element: HTMLImageElement) => element.naturalWidth > 0)
    const fetchedDark = () => fetched.some(path => path.includes('/board-dark'))

    await expect(pictures).toHaveCount(2)
    await light.scrollIntoViewIfNeeded()
    await expect.poll(() => loaded(light)).toBe(true)
    await expect(dark).toBeHidden()
    expect(fetchedDark()).toBe(false)

    const before = (await light.boundingBox())!
    await page.getByRole('button', { name: 'Switch to dark mode' }).click()

    await expect(light).toBeHidden()
    await expect(dark).toBeVisible()
    await dark.scrollIntoViewIfNeeded()
    await expect.poll(() => loaded(dark)).toBe(true)
    expect(fetchedDark()).toBe(true)

    // The two are one size, so nothing on the page moves.
    const after = (await dark.boundingBox())!
    expect([after.width, after.height]).toEqual([before.width, before.height])
  })

  test('opens on the dark counterpart where the system asks for dark, without fetching the light one', async ({ page }) => {
    const fetched: string[] = []
    page.on('request', request => fetched.push(new URL(request.url()).pathname))

    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/projects/chavi-viz')

    const [light, dark] = [page.locator('.published-figure img').nth(0), page.locator('.published-figure img').nth(1)]
    await dark.scrollIntoViewIfNeeded()
    await expect.poll(() => dark.evaluate((element: HTMLImageElement) => element.naturalWidth > 0)).toBe(true)
    await expect(light).toBeHidden()

    const boards = fetched.filter(path => path.includes('/board'))
    expect(boards).not.toEqual([])
    expect(boards.filter(path => !path.includes('/board-dark'))).toEqual([])
  })

  // The demo recording carries no words of the author's, so it is a figure without one.
  test('gives an image the author left uncaptioned no caption and no number', async ({ page }) => {
    await page.goto('/projects/commiticons')
    const figure = page.locator('.published-figure')

    await expect(figure).toHaveCount(1)
    await expect(figure.locator('figcaption')).toHaveCount(0)
    await expect(figure.locator('img')).toHaveAttribute('alt', 'Commiticons Demo')
  })
})

test.describe('keyboard page', () => {
  test('switches Layers from the keycaps, the keyboard and the Fn key on the board', async ({ page }) => {
    await page.goto('/uses/eave65')

    const keymap = keymapOf(page)
    const [base, fn] = [keymap.getByRole('radio', { name: 'Base' }), keymap.getByRole('radio', { name: 'Fn' })]
    const boundKeys = keymap.locator('.chavi-key:not([data-binding])').filter({ visible: true })

    await expect(base).toBeChecked()
    await expect(boundKeys).toHaveCount(68)
    await expect(keymap.getByText('Letters, numbers and navigation')).toBeVisible()

    // The line under the heading counts the keys Fn changes, so it has to match the keymap.
    await keymap.locator('.chavi-tab', { hasText: 'Fn' }).click()
    await expect(fn).toBeChecked()
    await expect(boundKeys).toHaveCount(25)
    await expect(keymap.getByText('25 keys: F-row, media, Unicode, lights')).toBeVisible()
    await expect(keymap.getByText('Letters, numbers and navigation')).toBeHidden()

    // The radio is hidden, so its keycap is what shows where the keyboard is.
    await fn.press('ArrowLeft')
    await expect(base).toBeChecked()
    await expect(keymap.locator('.chavi-tab', { hasText: 'Base' })).toHaveCSS('outline-style', 'solid')

    await keymap.locator('.chavi-layer-link').filter({ visible: true }).click()
    await expect(fn).toBeChecked()
  })

  test('keeps its place on a phone when Fn on the board switches Layers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/uses/eave65')

    const keymap = keymapOf(page)
    const tabs = keymap.locator('.chavi-tab')
    const tabsAt = async () => await Promise.all([0, 1].map(async index => (await tabs.nth(index).boundingBox())!.x))
    const before = await tabsAt()

    await keymap.locator('.chavi-layer-link').filter({ visible: true }).click()
    await expect(keymap.getByRole('radio', { name: 'Fn' })).toBeChecked()

    // Fn as its own Layer draws it: the key that was just pressed.
    await expect(keymap.locator('.chavi-key:has(.chavi-hold)').filter({ visible: true })).toBeInViewport({ ratio: 1 })
    // The tabs stand outside the board, so they do not scroll away with it.
    expect(await tabsAt()).toEqual(before)
  })

  test('tells its states apart when the system picks the colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    await page.goto('/uses/eave65')

    const keymap = keymapOf(page)
    const chosen = keymap.locator('.chavi-switch:checked + .chavi-tab')
    const outlineOf = async (tab: Locator) => await tab.evaluate(cap => getComputedStyle(cap, '::before').borderTopWidth)

    // The chosen tab is told by its heavier outline, and the ring is left to mean focus alone.
    expect(await outlineOf(chosen)).not.toBe(await outlineOf(keymap.locator('.chavi-tab', { hasText: 'Fn' })))
    await expect(chosen).toHaveCSS('outline-style', 'none')
    await keymap.getByRole('radio', { name: 'Base' }).press('ArrowRight')
    await expect(chosen).toHaveText('Fn')
    await expect(chosen).toHaveCSS('outline-style', 'solid')

    const colourOf = async (label: string) => await keymap.locator('.chavi-key')
      .filter({ visible: true, hasText: label }).first().evaluate(key => getComputedStyle(key).color)

    expect(await colourOf('Caps')).not.toBe(await colourOf('Linux'))
  })

  test('prints the whole board on A4 inside margins of an inch', async ({ page }) => {
    await page.emulateMedia({ media: 'print' })
    await page.goto('/uses/eave65')

    const printedWidth = async () =>
      (await keymapOf(page).locator('.chavi-half').filter({ visible: true }).boundingBox())!.width

    // A4 is 794px wide and the margins take 192px, then the page keeps its own gutters.
    expect(await printedWidth()).toBeLessThanOrEqual(561)
    await openFnLayer(page)
    expect(await printedWidth()).toBeLessThanOrEqual(561)
  })
})
