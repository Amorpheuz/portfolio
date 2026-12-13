import { box, readingColumnOffset, subpixelTolerance } from '../support/layout'
import { landing, newTabNotice } from '../support/page-architectures'
import { expect, test } from '../support/rendered-page'
import type { Locator, Page } from '@playwright/test'

/**
 * Home as the design system's landing page: one large opening line across the frame,
 * the introduction's two paragraphs in the reading column, each named in the margin,
 * then Projects, Posts and Experience as margin sections of index rows. The selections themselves are asserted beside the
 * Collection indexes they are taken from, in `generated-site.spec.ts`.
 */

test.use({ pageArchitecture: landing })

function section(page: Page, name: string): Locator {
  return page.getByRole('region', { name })
}

/** The names the margin gives the introduction's paragraphs, in reading order. */
const introductionNames = ['Elsewhere', 'Contact']

/** One of the introduction's paragraphs and the name the margin gives it. */
function introductionPart(page: Page, index: number): { name: Locator, paragraph: Locator } {
  const introduction = section(page, 'Introduction')
  return {
    name: introduction.getByText(introductionNames[index]!, { exact: true }),
    paragraph: introduction.locator('p').nth(index)
  }
}

test('opens with the introduction, ending on the email and resume links', async ({ page }) => {
  await page.goto('/')

  const introduction = section(page, 'Introduction')
  await expect(introduction.getByRole('heading', { level: 1 })).toHaveText(
    'I’m Yash Dave, a senior software engineer at Harness. I build for the web with Vue and Nuxt, and care about sites that look good, load fast and work for everyone.'
  )

  await expect(introduction.getByRole('link', { name: `Harness${newTabNotice}`, exact: true })).toHaveAttribute('href', 'https://www.harness.io/')

  // Each paragraph is named in the margin, and the names read just before their paragraphs.
  // They name a paragraph rather than open a section, so they are text and not headings.
  await expect(introduction.getByRole('heading')).toHaveCount(1)
  await expect(introduction).toHaveText(/^I’m Yash Dave.*everyone\.\s*Elsewhere\s*I live in Bengaluru\. Outside work, I help beginners.*on weekends\.\s*Contact\s*Write to me at/s)
  await expect(introduction.locator('p')).toHaveCount(2)

  const closing = introduction.locator('p').last()
  await expect(closing).toHaveText('Write to me at connect@amorpheuz.dev, or read my resume (PDF).')
  await expect(closing.getByRole('link', { name: 'connect@amorpheuz.dev', exact: true })).toHaveAttribute('href', 'mailto:connect@amorpheuz.dev')
  await expect(closing.getByRole('link', { name: `resume (PDF)${newTabNotice}`, exact: true })).toHaveAttribute('href', '/resume.pdf')
})

test('names its sections in order, each an h2 labelling its region', async ({ page }) => {
  await page.goto('/')

  await expect(page.locator('main h2').allTextContents()).resolves.toEqual(['Projects', 'Posts', 'Experience'])
  for (const name of ['Projects', 'Posts', 'Experience']) {
    await expect(section(page, name).getByRole('heading', { level: 2 })).toHaveText(name)
  }
})

test('gives each project its title, description, technologies and year', async ({ page }) => {
  await page.goto('/')

  const chaviViz = section(page, 'Projects').getByRole('listitem').first()
  await expect(chaviViz.getByRole('heading', { level: 3 }).getByRole('link', { name: 'chavi-viz', exact: true }))
    .toHaveAttribute('href', '/projects/chavi-viz')
  await expect(chaviViz).toContainText('An npm package that draws keyboard layouts and keymaps as accessible HTML that needs no JavaScript.')
  await expect(chaviViz).toContainText('TypeScript, CSS, Node.js, Astro')
  await expect(chaviViz.locator('time')).toHaveText('2026')
  await expect(chaviViz.locator('time')).toHaveAttribute('datetime', '2026-12-12')
})

test('gives each post its title and month', async ({ page }) => {
  await page.goto('/')

  const posts = section(page, 'Posts').getByRole('listitem')
  await expect(posts).toHaveCount(7)
  await expect(posts.first().getByRole('link')).toHaveText('Commiticons - Hashes are boring, Identify commits with Avatars via Actions')
  await expect(posts.locator('time').allTextContents()).resolves.toEqual([
    'Aug 2020', 'Jun 2020', 'May 2020', 'Oct 2019', 'Oct 2019', 'Oct 2019', 'Sep 2019'
  ])
})

test('lists every role with its dates', async ({ page }) => {
  await page.goto('/')

  const experience = section(page, 'Experience')
  await expect(experience.getByRole('listitem').allInnerTexts()).resolves.toEqual([
    expect.stringMatching(/^Senior Software Engineer, Harness\s+Sep 2026 - Present$/),
    expect.stringMatching(/^Senior Software Engineer, DeepSource\s+Aug 2021 - Aug 2026$/),
    expect.stringMatching(/^Trainee Engineer, Bitpod\s+Nov 2020 - Jun 2021$/),
    expect.stringMatching(/^Software Intern, Gateway NINtec Pvt\. Ltd\.\s+Jan 2019 - May 2019$/),
    expect.stringMatching(/^Software Intern, Potent Embedded Systems\s+May 2018 - Jun 2018$/)
  ])
})

