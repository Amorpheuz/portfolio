import { canonicalRoutes, publishedResumeDocuments } from './routes.contract.ts'
import { indexableResources } from './discovery.contract.ts'

/**
 * The acceptance contract: what the committed Acceptance report has to contain before
 * one Cutover candidate can be approved, and what an Acceptance exception may never
 * waive.
 *
 * Everything else in this repository verifies the candidate automatically. This one
 * describes the record a human leaves behind — the commit and immutable preview the
 * decision was made about, the reviews only a person can perform, the exceptions the
 * owner accepted, and the decision itself — and it is stated as a contract for the same
 * reason the route inventory is: a report that quietly lost a page, dropped a field, or
 * carried an exception over something the specification calls non-waivable would
 * otherwise read exactly like a complete one.
 *
 * The structure is deliberately Markdown a person writes by hand rather than a data file
 * generated for them. `auditAcceptanceReport` reads that Markdown back, which is what
 * `tests/contracts/acceptance-contract.test.ts` runs on every gate. Three rules do the
 * work: the report must always carry every section, field, and review item this contract
 * derives; a field that has been recorded must have the shape its field carries; and an
 * approved report must have none of them left unrecorded or unticked. An unfinished
 * report is therefore legal — that is what a review in progress looks like — while an
 * approval that skipped a step is not.
 */

/** Where the one committed Acceptance report lives, relative to the repository root. */
export const acceptanceReportPath = 'docs/acceptance/cutover-candidate.md'

/**
 * The placeholder a field carries until someone records it. Spelling it as one token
 * rather than an empty value keeps an unfilled report readable and keeps "nobody has
 * recorded this yet" distinguishable from "this was left blank by accident".
 */
export const unrecorded = 'unrecorded'

export const acceptanceDecisions = ['pending', 'approved', 'rejected'] as const

export type AcceptanceDecision = typeof acceptanceDecisions[number]

/**
 * What identifies the candidate the decision is about. A Cutover candidate is one
 * immutable generated version, so the record has to pin the commit it was built from,
 * the preview URL it was reviewed on, and a digest of the output itself — the last
 * because a preview URL alone does not prove which bytes were behind it.
 */
export const candidateFields = [
  'Candidate commit',
  'Immutable preview URL',
  'Generated-output digest'
] as const

/**
 * Where the machine evidence lives. The specification keeps detailed reports and
 * screenshots out of source control, so the durable half of that arrangement is a link
 * from the committed report to the run that produced them.
 */
export const evidenceFields = [
  'Complete gate run',
  'Browser verification evidence',
  'External-link availability report'
] as const

/** The decision itself, and who made it when. */
export const decisionFields = ['Decision', 'Owner', 'Date'] as const

/**
 * The six things an Acceptance exception must identify. The specification names them
 * exactly, and an exception missing any one of them is not a documented deviation — it
 * is a failure with a sentence next to it.
 */
export const exceptionFields = [
  'Failed check',
  'Affected resource',
  'Reason',
  'Impact',
  'Owner approval',
  'Follow-up'
] as const

export interface FieldShape {
  pattern: RegExp
  /** What the field should hold, phrased to complete "must be …". */
  description: string
}

/**
 * The shape a recorded value has to take, checked as soon as a field stops saying
 * `unrecorded`.
 *
 * Without this, completeness is satisfied by any string at all: `TBD` in every candidate
 * field, every box ticked, decision `approved`, and the audit had nothing to say. That is
 * precisely the hollow approval the completeness rule exists to refuse, so the fields
 * that carry a machine-checkable shape are held to it — a commit is a SHA, a preview is
 * an absolute HTTPS URL, a digest is what `scripts/generated-output-digest.ts` prints, a
 * date is ISO. The prose fields have no shape and are not pretended to have one.
 */
