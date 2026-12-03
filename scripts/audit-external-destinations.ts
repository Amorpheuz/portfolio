import { readFile } from 'node:fs/promises'
// Node resolves no extensions, so the runnable script spells this import in full.
import { byCodePoint, isProbeableDestination, type ExternalDestination } from '../lib/content.corpus.ts'

/**
 * Asks every External destination the authored corpus addresses whether it still
 * answers, and reports what it heard.
 *
 * This is deliberately a report and never a gate. The corpus preserves links exactly
 * as they were published, and a historical service retiring years later is not a
 * regression in this repository — it is material for a human reviewing a Cutover
 * candidate, who may record an Acceptance exception for it. No verification command
 * runs this, and it always exits successfully.
 *
 *   node scripts/audit-external-destinations.ts
 */

const manifestPath = new URL('../migration/manifest.json', import.meta.url)

const probeTimeout = 10_000
const probeConcurrency = 8

export type DestinationVerdict = 'reachable' | 'unreachable' | 'unprobeable'

export interface DestinationReport {
  href: string
  verdict: DestinationVerdict
  /** What the destination answered, or why it could not be asked. */
  detail: string
  sources: readonly string[]
}

/** Verdicts are grouped so a reviewer reads the destinations needing attention first. */
const verdictOrder: readonly DestinationVerdict[] = ['reachable', 'unreachable', 'unprobeable']

/** Node reports a transport failure as a bare `fetch failed` with the reason nested. */
function describeProbeFailure(error: unknown): string {
  if (!(error instanceof Error)) return String(error)

  const cause = error.cause instanceof Error ? error.cause.message : undefined

  return cause === undefined || cause === error.message ? error.message : `${error.message}: ${cause}`
}

async function probeDestination(
  destination: ExternalDestination,
  probe: (href: string) => Promise<Response>
): Promise<DestinationReport> {
  const { href, sources } = destination

  if (!isProbeableDestination(href)) {
    return { href, verdict: 'unprobeable', detail: 'not an HTTP destination', sources }
  }

  try {
    const response = await probe(href)
    const detail = response.statusText === '' ? `${response.status}` : `${response.status} ${response.statusText}`

    return { href, verdict: response.status < 400 ? 'reachable' : 'unreachable', detail, sources }
  } catch (error) {
    return { href, verdict: 'unreachable', detail: describeProbeFailure(error), sources }
  }
}

/**
 * Probes every destination and returns one report each. A destination that rejects,
 * times out, or answers with an error status yields an `unreachable` report rather
 * than propagating, so one dead host cannot end the audit early.
 */
export async function auditExternalDestinations(
  destinations: readonly ExternalDestination[],
  probe: (href: string) => Promise<Response>
): Promise<DestinationReport[]> {
  const queue = [...destinations]
  const reports: DestinationReport[] = []

  await Promise.all(Array.from({ length: Math.min(probeConcurrency, queue.length) }, async () => {
    for (let destination = queue.shift(); destination; destination = queue.shift()) {
      reports.push(await probeDestination(destination, probe))
    }
  }))

  return reports.toSorted((left, right) =>
    verdictOrder.indexOf(left.verdict) - verdictOrder.indexOf(right.verdict)
    || byCodePoint(left.href, right.href))
}

export function formatAuditReport(reports: readonly DestinationReport[]): string {
  const counted = verdictOrder.map(verdict => `${reports.filter(report => report.verdict === verdict).length} ${verdict}`)
  const lines = reports.map(({ href, verdict, detail, sources }) =>
    `${verdict === 'reachable' ? 'ok  ' : verdict === 'unreachable' ? 'DEAD' : 'skip'}  ${href}\n      ${detail} — ${sources.join(', ')}`)

  return [
    `External destination audit: ${reports.length} destinations, ${counted.join(', ')}.`,
    'This audit is report only and gates nothing; a retired historical destination is review material.',
    '',
    ...lines,
    ''
  ].join('\n')
}

function requestDestination(href: string): Promise<Response> {
  return fetch(href, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(probeTimeout) })
}

if (import.meta.main) {
  const { externalDestinations } = JSON.parse(await readFile(manifestPath, 'utf8'))

  process.stdout.write(formatAuditReport(await auditExternalDestinations(externalDestinations, requestDestination)))
}
