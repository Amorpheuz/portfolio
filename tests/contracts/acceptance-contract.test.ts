import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  acceptanceReportPath,
  auditAcceptanceReport,
  candidateFields,
  decisionSectionHeading,
  exceptionFields,
  exceptionsSectionHeading,
  nonWaivableCategories,
  parseAcceptanceReport,
  reviewSections,
  reviewWidths,
  spotCheckBrowsers,
  spotCheckSurfaces,
  unrecorded
} from '../../contracts/acceptance.contract'
import { digestGeneratedOutput } from '../../scripts/generated-output-digest'
import { canonicalRoutes, publishedResumeDocuments } from '../../contracts/routes.contract'
import { evidenceViewports } from '../support/page-architectures'

/**
 * The Acceptance report is the one part of the migration contract a machine cannot
 * produce, so what the gate can hold it to is its shape: every section present, every
 * page listed, every exception complete and permitted, and — once the owner approves —
 * nothing left unrecorded or unticked.
 *
 * The report is expected to be unfinished for most of its life. These checks are written
 * so that an unfinished report passes and a hollow approval does not.
 */

const repositoryRoot = new URL('../../', import.meta.url)

const report = await readFile(new URL(acceptanceReportPath, repositoryRoot), 'utf8')

/**
 * The report as it would read once a review is genuinely complete. Every value has the
 * shape its field carries, because a recorded value is checked for one.
 */
const recordedValues: Record<string, string> = {
  'Candidate commit': '3d5c1731ece1a382cffd2051eec800462f6c31c6',
  'Immutable preview URL': 'https://abc123-amorpheuz-portfolio.workers.dev',
  'Generated-output digest': `sha256:${'a'.repeat(64)}`,
  'Complete gate run': 'https://github.com/Amorpheuz/portfolio-v2/actions/runs/1',
  'Browser verification evidence': 'https://github.com/Amorpheuz/portfolio-v2/actions/runs/1#artifacts',
  'External-link availability report': 'https://github.com/Amorpheuz/portfolio-v2/actions/runs/1#external',
  'Owner': 'Yash Dave',
  'Date': '2026-08-24'
}

/**
 * The committed report with every recordable field back at `unrecorded`. The checks below
 * build their cases by filling those fields in, so they start from this rather than from
 * whatever the owner has recorded so far.
 */
const blankReport = Object.keys(recordedValues).reduce(
  (blank, field) => blank.replace(new RegExp(`^- \\*\\*${field}:\\*\\* .+$`, 'm'), `- **${field}:** ${unrecorded}`),
  report
)

function completedReport(source = blankReport): string {
  let completed = source.replaceAll('- [ ]', '- [x]').replace('- **Decision:** pending', '- **Decision:** approved')

  for (const [field, value] of Object.entries(recordedValues)) {
    completed = completed.replace(`- **${field}:** ${unrecorded}`, `- **${field}:** ${value}`)
  }

  return completed
}

/** Appends one exception, which is how a reviewer adds theirs. */
function withException(source: string, fields: Record<string, string>): string {
  const record = ['### A historical external service retired', '']

  for (const [label, value] of Object.entries(fields)) {
    record.push(`- **${label}:** ${value}`)
  }

  return source.replace(`## ${decisionSectionHeading}`, `${record.join('\n')}\n\n## ${decisionSectionHeading}`)
}

const wellFormedException: Record<string, string> = {
  'Failed check': 'The external availability report could not reach a linked service',
  'Affected resource': 'A retired third-party demo host',
  'Reason': 'The service was shut down after the document was published',
  'Impact': 'One outbound link in one post no longer resolves',
  'Owner approval': 'Approved by the portfolio owner on review',
  'Follow-up': 'Revisit the link during the later editorial refresh'
}