export const fieldShapes: Readonly<Record<string, FieldShape>> = {
  'Candidate commit': { pattern: /^[0-9a-f]{7,40}$/, description: 'a commit SHA' },
  'Immutable preview URL': { pattern: /^https:\/\/\S+$/, description: 'an absolute HTTPS URL' },
  'Generated-output digest': { pattern: /^sha256:[0-9a-f]{64}$/, description: 'the `sha256:` digest `scripts/generated-output-digest.ts` prints' },
  'Complete gate run': { pattern: /^https:\/\/\S+$/, description: 'a link to the run' },
  'Browser verification evidence': { pattern: /^https:\/\/\S+$/, description: 'a link to the retained artifact' },
  'External-link availability report': { pattern: /^https:\/\/\S+$/, description: 'a link to the run that produced it' },
  'Date': { pattern: /^\d{4}-\d{2}-\d{2}$/, description: 'an ISO date' }
}

/**
 * The widths every manual responsive review visits.
 *
 * Stated here rather than imported because the browser gate's `evidenceViewports` lives
 * under `tests/`, and a root contract reaching into the test tree would invert the
 * dependency every other contract holds. `tests/contracts/acceptance-contract.test.ts`
 * asserts the two agree, so the duplication cannot drift silently.
 */
export const reviewWidths = [360, 768, 1440] as const

/**
 * The engines the one-time pre-cutover spot-check covers, which is two rather than three.
 *
 * The specification runs the complete route and initial-HTML matrix in Chromium and makes
 * Firefox and Safari the manual pass, so Chromium's manual row would ask a person to
 * re-tick what the gate already fails on — console errors and broken same-origin requests
 * included. Firefox and WebKit are deliberately not installed, which is exactly why they
 * need a record a human fills in.
 */
export const spotCheckBrowsers = ['Firefox', 'Safari'] as const

/**
 * What the spot-check opens in each of those engines. Naming the surfaces is the same
 * argument as listing the 20 pages one at a time: a ticked `Firefox` on its own asserts
 * nothing about what was actually looked at.
 */
export const spotCheckSurfaces = [
  'Home',
  'A Collection index',
  'A Published detail',
  'A general content page',
  'Navigation',
  'The Missing route'
] as const

export interface ReviewSection {
  /** The `##` heading the report carries. */
  heading: string
  /** Every item the section must list, in order. */
  items: readonly string[]
}

/** Routes and documents are written as inline code so the report reads as addresses. */
function code(value: string): string {
  return `\`${value}\``
}

/**
 * The manual reviews, each an exhaustive checklist rather than a paragraph.
 *
 * The page parity list is derived from the Canonical URL inventory instead of being
 * typed out, so a report cannot review seventeen pages and look complete, and a
 * nineteenth Canonical URL would fail the gate until it is reviewed too.
 */
export const reviewSections: readonly ReviewSection[] = [
  { heading: 'Page parity review', items: canonicalRoutes.map(code) },
  { heading: 'Responsive review', items: reviewWidths.map(width => `${width}px`) },
  {
    heading: 'Browser spot-check',
    items: spotCheckBrowsers.flatMap(browser => spotCheckSurfaces.map(surface => `${browser} - ${surface}`))
  },
  { heading: 'Published resume review', items: publishedResumeDocuments.map(document => code(document.publicPath)) },
  {
    heading: 'Reviewer confirmations',
    items: [
      'The remote preview produces the same output contract as the locally generated preview.',
      'Known stale or imperfect authored content was preserved rather than silently refreshed.',
      'The external-link availability report was reviewed, and historical retirement alone was not treated as a blocking failure.',
      'The candidate is structurally complete, readable, responsive, keyboard-usable, and free of broken internal navigation or media.'
    ]
  }
]

export const candidateSectionHeading = 'Candidate'
export const evidenceSectionHeading = 'Automated evidence'
export const exceptionsSectionHeading = 'Acceptance exceptions'
export const decisionSectionHeading = 'Owner decision'

