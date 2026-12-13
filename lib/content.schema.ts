import { z } from '@nuxt/content'

export const generalPageSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1)
}).strict()

const isoCalendarDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value, {
    message: 'Expected an ISO calendar date'
  })

const publishedDocumentFields = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  publishedAt: isoCalendarDateSchema,
  updatedAt: isoCalendarDateSchema.optional(),
  tags: z.array(z.string().min(1)).min(1),
  image: z.string().startsWith('/').optional(),
  imageAlt: z.string().min(1).optional(),
  draft: z.boolean().default(false)
}).strict()

/** The context a refinement reports through, which `@nuxt/content` exports no name for. */
type RefinementContext = Parameters<Parameters<typeof publishedDocumentFields.superRefine>[0]>[1]

function requireImageWithAlt(document: { image?: string, imageAlt?: string }, context: RefinementContext) {
  if (Boolean(document.image) === Boolean(document.imageAlt)) {
    return
  }

  context.addIssue({
    code: 'custom',
    message: 'Document image and imageAlt must be provided together',
    path: document.image ? ['imageAlt'] : ['image']
  })
}

/** An off-site address a document's own fields link to, followed as authored. */
const offSiteLinkSchema = z.string().url().startsWith('https://')

/**
 * A keyboard from the Uses page, at `/uses/<file name>`. Its layout and keymap are the
 * two chavi-viz documents beside it, `<file name>.layout.json` and `.keymap.json`.
 */
export const keyboardSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  /** The strip under the title: what the board is made of, each with a short note. */
  specs: z.array(z.object({
    label: z.string().min(1),
    value: z.string().min(1),
    href: offSiteLinkSchema.optional(),
    note: z.string().min(1)
  }).strict()).min(1),
  /** What each Layer holds, in the keymap's order. The page shows the chosen one's. */
  layerNotes: z.array(z.string().min(1)).length(2)
}).strict()

/**
 * A project also says where its code and, if it has one, its running site live. The
 * Published detail links both from its margin; a post has neither.
 */
export const projectSchema = publishedDocumentFields.extend({
  sourceUrl: offSiteLinkSchema.optional(),
  liveUrl: offSiteLinkSchema.optional()
}).strict().superRefine(requireImageWithAlt)

export const postSchema = publishedDocumentFields.superRefine(requireImageWithAlt)

/** Each Route namespace's authoring contract, by the directory its Markdown lives in. */
export const publishedDocumentSchemas = {
  projects: projectSchema,
  posts: postSchema
} as const

export type PublishedCollection = keyof typeof publishedDocumentSchemas

/** The four sections. Home is not one: the site name in the header links there. */
const navigationItemSchema = z.object({
  label: z.enum(['Projects', 'Posts', 'About', 'Uses']),
  to: z.enum(['/projects', '/posts', '/about', '/uses'])
}).strict()

const linkSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1)
}).strict()

const datedRecordSchema = z.object({
  organization: z.string().min(1),
  role: z.string().min(1),
  dates: z.string().min(1)
}).strict()

const siteRecordSchema = z.object({
  kind: z.literal('site'),
  name: z.string().min(1),
  description: z.string().min(1),
  owner: z.string().min(1),
  url: z.string().url(),
  language: z.string().min(1),
  /** The social-card creator handle. No identity on any other service is inferred. */
  creatorHandle: z.string().regex(/^@[A-Za-z0-9_]+$/),
  /** The approved public profiles, and the only members of the `Person` graph. */
  profiles: z.array(z.string().url()).length(4)
  // The site record declared a Social preview fallback until every canonical route
  // gained a Social card of its own. Nothing falls back any more, so nothing here
  // describes one: `social-card.contract.ts` owns what a card is, and the page being
  // shared owns what it says.
}).strict()

const navigationRecordSchema = z.object({
  kind: z.literal('navigation'),
  items: z.array(navigationItemSchema).length(4)
}).strict()

const profileRecordSchema = z.object({
  kind: z.literal('profile'),
  name: z.string().min(1),
  role: z.string().min(1),
  employer: linkSchema,
  portrait: z.object({
    src: z.string().startsWith('/'),
    alt: z.string().min(1)
  }).strict(),
  technologies: z.array(z.string().min(1)).min(1)
}).strict()

const socialRecordSchema = z.object({
  kind: z.literal('socials'),
  links: z.array(z.object({
    id: z.enum(['email', 'github', 'linkedin', 'x', 'dev']),
    label: z.string().min(1),
    href: z.string().min(1)
  }).strict()).length(5)
}).strict()

/**
 * One employer, with the roles held there in the order they were held, so a promotion
 * is a second role rather than a second job. The aside is a short note set beside the
 * employer's name, such as its batch or who acquired it.
 */
const employmentSchema = z.object({
  organization: z.string().min(1),
  aside: z.string().min(1).optional(),
  roles: z.array(z.string().min(1)).min(1),
  dates: z.string().min(1)
}).strict()

const experienceRecordSchema = z.object({
  kind: z.literal('experience'),
  items: z.array(employmentSchema)
}).strict()

const volunteeringRecordSchema = z.object({
  kind: z.literal('volunteering'),
  items: z.array(datedRecordSchema)
}).strict()

const educationRecordSchema = z.object({
  kind: z.literal('education'),
  items: z.array(z.object({
    qualification: z.string().min(1),
    institution: z.string().min(1),
    dates: z.string().min(1)
  }).strict())
}).strict()

const publishedResumeRecordSchema = z.object({
  kind: z.literal('published-resume'),
  pdfUrl: z.literal('/resume.pdf'),
  markdownUrl: z.literal('/resume.md'),
  published: z.boolean()
}).strict()

export const portfolioDataSchema = z.discriminatedUnion('kind', [
  siteRecordSchema,
  navigationRecordSchema,
  profileRecordSchema,
  socialRecordSchema,
  experienceRecordSchema,
  volunteeringRecordSchema,
  educationRecordSchema,
  publishedResumeRecordSchema
])

export type PortfolioDataRecord = ReturnType<typeof portfolioDataSchema.parse>
