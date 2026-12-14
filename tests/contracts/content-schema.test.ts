import { readFile, readdir } from 'node:fs/promises'
import { check, validate } from 'chavi-viz'
import type { KeymapInput, Layout } from 'chavi-viz'
import { describe, expect, it } from 'vitest'
import { frontmatterOf } from '../../lib/content.corpus'
import { generalPageSchema, keyboardSchema, portfolioDataSchema, postSchema, projectSchema } from '../../lib/content.schema'

describe('General page authoring contract', () => {
  it('requires factual metadata and rejects unknown frontmatter', () => {
    expect(() => generalPageSchema.parse({
      title: 'About Yash Dave',
      description: 'Biography, experience, volunteering, and education for Yash Dave.'
    })).not.toThrow()

    expect(() => generalPageSchema.parse({
      title: 'About Yash Dave',
      description: 'Biography, experience, volunteering, and education for Yash Dave.',
      invented: true
    })).toThrow()

    expect(() => generalPageSchema.parse({
      title: 'About Yash Dave'
    })).toThrow()
  })
})

describe('Keyboard page authoring contract', () => {
  const keyboard = {
    title: 'A keyboard',
    description: 'What it is.',
    specs: [{ label: 'Layout', value: '65%', note: '68 keys' }],
    layerNotes: ['Letters', 'Media']
  }

  it('requires its specs and a note for each of its two Layers', () => {
    expect(() => keyboardSchema.parse(keyboard)).not.toThrow()
    expect(() => keyboardSchema.parse({ ...keyboard, invented: true })).toThrow()
    expect(() => keyboardSchema.parse({ ...keyboard, specs: [] })).toThrow()
    expect(() => keyboardSchema.parse({ ...keyboard, specs: [{ ...keyboard.specs[0], href: 'http://example.com' }] })).toThrow()
    expect(() => keyboardSchema.parse({ ...keyboard, layerNotes: ['Letters'] })).toThrow()
  })

  it('has a layout and a matching keymap beside every keyboard, with a note for each Layer', async () => {
    const directory = new URL('../../content/keyboards/', import.meta.url)
    const names = (await readdir(directory)).filter(file => file.endsWith('.md')).map(file => file.slice(0, -3))
    expect(names).not.toHaveLength(0)

    for (const name of names) {
      const read = (extension: string) => readFile(new URL(`${name}.${extension}`, directory), 'utf8')
      const { layerNotes } = keyboardSchema.parse(frontmatterOf(await read('md')))
      const layout = validate(JSON.parse(await read('layout.json')))
      const keymap = validate(JSON.parse(await read('keymap.json')))

      if (!layout.ok || !keymap.ok) {
        throw new Error(`${name}: ${JSON.stringify([layout, keymap])}`)
      }

      const joined = check(layout.value as Layout, keymap.value as KeymapInput)
      expect(joined, name).toMatchObject({ ok: true })
      expect((keymap.value as KeymapInput).layers, name).toHaveLength(layerNotes.length)
    }
  })
})

describe('Portfolio structured-data authoring contract', () => {
  it('accepts focused records and rejects unknown nested fields', () => {
    expect(() => portfolioDataSchema.parse({
      kind: 'navigation',
      items: [
        { label: 'Projects', to: '/projects' },
        { label: 'Posts', to: '/posts' },
        { label: 'About', to: '/about' },
        { label: 'Uses', to: '/uses' }
      ]
    })).not.toThrow()

    expect(() => portfolioDataSchema.parse({
      kind: 'navigation',
      items: [{ label: 'Projects', to: '/projects', position: 1 }]
    })).toThrow()
  })

  // The site record carries the discovery identity, so a malformed profile list or
  // creator handle must fail before generation. It no longer describes a Social preview
  // fallback: every canonical route carries a Social card of its own, drawn from the
  // page rather than from the record, so a record still declaring one is rejected too.
  it('requires the complete site discovery identity', () => {
    const site = {
      kind: 'site',
      name: 'Yash Dave',
      description: 'Portfolio, projects, and technical writing by Yash Dave, a software engineer.',
      owner: 'Yash Dave',
      url: 'https://amorpheuz.dev',
      language: 'en',
      creatorHandle: '@Amorpheuz',
      profiles: [
        'https://github.com/Amorpheuz',
        'https://www.linkedin.com/in/Amorpheuz/',
        'https://x.com/Amorpheuz',
        'https://dev.to/amorpheuz'
      ]
    }

    expect(() => portfolioDataSchema.parse(site)).not.toThrow()
    expect(() => portfolioDataSchema.parse({ ...site, creatorHandle: 'Amorpheuz' })).toThrow()
    expect(() => portfolioDataSchema.parse({ ...site, profiles: site.profiles.slice(1) })).toThrow()
    expect(() => portfolioDataSchema.parse({ ...site, profiles: [...site.profiles, 'https://example.com/'] })).toThrow()
    // The retired fallback, which the record must no longer be allowed to declare.
    expect(() => portfolioDataSchema.parse({ ...site, socialPreview: { src: '/images/social-preview.png' } })).toThrow()
  })
})