export interface NonWaivableCategory {
  /** How the specification names the category. */
  name: string
  /** The vocabulary that identifies it in an exception's own statement of its failed check. */
  matches: RegExp
}

/**
 * The eight categories an Acceptance exception may not waive.
 *
 * An exception exists for a historical external service or an irretrievable remote
 * asset — something outside this repository that no amount of work here restores.
 * Everything below is inside it, so an exception over one of these is a decision to
 * ship an incomplete migration, and the specification refuses it twice: once in the
 * reviewer's story and once in the definition of the exception itself.
 *
 * The matching is honest about being imprecise in both directions, because it reads
 * prose a person wrote about their own judgement. It can be evaded by a reviewer who
 * describes a waived Canonical URL in words this list does not contain, and it can refuse
 * a permitted exception whose wording brushes past the vocabulary. The patterns are
 * therefore written to need the category's *shape* rather than one of its words — an
 * earlier draft matched bare `sitemap` and bare `wcag`, and refused both "the historical
 * sitemap on the retired service is unreachable" and "one missing post image", which are
 * the two permitted cases. When a refusal is wrong, the fix is to state the failed check
 * precisely: the violation names the category it matched, so the disagreement is visible
 * rather than mysterious.
 *
 * What is not a matter of wording is the resource guard in `exceptionViolations`, which
 * reads the addresses an exception names.
 */
export const nonWaivableCategories: readonly NonWaivableCategory[] = [
  {
    name: 'authored-content completeness',
    matches: /authored[ -]content|content completeness|(?:document|page|post|project) (?:is |was )?(?:missing|dropped|omitted)|missing (?:authored )?(?:document|page|post|project)\b(?!\s+(?:image|images|media|asset|assets|thumbnail))/i
  },
  { name: 'Canonical URLs', matches: /canonical (?:url|route|slug)/i },
  { name: 'internal links', matches: /internal link/i },
  { name: 'required metadata', matches: /required metadata|canonical metadata|open graph|twitter card|structured data|json-?ld/i },
  { name: 'sitemap inventory', matches: /sitemap (?:inventory|entry|membership|listing)|(?:omits?|omitted|missing|excluded|absent)[^.]{0,40}sitemap|sitemap[^.]{0,40}(?:omits?|omitted|missing|incomplete|wrong)/i },
  { name: 'Published resume behavior', matches: /published resume|resume\.(?:pdf|md)/i },
  { name: 'Missing route status', matches: /missing route|genuine (?:http )?404|404 status/i },
  {
    name: 'serious accessibility failures',
    matches: /(?:serious|critical)[^.]{0,80}accessib|accessib[^.]{0,80}(?:serious|critical)|wcag[^.]{0,60}(?:fail|violat|below|miss|short)|(?:fail|violat|below)[^.]{0,40}wcag/i
  }
]

/** The resources no exception may name, because their behaviour is non-waivable. */
const protectedResources: readonly string[] = [...new Set([
  ...canonicalRoutes,
  ...indexableResources,
  ...publishedResumeDocuments.map(document => document.publicPath)
])]

export interface ChecklistItem {
  label: string
  complete: boolean
}

export interface AcceptanceException {
  /** The `###` heading naming the deviation. */
  title: string
  /** The `##` section it was written under, which has to be the exceptions section. */
  section: string
  fields: Readonly<Record<string, string>>
}

export interface AcceptanceReport {
  candidate: Readonly<Record<string, string>>
  evidence: Readonly<Record<string, string>>
  decision: Readonly<Record<string, string>>
  /** Every `##` section that carries a checklist, keyed by heading, in document order. */
  reviews: ReadonlyMap<string, readonly ChecklistItem[]>
  exceptions: readonly AcceptanceException[]
  /** Every `##` heading the document carries, in order. */
  headings: readonly string[]
}

const fieldPattern = /^- \*\*(.+?):\*\*\s*(.*)$/
const checklistPattern = /^- \[([ x])\]\s+(.+)$/