describe('The committed Acceptance report', () => {
  it('satisfies the acceptance contract as committed', () => {
    expect(auditAcceptanceReport(report)).toEqual([])
  })

  // The owner chose 32b5f5d as the Cutover candidate on 2026-10-20, recorded its fields,
  // performed every review, and approved it the same day.
  it('records the candidate the owner chose and approved', () => {
    const parsed = parseAcceptanceReport(report)

    expect(parsed.decision).toEqual({ Decision: 'approved', Owner: 'Yash Dave', Date: '2026-10-20' })
    expect(parsed.candidate['Candidate commit']).toBe('32b5f5d4abf34c982e1fb826b6ea4c1a2788c8a5')

    for (const field of candidateFields) {
      expect(parsed.candidate[field], field).not.toBe(unrecorded)
    }
  })

  it('carries the standing owner-approved exception for the addressable generated shells', () => {
    const parsed = parseAcceptanceReport(report)
    const resources = parsed.exceptions.flatMap(exception => exception.fields['Affected resource'] ?? [])

    expect(parsed.exceptions.length).toBeGreaterThan(0)
    expect(resources.join(' ')).toContain('/404.html')
    expect(resources.join(' ')).toContain('/200.html')
  })

  it('would pass its own contract once every review is complete and the owner approves', () => {
    expect(auditAcceptanceReport(completedReport())).toEqual([])
  })
})

describe('Report structure', () => {
  it('reviews every Canonical URL, one page at a time', () => {
    const parityItems = reviewSections.find(section => section.heading === 'Page parity review')!.items

    expect(parityItems).toEqual(canonicalRoutes.map(route => `\`${route}\``))
    expect(parityItems).toHaveLength(20)
  })

  it('spot-checks every named surface in each manual engine, and leaves Chromium to the gate', () => {
    const spotCheck = reviewSections.find(section => section.heading === 'Browser spot-check')!.items

    expect(spotCheck).toHaveLength(spotCheckBrowsers.length * spotCheckSurfaces.length)
    expect(spotCheck).toContain('Firefox - The Missing route')
    expect(spotCheck).toContain('Safari - A Collection index')
    expect(spotCheck.join(' ')).not.toContain('Chromium')
  })

  it('reviews both Published resume documents', () => {
    const resumeItems = reviewSections.find(section => section.heading === 'Published resume review')!.items

    expect(resumeItems).toEqual(publishedResumeDocuments.map(document => `\`${document.publicPath}\``))
  })

  // The report asks a human to visit the widths the automated gate photographs, so the
  // two lists are the same agreement written in two places.
  it('reviews the widths the browser gate already treats as the agreed set', () => {
    expect([...reviewWidths]).toEqual(evidenceViewports.map(viewport => viewport.width))
  })

  it('refuses a report that has lost a required section', () => {
    const withoutDecision = report.replace(`## ${decisionSectionHeading}`, '## Notes')

    expect(auditAcceptanceReport(withoutDecision)).toContain(`The Acceptance report has no "${decisionSectionHeading}" section.`)
  })

  it('refuses a page parity review that has quietly dropped a page', () => {
    const withoutAbout = report.replace(/^- \[[ x]\] `\/about`\n/m, '')

    expect(auditAcceptanceReport(withoutAbout).join('\n')).toContain('Page parity review')
  })

  it('refuses a decision that is not one of the three the contract allows', () => {
    const hedged = report.replace(/^- \*\*Decision:\*\* \w+$/m, '- **Decision:** mostly')

    expect(auditAcceptanceReport(hedged).join('\n')).toContain('it must be one of')
  })
})

describe('Acceptance exceptions', () => {
  it('accepts a complete record for a historical external dependency', () => {
    expect(auditAcceptanceReport(withException(report, wellFormedException))).toEqual([])
  })

  it.for([...exceptionFields])('refuses an exception missing %s', (field) => {
    const incomplete = Object.fromEntries(Object.entries(wellFormedException).filter(([label]) => label !== field))

    expect(auditAcceptanceReport(withException(report, incomplete)).join('\n')).toContain(`does not record **${field}**`)
  })

  it('refuses an exception that leaves a required field unrecorded', () => {
    const hollow = { ...wellFormedException, 'Follow-up': unrecorded }

    expect(auditAcceptanceReport(withException(report, hollow)).join('\n')).toContain('**Follow-up** unrecorded')
  })

  it.for(nonWaivableCategories.map(category => category.name))('refuses an exception waiving %s', (name) => {
    const category = nonWaivableCategories.find(entry => entry.name === name)!
    const waivers: Record<string, string> = {
      'authored-content completeness': 'One authored content document could not be migrated',
      'Canonical URLs': 'A Canonical URL does not resolve on the candidate',
      'internal links': 'An internal link resolves through a redirect',
      'required metadata': 'A page ships no Open Graph metadata',
      'sitemap inventory': 'The sitemap omits one indexable resource',
      'Published resume behavior': 'The Published resume is not byte-identical to its source',
      'Missing route status': 'An unknown path does not return a genuine 404',
      'serious accessibility failures': 'A serious accessibility violation remains on one architecture'
    }

    const waiver = { ...wellFormedException, 'Failed check': waivers[name]! }

    expect(category.matches.test(waivers[name]!), waivers[name]).toBe(true)
    expect(auditAcceptanceReport(withException(report, waiver)).join('\n'))
      .toContain(`waives ${name}, which an Acceptance exception may not waive`)
  })

  it('refuses an exception naming a Canonical URL as its affected resource', () => {
    const overreach = { ...wellFormedException, 'Affected resource': 'The `/uses` page' }

    expect(auditAcceptanceReport(withException(report, overreach)).join('\n'))
      .toContain('names `/uses`, whose behaviour is non-waivable')
  })

  it('refuses an exception naming a Published resume document as its affected resource', () => {
    const overreach = { ...wellFormedException, 'Affected resource': '`/resume.pdf`' }

    expect(auditAcceptanceReport(withException(report, overreach)).join('\n'))
      .toContain('whose behaviour is non-waivable')
  })

  // The standing exception on the generated shells is the shape a permitted one takes:
  // it names Deindexed artifacts, which are not Indexable resources.
  it('permits an exception naming a Deindexed artifact', () => {
    const shells = { ...wellFormedException, 'Affected resource': '`/404.html` and `/200.html`' }

    expect(auditAcceptanceReport(withException(report, shells))).toEqual([])
  })
})

