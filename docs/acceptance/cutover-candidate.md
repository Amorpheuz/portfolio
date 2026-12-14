# Acceptance Report: Cutover Candidate

The auditable record for one Cutover candidate: the commit and immutable preview a launch
decision was made about, the automated evidence behind it, the reviews only a person can
perform, every Acceptance exception the owner approved, and the decision itself.

This report is expected to be unfinished until a candidate exists. `pnpm check` audits its
structure on every run through `tests/contracts/acceptance-report.test.ts`, and the rules
are asymmetric on purpose: an incomplete report is a legitimate record of a review in
progress, while an **approved** one may not leave a single field unrecorded or a single
review unticked. Fill fields in place, leaving `unrecorded` where nothing is known yet, and
tick a box only when that review has actually been performed.

`contracts/acceptance.contract.ts` owns the structure. Sections, fields, and the page, width,
browser, and resume lists below are derived there rather than typed here, so a new
Canonical URL fails this report until it has been reviewed too.

## Candidate

A Cutover candidate is one immutable generated version. The digest is what ties the preview
URL to the bytes behind it; produce it with `node scripts/generated-output-digest.ts` after
`PORTFOLIO_DISCOVERY=production pnpm run generate`, and take the preview URL from the
Workers Builds version preview rather than from the base `workers.dev` route, which is not
immutable.

- **Candidate commit:** 32b5f5d4abf34c982e1fb826b6ea4c1a2788c8a5
- **Immutable preview URL:** https://d898188f-amorpheuz-portfolio.amorpheuz.workers.dev
- **Generated-output digest:** sha256:44e3bce009c90df611f4a1ddd33abddb6e6d7a19bdef1a5cfd3406986256fcea

## Automated evidence

The specification keeps machine reports and screenshots out of source control, so what is
committed is the link to the run that produced them. The complete gate is
`PORTFOLIO_DISCOVERY=production pnpm run ci`; GitHub Actions runs exactly that and retains
its screenshots and accessibility results as the `browser-verification-evidence` artifact.
The external-link availability report is `node scripts/audit-external-destinations.ts`,
which reports and never gates.

- **Complete gate run:** https://github.com/Amorpheuz/portfolio/actions/runs/39409173157
- **Browser verification evidence:** https://github.com/Amorpheuz/portfolio/actions/runs/39409173157/artifacts/12258931848
- **External-link availability report:** https://github.com/Amorpheuz/portfolio/pull/18#issuecomment-6289118694

## Page parity review

Compare each Canonical URL against source revision `3d5c1731ece1a382cffd2051eec800462f6c31c6`
for prose, headings, lists, code, links, images, metadata, and ordering. Tick a page when it
has been compared, not when it has been opened. `/uses/eave65`,
`/projects/chavi-viz`, `/projects/cot` and `/projects/pin` were authored after that revision
and have nothing to compare against, so review them on their own for the same things.
`/uses/eave65` and `/projects/chavi-viz` were also added after the cutover, so they are not
part of the approved candidate.

- [x] `/`
- [x] `/about`
- [x] `/uses`
- [x] `/uses/eave65`
- [x] `/projects`
- [x] `/posts`
- [x] `/projects/admission-system`
- [x] `/projects/chavi-viz`
- [x] `/projects/commiticons`
- [x] `/projects/cot`
- [x] `/projects/furmiliar`
- [x] `/projects/gadget-cms`
- [x] `/projects/intelligent-donor`
- [x] `/projects/onion-rooting`
- [x] `/projects/pin`
- [x] `/posts/setting-up-dev-on-manjaro-linux-for-hacktoberfest`
- [x] `/posts/adding-dev-badge-to-github-starter`
- [x] `/posts/dev-notes-hacktoberfest-week-1`
- [x] `/posts/dev-notes-hacktoberfest-week-2-3`
- [x] `/posts/i-have-a-portfolio-now`
- [x] `/posts/wsl2-setup-dev-to-with-linux-but-on-windows`
- [x] `/posts/commiticons-identify-commits-with-avatars-via-actions`

## Responsive review

By hand at each agreed width: keyboard use, visible focus, navigation including the
collapsed menu, reading order, landmarks, media fitting, and unintended overflow. Two
surfaces are reached by a press rather than by a URL and are reviewed opened — the Menu
below 600px, and the Contents rail a Published detail folds into below 920px. The
automated gate measures the same widths and photographs both, so this is the human
reading of surfaces it has already photographed.

- [x] 360px
- [x] 768px
- [x] 1440px

## Browser spot-check

