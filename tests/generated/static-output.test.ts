import { readFile, readdir, stat } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { imageVariantDirectory } from '../../contracts/image-delivery.contract'
import { deindexedArtifacts, siteLanguage } from '../../contracts/routes.contract'
import { generatedDirectory, generatedDocuments, generatedFiles } from '../support/generated-tree'
import { documentTitle, expectedTitleOf } from '../support/page-metadata'

const repositoryRoot = new URL('../../', import.meta.url)
const mediaExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.avif', '.pdf', '.woff', '.woff2']

// Drafts must not reach public output in any readable form, including the compressed
// content database the browser can download, so every served text artifact is searched.
async function findGeneratedFilesContaining(text: string): Promise<string[]> {
  const searchable = (await generatedFiles())
    .filter(path => !mediaExtensions.some(extension => path.endsWith(extension)))

  const matches = await Promise.all(searchable.map(async (path) => {
    const bytes = await readFile(new URL(path, generatedDirectory))
    const decompressed = tryDecompressBase64Gzip(bytes)
    const found = bytes.toString('utf8').includes(text) || decompressed.includes(text)

    return found ? path : undefined
  }))

  return matches.filter(match => match !== undefined).toSorted()
}

function tryDecompressBase64Gzip(bytes: Buffer): string {
  try {
    return gunzipSync(Buffer.from(bytes.toString('utf8'), 'base64')).toString('utf8')
  } catch {
    return ''
  }
}

// The title contract itself is asserted once, in `tests/support/page-metadata.ts`;
// each route names only its file, identity, and a body fact that proves it prerendered.
const routes = [
  { file: 'index.html', route: '/', canonical: 'https://amorpheuz.dev/', content: 'Yash Dave' },
  { file: 'about.html', route: '/about', canonical: 'https://amorpheuz.dev/about', content: 'About me' },
  { file: 'uses.html', route: '/uses', canonical: 'https://amorpheuz.dev/uses', content: 'Uses' },
  { file: 'uses/eave65.html', route: '/uses/eave65', canonical: 'https://amorpheuz.dev/uses/eave65', content: 'What Fn adds' },
  { file: 'projects.html', route: '/projects', canonical: 'https://amorpheuz.dev/projects', content: 'Furmiliar' },
  { file: 'posts.html', route: '/posts', canonical: 'https://amorpheuz.dev/posts', content: 'Commiticons - Hashes are boring, Identify commits with Avatars via Actions' }
]

