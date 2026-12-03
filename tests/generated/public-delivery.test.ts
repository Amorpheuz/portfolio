import { readFile, stat } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
  legacyAliases,
  publishedResumeDocuments,
  renderHeadersFile,
  renderRedirectsFile
} from '../../contracts/routes.contract'

const repositoryRoot = new URL('../../', import.meta.url)
const generatedDirectory = new URL('.output/public/', repositoryRoot)

describe('Generated public delivery contract', () => {
  it('emits the complete declared alias inventory as static asset redirects', async () => {
    const redirects = await readFile(new URL('_redirects', generatedDirectory), 'utf8')

    expect(redirects).toBe(renderRedirectsFile())
    for (const alias of legacyAliases) {
      expect(redirects, alias.from).toContain(`\n${alias.from} ${alias.to} 308\n`)
    }
  })

  it('emits the resume canonical, noindex, and error-artifact response headers', async () => {
    const headers = await readFile(new URL('_headers', generatedDirectory), 'utf8')

    expect(headers).toBe(renderHeadersFile())
  })

  // The two documents are independently authored, so generation may only copy them.
  it('publishes both Published resume sources byte for byte under their public identities', async () => {
    for (const document of publishedResumeDocuments) {
      const source = await readFile(new URL(document.source, repositoryRoot))
      const published = await readFile(new URL(document.publicPath.slice(1), generatedDirectory))

      expect(published.equals(source), document.publicPath).toBe(true)
    }

    const [pdf, markdown] = publishedResumeDocuments.map(document => document.publicPath.slice(1))
    const pdfBytes = await readFile(new URL(pdf!, generatedDirectory))
    const markdownBytes = await readFile(new URL(markdown!, generatedDirectory), 'utf8')

    expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-')
    expect(markdownBytes).toContain('# Yash Parthiv Dave')
    expect(markdownBytes).not.toContain('%PDF-')
  })

  it('keeps owner source filenames out of the generated output', async () => {
    for (const document of publishedResumeDocuments) {
      const sourceName = document.source.split('/').at(-1)!
      await expect(stat(new URL(sourceName, generatedDirectory))).rejects.toThrow()
    }
  })

  // A successful SPA fallback would mask every missing route, so the not-found
  // document must stay the styled shell Cloudflare serves with a 404 status.
  it('generates a Missing route document that is not a content route', async () => {
    const notFound = await readFile(new URL('404.html', generatedDirectory), 'utf8')

    expect(notFound).toContain('<!DOCTYPE html>')
    // Rendered at build time, so a miss reads before any script has loaded.
    expect(notFound).toMatch(/<h1[^>]*>\s*Page not found\s*<\/h1>/)
    expect(notFound).toContain('Error 404')
    expect(notFound).not.toContain('rel="canonical"')
    expect(notFound).not.toContain('property="og:')
    expect(notFound).not.toContain('name="twitter:')
  })
})
