import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { TestInfo } from '@playwright/test'

/**
 * Where the usability gate's evidence goes, decided once.
 *
 * Two kinds are produced — a screenshot of every page architecture at every agreed
 * width, and the complete accessibility result behind every verdict — and both want
 * the same two things: a flat directory named for what it holds, so the set can be
 * reviewed as a set, and an attachment so the run report carries it too. Spelling that
 * out per spec would let the two drift into different directories.
 *
 * The output directory is Playwright's own, which is untracked, so evidence stays a
 * build artifact rather than committed generated output.
 */

/** The stable file-name form of an evidence subject's name. */
export function evidenceName(...parts: string[]): string {
  return parts.join('-').toLowerCase().replace(/\s+/g, '-')
}

/**
 * Files one piece of evidence under `<output>/<kind>/<file>` and attaches it.
 *
 * The caller writes the file, because only it knows how — a screenshot comes from the
 * page and a report from a serializer — so this owns the location and the attachment
 * and nothing else.
 */
export async function fileEvidence(
  testInfo: TestInfo,
  kind: string,
  file: string,
  contentType: string,
  write: (path: string) => Promise<unknown>
): Promise<void> {
  const path = join(testInfo.project.outputDir, kind, file)

  await mkdir(dirname(path), { recursive: true })
  await write(path)
  await testInfo.attach(file, { path, contentType })
}