// The design keeps Home to type: no portrait, no pictures, no cards and no buttons.
test('carries no portrait, image or button', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('main').getByRole('img')).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0)
})

test('sets the opening line across the frame, the introduction names in the margin and everything else in the reading column at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  const frame = await box(page.locator('main#main-content'))
  const column = frame.x + readingColumnOffset

  const opening = page.getByRole('heading', { level: 1 })
  const openingBox = await box(opening)
  expect(openingBox.x).toBeCloseTo(frame.x, 0)
  expect(openingBox.width).toBeCloseTo(frame.width, 0)
  await expect(opening).toHaveCSS('font-size', '44px')
  const firstPart = await box(introductionPart(page, 0).paragraph)
  expect(firstPart.y - (openingBox.y + openingBox.height), 'space-48 from the opening line to the introduction').toBeCloseTo(48, 0)

  const sectionName = page.getByRole('heading', { level: 2, name: 'Projects' })
  for (const [index, name] of introductionNames.entries()) {
    const part = introductionPart(page, index)
    const nameBox = await box(part.name)
    const paragraph = await box(part.paragraph)

    expect(nameBox.x, `${name} names its paragraph in the margin`).toBeCloseTo(frame.x, 0)
    expect(paragraph.x, `${name}'s paragraph reads in the reading column`).toBeCloseTo(column, 0)
    expect(nameBox.y, `${name} sits on its paragraph's first line`).toBeLessThan(paragraph.y + nameBox.height)
    expect(nameBox.y + nameBox.height).toBeGreaterThan(paragraph.y)

    // Set exactly as the sections' names are, down to the colour.
    for (const property of ['font-size', 'font-weight', 'line-height', 'color']) {
      await expect(part.name).toHaveCSS(property, await sectionName.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property))
    }
  }

  for (const name of ['Projects', 'Posts', 'Experience']) {
    const heading = await box(section(page, name).getByRole('heading', { level: 2 }))
    const list = await box(section(page, name).getByRole('list'))

    expect(heading.x, `${name} names itself in the margin`).toBeCloseTo(frame.x, 0)
    expect(list.x, `${name} lists its rows in the reading column`).toBeCloseTo(column, 0)
    expect(list.x + list.width).toBeCloseTo(frame.x + frame.width, 0)
  }
})

test('folds the margin away at 768px, setting each name above its paragraph or rows', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto('/')

  const frame = await box(page.locator('main#main-content'))
  const opening = page.getByRole('heading', { level: 1 })
  await expect(opening).toHaveCSS('font-size', '28px')
  const openingBox = await box(opening)
  const firstName = await box(introductionPart(page, 0).name)
  expect(firstName.y - (openingBox.y + openingBox.height), 'space-32 from the opening line to the first name').toBeCloseTo(32, 0)

  for (const [index, name] of introductionNames.entries()) {
    const part = introductionPart(page, index)
    const nameBox = await box(part.name)
    const paragraph = await box(part.paragraph)

    expect(nameBox.x).toBeCloseTo(frame.x, 0)
    expect(paragraph.x).toBeCloseTo(frame.x, 0)
    expect(paragraph.y, `${name} sits above its paragraph`).toBeGreaterThanOrEqual(nameBox.y + nameBox.height - subpixelTolerance)
  }

  for (const name of ['Projects', 'Posts', 'Experience']) {
    const heading = await box(section(page, name).getByRole('heading', { level: 2 }))
    const list = await box(section(page, name).getByRole('list'))

    expect(heading.x).toBeCloseTo(frame.x, 0)
    expect(list.x).toBeCloseTo(frame.x, 0)
    expect(list.y).toBeGreaterThanOrEqual(heading.y + heading.height)
  }
})

/**
 * Titles wrap rather than truncate, and the date keeps to the title's first line; below
 * 600px it drops beneath the title instead. The longest post title is the case that
 * wraps at every width.
 */
for (const width of [1440, 768, 360]) {
  test(`keeps long titles whole and dates on their first line at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')

    const rows = section(page, 'Posts').getByRole('listitem')
    const longest = rows.filter({ hasText: 'Commiticons - Hashes are boring' })
    const title = await box(longest.getByRole('link'))
    const date = await box(longest.locator('time'))
    const lineHeight = await longest.getByRole('link').evaluate(link => Number.parseFloat(getComputedStyle(link).lineHeight))

    await expect(longest.getByRole('link')).toHaveText('Commiticons - Hashes are boring, Identify commits with Avatars via Actions')

    if (width < 600) {
      expect(date.y, 'the date sits under the title').toBeGreaterThanOrEqual(title.y + title.height - subpixelTolerance)
      return
    }

    if (width < 920) {
      expect(title.height, 'the title wraps rather than truncating').toBeGreaterThan(lineHeight * 1.5)
    }

    expect(date.x, 'the date sits to the right of the title').toBeGreaterThanOrEqual(title.x + title.width - subpixelTolerance)
    expect(date.y + date.height, 'the date sits on the first line').toBeLessThanOrEqual(title.y + lineHeight + subpixelTolerance)

    for (const row of await rows.all()) {
      const dateBox = await box(row.locator('time'))
      expect(dateBox.height, 'a date never wraps').toBeLessThan(lineHeight)
    }
  })
}