Once, before cutover, by hand. Chromium has no rows here: the complete route and
initial-HTML matrix runs in it automatically, and that gate already fails on a console
error or a broken same-origin request, so a manual tick would restate it. Firefox and
WebKit are deliberately not installed, which is why they are reviewed by a person. The
residual risk a manual pass covers is `position: sticky`, `scrollbar-gutter: stable`, and
`min-w-0` flex overflow at 360px.

- [x] Firefox - Home
- [x] Firefox - A Collection index
- [x] Firefox - A Published detail
- [x] Firefox - A general content page
- [x] Firefox - Navigation
- [x] Firefox - The Missing route
- [x] Safari - Home
- [x] Safari - A Collection index
- [x] Safari - A Published detail
- [x] Safari - A general content page
- [x] Safari - Navigation
- [x] Safari - The Missing route

## Published resume review

Open the authoritative PDF and read the raw Markdown for readability and completeness. The
gate proves both are byte-identical to their configured sources; only a person can say the
document reads correctly.

- [x] `/resume.pdf`
- [x] `/resume.md`

## Reviewer confirmations

- [x] The remote preview produces the same output contract as the locally generated preview.
- [x] Known stale or imperfect authored content was preserved rather than silently refreshed.
- [x] The external-link availability report was reviewed, and historical retirement alone was not treated as a blocking failure.
- [x] The candidate is structurally complete, readable, responsive, keyboard-usable, and free of broken internal navigation or media.

## Acceptance exceptions

An Acceptance exception is an owner-approved deviation for a historical external service or
an irretrievable remote asset. It records all six fields below, and it may not waive
authored-content completeness, Canonical URLs, internal links, required metadata, sitemap
inventory, Published resume behavior, Missing route status, or a serious accessibility
failure. `contracts/acceptance.contract.ts` refuses an exception that names one of those, and refuses
outright an exception whose affected resource is a Canonical URL, an Indexable resource, or
a Published resume document.

Add one `###` record per exception, in the field order below.

### The generated framework shells are addressable

- **Failed check:** The generated `404.html` and `200.html` shells are served with HTTP `200` at their own paths
- **Affected resource:** The Deindexed artifacts `/404`, `/404.html`, `/200`, and `/200.html`
- **Reason:** `not_found_handling: "404-page"` requires a root `404.html`, and Cloudflare Workers Static Assets then also serves that file directly. `_redirects` cannot express a `404` status — wrangler rejects such a rule — and the two real fixes, runtime Worker logic and `experimental.prerenderErrorPages`, are both out of scope for this foundation.
- **Impact:** Four framework paths answer successfully instead of 404. No unknown URL is affected: a genuine miss still returns a real `404`, and every one of these artifacts carries `X-Robots-Tag: noindex, follow` so none of them can be indexed.
- **Owner approval:** Approved while resolving issue 17, and recorded there in full.
- **Follow-up:** Reconsider when a nonexperimental Nuxt error-page prerendering path exists, which the specification already defers as a later refinement.

## Owner decision

`amorpheuz.dev` stays on the Legacy deployment unless this says `approved`. The decision is
one of `pending`, `approved`, or `rejected`; approving it while any field above is
`unrecorded` or any box unticked fails the gate.

- **Decision:** approved
- **Owner:** Yash Dave
- **Date:** 2026-10-20

## Production cutover

What issue 22 records once the approved candidate is live. The steps are in
[production-cutover.md](../deployment/production-cutover.md). Fields still `unrecorded` are
filled in by the check that produces them.

- **Cutover:** 2026-10-20 12:54 UTC. Custom Domain record created 12:53:59, certificate deployed 12:54:19
- **Live version:** e7505f36-9156-4466-9d6e-b4b6eb55652e, deployment 03cf70e7-0dfa-46e2-a5cb-b4c4d727ddd9, built from 03ea905
- **Live digest:** sha256:44e3bce009c90df611f4a1ddd33abddb6e6d7a19bdef1a5cfd3406986256fcea, mirrored from https://amorpheuz.dev, the approved candidate's digest
- **Immediate smoke check:** passed, all 30 checks, including HTTP and `www` normalization and the Missing route header
- **Preceding safe Worker version:** b77ea0fb-b14e-4bfd-92f0-9794f1719ff1, same digest
- **Rollback target:** Pages project `amorpheuz-github-io`, deployment 2040150b; its `amorpheuz.dev` custom domain was moved off automatically and reads `deactivated`, so restoring the CNAME also needs the domain re-added there
- **First release after cutover:** unrecorded
- **24-hour check:** unrecorded
- **Legacy deployment earliest removal:** 2026-11-03 12:54 UTC