describe('Ways the audit was once evaded', () => {
  // Each of these audited clean before review. They are the reason the parser reads
  // exception blocks wherever they appear and the reason a recorded value is checked for
  // a shape, so they are pinned rather than left as a fixed bug nobody can point at.

  it('sees an exception smuggled under a heading of its own', () => {
    const smuggled = `${report}
## Further exceptions

### Waiving a canonical page

- **Failed check:** The page does not render
- **Affected resource:** \`/uses\`
`
    const violations = auditAcceptanceReport(smuggled).join('\n')

    expect(violations).toContain(`every exception belongs under "${exceptionsSectionHeading}"`)
    expect(violations).toContain('names `/uses`, whose behaviour is non-waivable')
    expect(violations).toContain('does not record **Reason**')
  })

  it('sees a protected address written without inline code', () => {
    const bare = withException(report, { ...wellFormedException, 'Affected resource': 'The /resume.pdf document' })

    expect(auditAcceptanceReport(bare).join('\n')).toContain('names `/resume.pdf`, whose behaviour is non-waivable')
  })

  // The boundary matters as much as the match: a Route namespace is not its documents.
  it('does not read a Canonical URL out of a longer path that merely starts with one', () => {
    const unrelated = withException(report, { ...wellFormedException, 'Affected resource': '`/posts-archive.zip`' })

    expect(auditAcceptanceReport(unrelated)).toEqual([])
  })

  it('refuses a placeholder standing in for a recorded candidate', () => {
    const placeheld = completedReport(blankReport.replaceAll(`:** ${unrecorded}`, ':** TBD'))
    const violations = auditAcceptanceReport(placeheld).join('\n')

    expect(violations).toContain('**Candidate commit** is `TBD`; a recorded value must be a commit SHA')
    expect(violations).toContain('**Generated-output digest** is `TBD`')
    expect(violations).toContain('**Date** is `TBD`; a recorded value must be an ISO date')
  })

  // The categories read prose, so over-broad patterns refuse the two cases the
  // specification explicitly permits. Both of these were refused before review.
  it.for([
    'A remote image could not be retrieved because its host retired, so one missing post image stays a remote reference',
    'The historical sitemap on the retired external service is unreachable',
    'A linked third-party demo no longer resolves, and the service published no successor'
  ])('permits an exception for a historical dependency phrased as %s', (failedCheck) => {
    const permitted = withException(report, { ...wellFormedException, 'Failed check': failedCheck })

    expect(auditAcceptanceReport(permitted)).toEqual([])
  })
})

describe('Approval', () => {
  it('refuses an approval that left a candidate field unrecorded', () => {
    const approvedBlind = completedReport().replace(`- **Candidate commit:** ${recordedValues['Candidate commit']}`, `- **Candidate commit:** ${unrecorded}`)

    expect(auditAcceptanceReport(approvedBlind).join('\n')).toContain('cannot leave **Candidate commit**')
  })

  it.for(reviewSections.map(section => section.heading))('refuses an approval with an unreviewed item in %s', (heading) => {
    const section = reviewSections.find(entry => entry.heading === heading)!
    const skipped = completedReport().replace(`- [x] ${section.items[0]}`, `- [ ] ${section.items[0]}`)

    expect(auditAcceptanceReport(skipped).join('\n')).toContain(`cannot leave "${section.items[0]}" in "${heading}" unreviewed`)
  })

  it('permits an approval once every field is recorded and every item reviewed', () => {
    expect(auditAcceptanceReport(completedReport(withException(report, wellFormedException)))).toEqual([])
  })
})