describe('Generated site', () => {
  it.each(routes)('contains prerendered, canonical HTML for $canonical', async (route) => {
    const html = await readFile(new URL(route.file, generatedDirectory), 'utf8')

    expect(html).toContain('<!DOCTYPE html>')
    expect(documentTitle(html)).toBe(expectedTitleOf(route.route))
    expect(html).toContain(`rel="canonical" href="${route.canonical}"`)
    expect(html).toContain(route.content)
  })

  it('contains the generated 404 document', async () => {
    const notFoundStats = await stat(new URL('404.html', generatedDirectory))
    expect(notFoundStats.isFile()).toBe(true)
  })

  // Every generated document, not only the prerendered routes: `404.html` renders
  // `error.vue` rather than `app.vue`, and `200.html` carries no application head at
  // all, so both once reached a reader with no document language. Each Deindexed
  // artifact is named rather than counted, because a build that stopped emitting one
  // would otherwise satisfy this by generating fewer documents. The value is the
  // authored one, so a document declaring a language nothing authored fails here too.
  it('declares the authored document language on every generated document', async () => {
    const documents = await generatedDocuments()
    const generatedNames = documents.map(path => path.split('/').at(-1)!)

    for (const artifact of deindexedArtifacts.filter(path => path.endsWith('.html'))) {
      expect(generatedNames, artifact).toContain(artifact.slice(1))
    }

    for (const path of documents) {
      const html = await readFile(new URL(path, generatedDirectory), 'utf8')
      const openingTags = [...html.matchAll(/<html[^>]*>/g)].map(([tag]) => tag)

      expect(openingTags, path).toHaveLength(1)
      expect([...openingTags[0]!.matchAll(/lang="([^"]*)"/g)].map(([, value]) => value), path)
        .toEqual([siteLanguage])
    }
  })

  /**
   * The design carries About on its type, so the portrait is not rendered anywhere. The
   * source file stays committed and published — it is still the owner's photograph, and
   * nothing about this design decides that it never returns — but no page renders it,
   * so the delivery encodes nothing for it either: variants are built for the pictures
   * a body renders, not for every file under `images/`.
   */
  it('renders no portrait on About, and delivers no variant of one', async () => {
    const aboutHtml = await readFile(new URL('about.html', generatedDirectory), 'utf8')
    const sourcePortrait = await stat(new URL('images/yash_512.jpg', generatedDirectory))
    const variants = (await generatedFiles()).filter(path => path.startsWith(`${imageVariantDirectory}/`))

    expect(aboutHtml).not.toContain('yash_512.jpg')
    expect(variants.filter(path => path.includes('yash_512'))).toEqual([])
    expect(sourcePortrait.isFile()).toBe(true)
  })

  it('preserves the curated About record order', async () => {
    const aboutHtml = await readFile(new URL('about.html', generatedDirectory), 'utf8')

    expect(aboutHtml.indexOf('DeepSource')).toBeLessThan(aboutHtml.indexOf('Bitpod'))
    expect(aboutHtml.indexOf('Bitpod')).toBeLessThan(aboutHtml.indexOf('Gateway NINtec Pvt. Ltd.'))
    expect(aboutHtml.indexOf('SICSR ACM Student Chapter')).toBeLessThan(aboutHtml.indexOf('Facebook Developer Circles'))
    expect(aboutHtml.indexOf('Masters in Computer Science')).toBeLessThan(aboutHtml.indexOf('Bachelor of Computer Applications'))
  })

  /**
   * The profile's technologies are published on About and nowhere else, in the order the
   * owner curated rather than in one a build chose: the frameworks before the languages
   * they are written in, and SQL Server before MySQL.
   */
  it('publishes the profile technologies on About in their curated order', async () => {
    const aboutHtml = await readFile(new URL('about.html', generatedDirectory), 'utf8')

    expect(aboutHtml).toContain('Vue.js, NuxtJS, TailwindCSS')
    expect(aboutHtml.indexOf('Vue.js')).toBeLessThan(aboutHtml.indexOf('NuxtJS'))
    expect(aboutHtml.indexOf('NuxtJS')).toBeLessThan(aboutHtml.indexOf('TailwindCSS'))
    expect(aboutHtml.indexOf('SQL Server')).toBeLessThan(aboutHtml.indexOf('MySQL'))
  })

  it('exposes collection counts in the Projects and Posts interfaces', async () => {
    const projectsHtml = await readFile(new URL('projects.html', generatedDirectory), 'utf8')
    const postsHtml = await readFile(new URL('posts.html', generatedDirectory), 'utf8')

    expect(projectsHtml).toContain('9 projects')
    expect(postsHtml).toContain('7 posts')
  })

  it('publishes all seven nondraft posts in deterministic order', async () => {
    const postsHtml = await readFile(new URL('posts.html', generatedDirectory), 'utf8')
    const expectedTitles = [
      'Commiticons - Hashes are boring, Identify commits with Avatars via Actions',
      'WSL2 - Setup DEV.to with Linux but on Windows!',
      'I have a Portfolio now',
      'Dev Diary - Hacktoberfest 2019, Week 2 &amp; 3 - Refactors and Bug Fixes!',
      'Adding the DEV badge to github.dev starter website',
      'Dev Diary - Hacktoberfest 2019, Week 1 - Regex &amp; Ruby',
      'Setting up Dev.to on Manjaro Linux for Hacktoberfest'
    ]

    for (const [index, title] of expectedTitles.entries()) {
      expect(postsHtml, title).toContain(title)

      if (index > 0) {
        expect(postsHtml.indexOf(expectedTitles[index - 1]!)).toBeLessThan(postsHtml.indexOf(title))
      }
    }
  })

  // Home lists at most seven, and the corpus publishes exactly seven, so every post
  // appears and no "All posts" link follows the list.
  it('shows all seven posts of that same result on Home, with nothing more to link to', async () => {
    const homeHtml = await readFile(new URL('index.html', generatedDirectory), 'utf8')
    const selectedTitles = [
      'Commiticons - Hashes are boring, Identify commits with Avatars via Actions',
      'WSL2 - Setup DEV.to with Linux but on Windows!',
      'I have a Portfolio now',
      'Dev Diary - Hacktoberfest 2019, Week 2 &amp; 3 - Refactors and Bug Fixes!',
      'Adding the DEV badge to github.dev starter website',
      'Dev Diary - Hacktoberfest 2019, Week 1 - Regex &amp; Ruby',
      'Setting up Dev.to on Manjaro Linux for Hacktoberfest'
    ]

    for (const [index, title] of selectedTitles.entries()) {
      expect(homeHtml, title).toContain(title)

      if (index > 0) {
        expect(homeHtml.indexOf(selectedTitles[index - 1]!)).toBeLessThan(homeHtml.indexOf(title))
      }
    }

    expect(homeHtml).not.toContain('All posts')
  })

  it('prerenders all seven Canonical post details with BlogPosting data', async () => {
    const details = [
      ['setting-up-dev-on-manjaro-linux-for-hacktoberfest', '2019-09-30'],
      ['dev-notes-hacktoberfest-week-1', '2019-10-07'],
      ['adding-dev-badge-to-github-starter', '2019-10-12'],
      ['dev-notes-hacktoberfest-week-2-3', '2019-10-20'],
      ['i-have-a-portfolio-now', '2020-05-31'],
      ['wsl2-setup-dev-to-with-linux-but-on-windows', '2020-06-17'],
      ['commiticons-identify-commits-with-avatars-via-actions', '2020-08-21']
    ] as const

    for (const [slug, publishedAt] of details) {
      const html = await readFile(new URL(`posts/${slug}.html`, generatedDirectory), 'utf8')
      expect(documentTitle(html), slug).toBe(expectedTitleOf(`/posts/${slug}`))
      expect(html).toContain(`rel="canonical" href="https://amorpheuz.dev/posts/${slug}"`)
      expect(html).toContain('Back to Posts')
      expect(html).toContain('property="og:type" content="article"')
      expect(html).toContain('property="article:published_time"')
      expect(html).toContain('"@type":"BlogPosting"')
      expect(html).toContain(`"datePublished":"${publishedAt}"`)
      expect(html).toContain(`"url":"https://amorpheuz.dev/posts/${slug}"`)
    }
  })

  it('generates no unexpected or draft post details', async () => {
    const files = await readdir(new URL('posts/', generatedDirectory))
    const draftSource = await readFile(new URL('../../content/posts/draft-output-probe.md', import.meta.url), 'utf8')
    const leaks = await findGeneratedFilesContaining('Draft output probe')

    expect(draftSource).toContain('draft: true')
    expect(leaks).toEqual([])
    expect(files.filter(file => file.endsWith('.html')).toSorted()).toEqual([
      'adding-dev-badge-to-github-starter.html',
      'commiticons-identify-commits-with-avatars-via-actions.html',
      'dev-notes-hacktoberfest-week-1.html',
      'dev-notes-hacktoberfest-week-2-3.html',
      'i-have-a-portfolio-now.html',
      'setting-up-dev-on-manjaro-linux-for-hacktoberfest.html',
      'wsl2-setup-dev-to-with-linux-but-on-windows.html'
    ])
  })

  it('preserves literal technical content, source links, and localized post media', async () => {
    const manjaroHtml = await readFile(new URL('posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest.html', generatedDirectory), 'utf8')
    const weekOneHtml = await readFile(new URL('posts/dev-notes-hacktoberfest-week-1.html', generatedDirectory), 'utf8')
    const badgeHtml = await readFile(new URL('posts/adding-dev-badge-to-github-starter.html', generatedDirectory), 'utf8')

    expect(manjaroHtml).toContain('export PATH=&quot;&lt;paths&gt;:$PATH&quot;')
    expect(manjaroHtml).toContain('/images/imported/posts/manjaro/personal-requirements.gif')
    expect(manjaroHtml).toContain('/images/imported/posts/manjaro/almost-done.gif')
    expect(manjaroHtml).toContain('/images/imported/posts/manjaro/amazing.gif')
    expect(manjaroHtml).not.toContain('media.giphy.com')
    expect(weekOneHtml).toContain('/^(http(s*):\\/\\/)/m')
    expect(weekOneHtml).toContain('href="https://github.com/thepracticaldev/dev.to/pull/4155"')
    expect(badgeHtml).toContain('profile_url_prefix')
    expect(badgeHtml).toContain('https://dev.to/')
    expect(badgeHtml).toContain('/images/imported/posts/adding-dev-badge/dev-badge.png')
    expect(badgeHtml).not.toContain('thepracticaldev.s3.amazonaws.com')
  })

  it('carries the real WSL2 modification date and omits it from posts without one', async () => {
    const wsl2Html = await readFile(new URL('posts/wsl2-setup-dev-to-with-linux-but-on-windows.html', generatedDirectory), 'utf8')
    const unmodified = [
      'posts/i-have-a-portfolio-now.html',
      'posts/commiticons-identify-commits-with-avatars-via-actions.html',
      'posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest.html'
    ]

    expect(wsl2Html).toContain('property="article:modified_time" content="2020-06-18"')
    expect(wsl2Html).toContain('"dateModified":"2020-06-18"')
    expect(wsl2Html).toMatch(/Updated <time datetime="2020-06-18"[^>]*>18 June 2020<\/time>/)

    for (const file of unmodified) {
      const html = await readFile(new URL(file, generatedDirectory), 'utf8')
      expect(html, file).not.toContain('article:modified_time')
      expect(html, file).not.toContain('dateModified')
    }
  })

  it('preserves literal 2020 technical content and localized announcement media', async () => {
    const announcementHtml = await readFile(new URL('posts/i-have-a-portfolio-now.html', generatedDirectory), 'utf8')
    const wsl2Html = await readFile(new URL('posts/wsl2-setup-dev-to-with-linux-but-on-windows.html', generatedDirectory), 'utf8')
    const commiticonsHtml = await readFile(new URL('posts/commiticons-identify-commits-with-avatars-via-actions.html', generatedDirectory), 'utf8')

    expect(announcementHtml).toContain('/images/imported/posts/portfolio-announcement/excited.gif')
    expect(announcementHtml).toContain('/images/imported/posts/portfolio-announcement/long-list.gif')
    expect(announcementHtml).not.toContain('media.giphy.com')
    expect(announcementHtml).toContain('href="https://gatsby-theme-terminal.netlify.app/"')

    expect(wsl2Html).toContain('postgresql://USERNAME:PASSWORD@localhost')
    expect(wsl2Html).toContain('elasticsearch-oss-7.5.2-linux-x86_64.tar.gz.sha512')
    expect(wsl2Html.match(/<kbd\b/g)).toHaveLength(2)

    expect(commiticonsHtml).toContain('secrets.GITHUB_TOKEN')
    expect(commiticonsHtml).toContain('::set-env name=DAD_JOKE::')
  })

  // The article and the project deliberately overlap in the source corpus, so faithful
  // migration keeps both documents with their own authored text.
  it('keeps the Commiticons post and project as separate documents', async () => {
    const postHtml = await readFile(new URL('posts/commiticons-identify-commits-with-avatars-via-actions.html', generatedDirectory), 'utf8')
    const projectHtml = await readFile(new URL('projects/commiticons.html', generatedDirectory), 'utf8')

    expect(postHtml).toContain('It&#39;s a fine morning, the birds are chirping outside your window.')
    expect(postHtml).toContain('rel="canonical" href="https://amorpheuz.dev/posts/commiticons-identify-commits-with-avatars-via-actions"')
    expect(postHtml).toContain('"@type":"BlogPosting"')

    expect(projectHtml).toContain('A submission for the')
    expect(projectHtml).toContain('rel="canonical" href="https://amorpheuz.dev/projects/commiticons"')
    expect(projectHtml).toContain('"@type":"CreativeWork"')
  })

  // The Migration manifest is the completeness boundary, so generation is checked
  // against it rather than against a second hand-maintained route list.
  it('generates public output for every Canonical URL in the Migration manifest', async () => {
    const manifest = JSON.parse(await readFile(new URL('migration/manifest.json', repositoryRoot), 'utf8'))

    expect(manifest.canonicalRoutes).toHaveLength(22)

    for (const route of manifest.canonicalRoutes) {
      const file = route === '/' ? 'index.html' : `${route.slice(1)}.html`
      const generated = await stat(new URL(file, generatedDirectory))

      expect(generated.isFile(), route).toBe(true)
      expect(await readFile(new URL(file, generatedDirectory), 'utf8'), route)
        .toContain(`rel="canonical" href="https://amorpheuz.dev${route === '/' ? '/' : route}"`)
    }
  })

  it('publishes every project in deterministic order and lists the newest seven on Home', async () => {
    const projectsHtml = await readFile(new URL('projects.html', generatedDirectory), 'utf8')
    const homeHtml = await readFile(new URL('index.html', generatedDirectory), 'utf8')
    // Ordered by link rather than by title, because a title as short as `cot` or `pin`
    // also turns up inside other words on the page.
    const expectedOrder = [
      'chavi-viz',
      'cot',
      'pin',
      'furmiliar',
      'commiticons',
      'onion-rooting',
      'gadget-cms',
      'admission-system',
      'intelligent-donor'
    ].map(slug => `href="/projects/${slug}"`)

    for (const [index, link] of expectedOrder.entries()) {
      expect(projectsHtml, link).toContain(link)

      if (index > 0) {
        expect(projectsHtml.indexOf(expectedOrder[index - 1]!), link).toBeLessThan(projectsHtml.indexOf(link))
      }
    }

    // Nine is past Home's seven, so the two oldest drop off and "All projects" follows.
    const onHome = expectedOrder.slice(0, 7)

    for (const [index, link] of onHome.entries()) {
      expect(homeHtml, link).toContain(link)

      if (index > 0) {
        expect(homeHtml.indexOf(onHome[index - 1]!), link).toBeLessThan(homeHtml.indexOf(link))
      }
    }

    for (const link of expectedOrder.slice(7)) {
      expect(homeHtml, link).not.toContain(link)
    }

    expect(homeHtml).toContain('All projects')
  })

  it('prerenders the nine Canonical project details', async () => {
    const slugs = [
      'chavi-viz',
      'cot',
      'pin',
      'furmiliar',
      'commiticons',
      'onion-rooting',
      'gadget-cms',
      'admission-system',
      'intelligent-donor'
    ]

    for (const slug of slugs) {
      const html = await readFile(new URL(`projects/${slug}.html`, generatedDirectory), 'utf8')
      expect(documentTitle(html), slug).toBe(expectedTitleOf(`/projects/${slug}`))
      expect(html).toContain(`rel="canonical" href="https://amorpheuz.dev/projects/${slug}"`)
      expect(html).toContain('Back to Projects')
      expect(html).toContain('"@type":"CreativeWork"')
      expect(html).toContain(`"url":"https://amorpheuz.dev/projects/${slug}"`)
    }
  })

  it('generates no unexpected or draft project details', async () => {
    const files = await readdir(new URL('projects/', generatedDirectory))

    expect(files.filter(file => file.endsWith('.html')).toSorted()).toEqual([
      'admission-system.html',
      'chavi-viz.html',
      'commiticons.html',
      'cot.html',
      'furmiliar.html',
      'gadget-cms.html',
      'intelligent-donor.html',
      'onion-rooting.html',
      'pin.html'
    ])
  })

  it('localizes Commiticons media and preserves GitHub Actions expressions literally', async () => {
    const html = await readFile(new URL('projects/commiticons.html', generatedDirectory), 'utf8')

    expect(html).toContain('/images/imported/commiticons/commiticons-demo.gif')
    expect(html).not.toContain('https://i.imgur.com/eXBR3hs.gif')
    expect(html).toContain('secrets.GITHUB_TOKEN')
    expect(html).toContain('Commiticons Demo')
  })

  /*
   * What each route's Social card says is the discovery contract's concern. What
   * matters here is the other half: authored media keeps reaching the document that
   * carries it now that it no longer reaches the social metadata, and a project that
   * authored none still publishes a document with no picture invented for it.
   */
  it('renders authored project media in the document, and none where a project has none', async () => {
    const furmiliarHtml = await readFile(new URL('projects/furmiliar.html', generatedDirectory), 'utf8')
    const onionHtml = await readFile(new URL('projects/onion-rooting.html', generatedDirectory), 'utf8')

    // The picture itself, in the document body, rather than a path that a JSON-LD node
    // or a meta tag elsewhere in the file would also satisfy.
    expect(furmiliarHtml).toMatch(/<img[^>]+src="\/images\/projects\/furmiliar\/furmiliar-general\.png"/)
    expect(furmiliarHtml).toMatch(/<img[^>]+alt="View of Searching for cat breeds"/)
    expect(onionHtml).not.toContain('<img')
  })

  it('preserves the original Uses attribution URL exactly', async () => {
    const usesHtml = await readFile(new URL('uses.html', generatedDirectory), 'utf8')

    expect(usesHtml).toContain('href="https://twitter.com/wesbos"')
  })
})