/**
 * Reads the report's structure back out of the Markdown a person wrote.
 *
 * It recognises three shapes and ignores everything else, so prose can be added
 * anywhere without the parser caring: a `- **Label:** value` field line, a
 * `- [ ] item` checklist line, and the headings that group them.
 *
 * An exception is any `###` block carrying at least one of the exception fields,
 * *wherever it appears*. Recognising them only under the exceptions heading was a hole
 * rather than a simplification: a second `## Further exceptions` section made a record
 * invisible to both the field floor and the resource guard, so a heading name was enough
 * to waive a Canonical URL. Where the block was written is kept instead, and audited.
 */
export function parseAcceptanceReport(markdown: string): AcceptanceReport {
  const headings: string[] = []
  const fieldsBySection = new Map<string, Record<string, string>>()
  const reviews = new Map<string, ChecklistItem[]>()
  const blocks: { title: string, section: string, fields: Record<string, string> }[] = []

  let section = ''
  let block: { title: string, section: string, fields: Record<string, string> } | undefined

  for (const line of markdown.split('\n')) {
    const sectionHeading = line.match(/^## (.+)$/)

    if (sectionHeading) {
      section = sectionHeading[1]!.trim()
      block = undefined
      headings.push(section)
      continue
    }

    const blockHeading = line.match(/^### (.+)$/)

    if (blockHeading) {
      block = { title: blockHeading[1]!.trim(), section, fields: {} }
      blocks.push(block)
      continue
    }

    const field = line.match(fieldPattern)

    if (field) {
      const [, label, value] = field
      const target = block ? block.fields : (fieldsBySection.get(section) ?? {})

      target[label!.trim()] = value!.trim()

      if (!block) {
        fieldsBySection.set(section, target)
      }

      continue
    }

    const item = line.match(checklistPattern)

    if (item) {
      const entries = reviews.get(section) ?? []

      entries.push({ label: item[2]!.trim(), complete: item[1] === 'x' })
      reviews.set(section, entries)
    }
  }

  return {
    candidate: fieldsBySection.get(candidateSectionHeading) ?? {},
    evidence: fieldsBySection.get(evidenceSectionHeading) ?? {},
    decision: fieldsBySection.get(decisionSectionHeading) ?? {},
    reviews,
    exceptions: blocks.filter(entry => exceptionFields.some(field => entry.fields[field] !== undefined)),
    headings
  }
}

/**
 * Whether a field names one of the resources whose behaviour is non-waivable.
 *
 * It reads addresses rather than inline code, because an earlier draft read only
 * backticked values and `The Uses page` walked past it. An address is matched on its own
 * boundaries so `/posts` does not match `/posts/some-slug`, and the root path matches
 * only where a bare `/` stands alone.
 *
 * This is exact about addresses and silent about English. An exception that describes a
 * Canonical URL without ever writing it down is caught by a reader, not by this — which
 * is the honest limit of auditing prose, and why the categories above exist as well.
 */
function namesProtectedResource(value: string, resource: string): boolean {
  return new RegExp(`(?<![\\w/.-])${resource.replace(/[.]/g, '\\.')}(?![\\w/.-])`).test(value)
}

function exceptionViolations(exception: AcceptanceException): string[] {
  const violations: string[] = []
  const where = `Acceptance exception "${exception.title}"`

  if (exception.section !== exceptionsSectionHeading) {
    violations.push(`${where} is written under "${exception.section}"; every exception belongs under "${exceptionsSectionHeading}".`)
  }

  for (const field of exceptionFields) {
    const value = exception.fields[field]

    if (value === undefined) {
      violations.push(`${where} does not record **${field}**.`)
    } else if (value === '' || value === unrecorded) {
      violations.push(`${where} leaves **${field}** unrecorded; an exception is documented when it is made, or it is not an exception.`)
    }
  }

  const failedCheck = exception.fields['Failed check'] ?? ''

  for (const category of nonWaivableCategories) {
    if (category.matches.test(failedCheck)) {
      violations.push(`${where} waives ${category.name}, which an Acceptance exception may not waive.`)
    }
  }

  for (const resource of protectedResources) {
    if (namesProtectedResource(exception.fields['Affected resource'] ?? '', resource)) {
      violations.push(`${where} names \`${resource}\`, whose behaviour is non-waivable.`)
    }
  }

  return violations
}

interface FieldGroup {
  /** The `##` section the fields are recorded under. */
  heading: string
  recorded: Readonly<Record<string, string>>
  required: readonly string[]
}

function fieldGroups(report: AcceptanceReport): FieldGroup[] {
  return [
    { heading: candidateSectionHeading, recorded: report.candidate, required: candidateFields },
    { heading: evidenceSectionHeading, recorded: report.evidence, required: evidenceFields },
    { heading: decisionSectionHeading, recorded: report.decision, required: decisionFields }
  ]
}

function itemsMatch(recorded: readonly ChecklistItem[], expected: readonly string[]): boolean {
  return recorded.length === expected.length && recorded.every((item, index) => item.label === expected[index])
}

/**
 * The rules that bind only once the owner approves, which is the moment the report stops
 * describing work in progress and becomes the evidence the hostname moves on.
 */
function approvalViolations(report: AcceptanceReport): string[] {
  const violations: string[] = []

  for (const { heading, recorded, required } of fieldGroups(report)) {
    for (const field of required) {
      if (recorded[field] === unrecorded || recorded[field] === '') {
        violations.push(`An approved candidate cannot leave **${field}** in "${heading}" unrecorded.`)
      }
    }
  }

  for (const section of reviewSections) {
    for (const item of report.reviews.get(section.heading) ?? []) {
      if (!item.complete) {
        violations.push(`An approved candidate cannot leave "${item.label}" in "${section.heading}" unreviewed.`)
      }
    }
  }

  return violations
}

/**
 * Audits a committed Acceptance report and returns every violation in plain language.
 *
 * An empty result means the report is a legitimate record of where the review has got
 * to — not that the candidate is approved, and not that the review is finished.
 */
export function auditAcceptanceReport(markdown: string): string[] {
  const report = parseAcceptanceReport(markdown)
  const violations: string[] = []
  const decision = report.decision.Decision

  const requiredSections = [
    candidateSectionHeading,
    evidenceSectionHeading,
    ...reviewSections.map(section => section.heading),
    exceptionsSectionHeading,
    decisionSectionHeading
  ]

  for (const heading of requiredSections) {
    if (!report.headings.includes(heading)) {
      violations.push(`The Acceptance report has no "${heading}" section.`)
    }
  }

  for (const { heading, recorded, required } of fieldGroups(report)) {
    for (const field of required) {
      const value = recorded[field]
      const shape = fieldShapes[field]

      if (value === undefined) {
        violations.push(`The "${heading}" section does not record **${field}**.`)
      } else if (shape && value !== unrecorded && !shape.pattern.test(value)) {
        violations.push(`**${field}** is \`${value}\`; a recorded value must be ${shape.description}.`)
      }
    }
  }

  for (const section of reviewSections) {
    if (!itemsMatch(report.reviews.get(section.heading) ?? [], section.items)) {
      violations.push(`The "${section.heading}" section must list exactly, and in order: ${section.items.join(', ')}.`)
    }
  }

  for (const exception of report.exceptions) {
    violations.push(...exceptionViolations(exception))
  }

  if (decision !== undefined && !acceptanceDecisions.includes(decision as AcceptanceDecision)) {
    violations.push(`**Decision** is \`${decision}\`; it must be one of ${acceptanceDecisions.join(', ')}.`)
  }

  if (decision === 'approved') {
    violations.push(...approvalViolations(report))
  }

  return violations
}
