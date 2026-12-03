import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { defineCollectionSource } from '@nuxt/content'
import { parse } from 'yaml'
import { publishedDocumentSchemas, type PublishedCollection } from './content.schema'

const frontmatterPattern = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

export function parsePublishedFrontmatter(markdown: string, collection: PublishedCollection) {
  const frontmatter = markdown.match(frontmatterPattern)?.[1]
  if (frontmatter === undefined) {
    throw new Error('Published Markdown must begin with YAML frontmatter')
  }

  return publishedDocumentSchemas[collection].parse(parse(frontmatter))
}

export function isPublishedMarkdown(markdown: string, collection: PublishedCollection): boolean {
  return !parsePublishedFrontmatter(markdown, collection).draft
}

// Drafts are removed before Nuxt Content indexes them so they cannot reach the
// content database that generation publishes as a downloadable static asset.
export function definePublishedDocumentSource(directory: PublishedCollection) {
  let sourceDirectory = ''

  const source = defineCollectionSource({
    async prepare({ rootDir }) {
      sourceDirectory = join(rootDir, 'content', directory)
    },
    async getKeys() {
      const markdownKeys = (await readdir(sourceDirectory, { recursive: true }))
        .filter(key => key.endsWith('.md'))
        .toSorted()
      const keys = (await Promise.all(markdownKeys.map(async (key) => {
        const stats = await stat(join(sourceDirectory, key))
        return stats.isFile() ? key : undefined
      }))).filter(key => key !== undefined)
      const publishedKeys = await Promise.all(keys.map(async (key) => {
        const markdown = await readFile(join(sourceDirectory, key), 'utf8')
        return isPublishedMarkdown(markdown, directory) ? key : undefined
      }))

      return publishedKeys.filter(key => key !== undefined)
    },
    getItem(key) {
      return readFile(join(sourceDirectory, key), 'utf8')
    }
  })

  source.prefix = `/${directory}`
  return source
}