const validProject = {
  title: 'Furmiliar',
  description: 'A Vue.js app built using Nuxt.js that allows users to search and learn more about various cat breeds.',
  slug: 'furmiliar',
  publishedAt: '2021-05-17',
  tags: ['Vue.js', 'NuxtJS', 'TailwindCSS'],
  image: '/images/projects/furmiliar/furmiliar-general.png',
  imageAlt: 'View of Searching for cat breeds'
}

const validPost = {
  title: 'Adding the DEV badge to github.dev starter website',
  description: 'A tutorial for adding a DEV profile badge to a GitHub personal website.',
  slug: 'adding-dev-badge-to-github-starter',
  publishedAt: '2019-10-12',
  tags: ['jekyll', 'beginner', 'webdev', 'tutorial'],
  image: '/images/imported/posts/adding-dev-badge/dev-badge.png',
  imageAlt: 'How the logo looks on my site'
}

// Projects and posts are separate Route namespaces sharing one authoring contract.
describe.each([
  ['project', projectSchema, validProject, 'Furmiliar Project'],
  ['post', postSchema, validPost, 'Adding DEV Badge']
])('%s authoring contract', (_namespace, schema, validDocument, malformedSlug) => {
  it('requires Canonical metadata and defaults documents to published', () => {
    expect(schema.parse(validDocument)).toEqual({
      ...validDocument,
      draft: false
    })
  })

  it('rejects unknown fields, malformed slugs and non-calendar publication dates', () => {
    expect(() => schema.parse({ ...validDocument, featured: true })).toThrow()
    expect(() => schema.parse({ ...validDocument, slug: malformedSlug })).toThrow()
    expect(() => schema.parse({ ...validDocument, publishedAt: '2019-02-29' })).toThrow()
  })

  it('requires alternative text whenever an image is present', () => {
    const { imageAlt: _imageAlt, ...documentWithoutImageAlt } = validDocument

    expect(() => schema.parse(documentWithoutImageAlt)).toThrow()
    expect(() => schema.parse({
      ...documentWithoutImageAlt,
      image: undefined
    })).not.toThrow()
  })
})

// The margin links a project to where its code and, if it has one, its running site
// live, so each is an address a reader can follow off the site as it stands.
describe('Project authoring contract', () => {
  it('accepts an optional source and live site, each an https address', () => {
    expect(projectSchema.parse({
      ...validProject,
      sourceUrl: 'https://github.com/Amorpheuz/fur-miliar',
      liveUrl: 'https://furmiliar.amorpheuz.dev/'
    })).toMatchObject({
      sourceUrl: 'https://github.com/Amorpheuz/fur-miliar',
      liveUrl: 'https://furmiliar.amorpheuz.dev/'
    })

    expect(() => projectSchema.parse({ ...validProject, sourceUrl: 'github.com/Amorpheuz/fur-miliar' })).toThrow()
    expect(() => projectSchema.parse({ ...validProject, sourceUrl: 'http://github.com/Amorpheuz/fur-miliar' })).toThrow()
    expect(() => projectSchema.parse({ ...validProject, liveUrl: '/projects/furmiliar' })).toThrow()
  })

  it('keeps them off posts, which have neither', () => {
    expect(() => postSchema.parse({ ...validPost, sourceUrl: 'https://github.com/Amorpheuz/fur-miliar' })).toThrow()
    expect(() => postSchema.parse({ ...validPost, liveUrl: 'https://furmiliar.amorpheuz.dev/' })).toThrow()
  })
})

describe('Post authoring contract', () => {
  it('accepts an optional modification date', () => {
    expect(postSchema.parse({
      ...validPost,
      updatedAt: '2019-10-13'
    }).updatedAt).toBe('2019-10-13')

    expect(() => postSchema.parse({ ...validPost, updatedAt: '2019-02-29' })).toThrow()
  })
})
