import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { auditExternalDestinations, formatAuditReport } from '../../scripts/audit-external-destinations'

const destinations = [
  { href: 'https://example.com/alive', sources: ['content/pages/uses.md'] },
  { href: 'https://example.com/retired', sources: ['content/posts/i-have-a-portfolio-now.md'] },
  { href: 'https://example.com/offline', sources: ['content/pages/index.md'] },
  { href: 'mailto:connect@amorpheuz.dev', sources: ['content/data/socials.yml'] }
]

function probe(href: string): Promise<Response> {
  if (href.endsWith('/alive')) return Promise.resolve(new Response(null, { status: 200 }))
  if (href.endsWith('/retired')) return Promise.resolve(new Response(null, { status: 410, statusText: 'Gone' }))

  return Promise.reject(new Error('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND example.com') }))
}

describe('External destination audit', () => {
  it('reports what answered, what did not, and what cannot be asked', async () => {
    expect(await auditExternalDestinations(destinations, probe)).toEqual([
      { href: 'https://example.com/alive', verdict: 'reachable', detail: '200', sources: ['content/pages/uses.md'] },
      { href: 'https://example.com/offline', verdict: 'unreachable', detail: 'fetch failed: getaddrinfo ENOTFOUND example.com', sources: ['content/pages/index.md'] },
      { href: 'https://example.com/retired', verdict: 'unreachable', detail: '410 Gone', sources: ['content/posts/i-have-a-portfolio-now.md'] },
      { href: 'mailto:connect@amorpheuz.dev', verdict: 'unprobeable', detail: 'not an HTTP destination', sources: ['content/data/socials.yml'] }
    ])
  })

  // A historical service retiring is not a regression in this repository, so a failed
  // probe has to surface as review material rather than as a thrown error.
  it('never fails on a destination that did not answer', async () => {
    const reports = await auditExternalDestinations(destinations, probe)
    const report = formatAuditReport(reports)

    expect(report).toContain('2 unreachable')
    expect(report).toContain('https://example.com/retired')
    expect(report).toContain('content/posts/i-have-a-portfolio-now.md')
    expect(report).toContain('report only')
  })
})

describe('Audit boundary', () => {
  // The audit is deliberately outside every verification command: a deterministic gate
  // must not depend on hosts this repository does not control.
  it('is reachable from no verification command', async () => {
    const { scripts } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'))

    for (const [name, command] of Object.entries<string>(scripts)) {
      expect(command, name).not.toContain('audit-external-destinations')
    }
  })
})
