import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { definePublishedDocumentSource, isPublishedMarkdown, parsePublishedFrontmatter } from '../../lib/content.sources'

const validPost = `
title: Draft fixture
description: A post used to verify the publication source contract.
slug: draft-fixture
publishedAt: 2026-08-18
tags:
  - test
`

describe('Published document source', () => {
  it('validates documents through the strict contract before selecting publication', () => {
    expect(isPublishedMarkdown(`---${validPost}draft: false
---
`, 'posts')).toBe(true)
    expect(isPublishedMarkdown(`---${validPost}draft: TRUE
---
`, 'posts')).toBe(false)
    expect(isPublishedMarkdown(`---${validPost}draft: !!bool true
---
`, 'posts')).toBe(false)

    expect(() => parsePublishedFrontmatter(`---${validPost}draft: true
invented: value
---
`, 'posts')).toThrow()
  })

  it('does not treat body text as frontmatter', () => {
    expect(isPublishedMarkdown(`---${validPost}---

draft: true
`, 'posts')).toBe(true)
  })

  it('requires frontmatter', () => {
    expect(() => parsePublishedFrontmatter('No frontmatter.', 'posts')).toThrow()
  })

  // Each Route namespace validates against its own contract, so a field only projects
  // carry is accepted in the one and refused in the other.
  it('holds each collection to its own contract', () => {
    const withSource = `---${validPost}sourceUrl: https://github.com/Amorpheuz/fur-miliar
---
`

    expect(isPublishedMarkdown(withSource, 'projects')).toBe(true)
    expect(() => isPublishedMarkdown(withSource, 'posts')).toThrow()
  })

  it('enumerates only published Markdown files', async () => {
    const rootDir = await mkdtemp(join(tmpdir(), 'portfolio-post-source-'))

    try {
      const postsDirectory = join(rootDir, 'content/posts')
      await mkdir(join(postsDirectory, 'looks-like-a-file.md'), { recursive: true })
      await writeFile(join(postsDirectory, 'published.md'), `---${validPost}---\n`)
      await writeFile(join(postsDirectory, 'draft.md'), `---${validPost}draft: true\n---\n`)
      const source = definePublishedDocumentSource('posts')

      await source.prepare?.({ rootDir })

      expect(await source.getKeys?.()).toEqual(['published.md'])
    } finally {
      await rm(rootDir, { recursive: true, force: true })
    }
  })
})