describe('Generated-output digest', () => {
  async function artifact(files: Record<string, string>): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), 'candidate-'))

    for (const [file, content] of Object.entries(files)) {
      await mkdir(dirname(join(directory, file)), { recursive: true })
      await writeFile(join(directory, file), content)
    }

    return directory
  }

  const candidate = { 'index.html': '<!DOCTYPE html>', '_nuxt/entry.abc123.js': 'export default 1', 'robots.txt': 'Allow: /\n' }

  it('digests every generated file, and says how many it covered', async () => {
    const digested = await digestGeneratedOutput(await artifact(candidate))

    expect(digested.files).toBe(3)
    expect(digested.digest).toMatch(/^sha256:[0-9a-f]{64}$/)
  })

  // Two people describing one candidate have to arrive at the same string, on machines
  // whose filesystems hand the files over in whatever order they like.
  it('is the same digest for the same bytes, whatever order they were written in', async () => {
    const written = Object.entries(candidate)
    const forwards = await digestGeneratedOutput(await artifact(Object.fromEntries(written)))
    const backwards = await digestGeneratedOutput(await artifact(Object.fromEntries(written.toReversed())))

    expect(backwards.digest).toBe(forwards.digest)
  })

  it('changes when a byte changes, when a file moves, and when one is added', async () => {
    const original = await digestGeneratedOutput(await artifact(candidate))
    const edited = await digestGeneratedOutput(await artifact({ ...candidate, 'robots.txt': 'Disallow: /\n' }))
    const moved = await digestGeneratedOutput(await artifact({ ...candidate, '_nuxt/entry.def456.js': 'export default 1' }))
    const added = await digestGeneratedOutput(await artifact({ ...candidate, 'sitemap.xml': '<urlset/>' }))

    expect(new Set([original.digest, edited.digest, moved.digest, added.digest]).size).toBe(4)
  })

  /** One build of `candidate` as Nuxt stamps it: a build ID, its times, and a payload. */
  function stamped(id: string, time: number, page = 'Home') {
    return {
      ...candidate,
      '_nuxt/builds/latest.json': JSON.stringify({ id, timestamp: time }),
      [`_nuxt/builds/meta/${id}.json`]: JSON.stringify({ id, timestamp: time, prerendered: ['/about'] }),
      'about/_payload.json': JSON.stringify([{ data: 1, prerenderedAt: 2 }, page, time + 7])
    }
  }

  // Nuxt draws a new build ID and records new times on every build, so without this two
  // builds of one commit, or a local build and the preview it was deployed as, would never agree.
  it('is the same digest for two builds of one source, whatever ID and times Nuxt stamped them with', async () => {
    const first = await digestGeneratedOutput(await artifact(stamped('8ae4b0b9-6573-4da6-9abd-18cdc4011001', 1792354121697)))
    const second = await digestGeneratedOutput(await artifact(stamped('c8e06906-f4f4-42fd-9f21-b15b1cb8f9cc', 1792359999999)))

    expect(second).toEqual(first)
  })

  it('still changes when anything but a stamp changes in a stamped file', async () => {
    const original = await digestGeneratedOutput(await artifact(stamped('8ae4b0b9-6573-4da6-9abd-18cdc4011001', 1792354121697)))
    const payload = await digestGeneratedOutput(await artifact(stamped('8ae4b0b9-6573-4da6-9abd-18cdc4011001', 1792354121697, 'About')))
    const meta = await digestGeneratedOutput(await artifact({
      ...stamped('8ae4b0b9-6573-4da6-9abd-18cdc4011001', 1792354121697),
      '_nuxt/builds/meta/8ae4b0b9-6573-4da6-9abd-18cdc4011001.json': JSON.stringify({ id: '8ae4b0b9-6573-4da6-9abd-18cdc4011001', timestamp: 1792354121697, prerendered: ['/uses'] })
    }))

    expect(new Set([original.digest, payload.digest, meta.digest]).size).toBe(3)
  })
})
