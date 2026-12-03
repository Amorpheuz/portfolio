<script setup lang="ts">
const { data: page } = await useAsyncData('page-about', () => queryCollection('pages').path('/about').first())
const { data: records } = await usePortfolioData()

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'About page not found' })
}

// The authored biography in two parts: its title, which crosses the frame, and the
// paragraphs after it, which the margin names.
const [titleLine, ...biography] = page.value.body.value
const title = { type: 'minimark', value: [titleLine] }
const biographyCopy = { type: 'minimark', value: biography }

const site = getPortfolioRecord(records.value, 'site')
const profile = getPortfolioRecord(records.value, 'profile')
const experience = getPortfolioRecord(records.value, 'experience')
const volunteering = getPortfolioRecord(records.value, 'volunteering')
const education = getPortfolioRecord(records.value, 'education')

// The profile's curated order, as one comma list. Home no longer names the
// technologies, so this is where they are published.
const technologies = profile.technologies.join(', ')

/**
 * The roles held at one employer, in the order they were held: "Software Engineer, then
 * Senior Software Engineer". With more than one, each title's spaces are non-breaking,
 * so a narrow column breaks the line between titles rather than inside one.
 */
function describeRoles(roles: readonly string[]): string {
  if (roles.length === 1) {
    return roles[0]!
  }

  return roles.map(role => role.replaceAll(' ', '\u00A0')).join(', then ')
}

/** One row of a record section; only an employer carries an aside. */
interface RecordRow {
  title: string
  aside?: string
  description: string
  dates: string
}

/**
 * The records About holds in full, each row naming what was held and where, with its
 * dates. Home lists only the most recent jobs, and in the other order — the role first,
 * because there the employer is the quieter half.
 */
const recordSections: { id: string, title: string, items: RecordRow[] }[] = [
  {
    id: 'experience',
    title: 'Experience',
    items: experience.items.map(item => ({
      title: item.organization,
      aside: item.aside,
      description: describeRoles(item.roles),
      dates: item.dates
    }))
  },
  {
    id: 'volunteering',
    title: 'Volunteering',
    items: volunteering.items.map(item => ({
      title: item.organization,
      description: item.role,
      dates: item.dates
    }))
  },
  {
    id: 'education',
    title: 'Education',
    items: education.items.map(item => ({
      title: item.qualification,
      description: item.institution,
      dates: item.dates
    }))
  }
]

usePageSeo(site, {
  title: page.value.title,
  description: page.value.description,
  path: '/about',
  schemaType: 'WebPage'
})
</script>

<template>
  <div class="page-sections">
    <!--
      The authored biography: its title crosses the frame, then its opening paragraph
      reads as the lede and the rest as prose, in the text column with a name in the
      margin. The name is set like the sections' names below but is not a heading: it
      names the paragraphs rather than opening a section. No portrait — the design
      carries the page on its type.
    -->
    <section
      class="about-introduction page-opening"
      aria-label="Introduction"
    >
      <ContentRenderer :value="title" />
      <div class="about-biography margin-grid">
        <div class="margin-name">
          Biography
        </div>
        <ContentRenderer
          class="about-biography-copy"
          :value="biographyCopy"
        />
      </div>
    </section>

    <MarginSection title="Technologies">
      <p class="about-technologies">
        {{ technologies }}
      </p>
    </MarginSection>

    <MarginSection
      v-for="section in recordSections"
      :key="section.id"
      :title="section.title"
    >
      <ol>
        <IndexRow
          v-for="item in section.items"
          :key="`${item.title}-${item.dates}`"
          variant="role"
          two-line
          :title="item.title"
          :aside="item.aside"
          :description="item.description"
          :date="item.dates"
        />
      </ol>
    </MarginSection>
  </div>
</template>

<style scoped>
/*
 * About as the design system's Build handoff lays out an editorial page: the title as
 * the page's one large line, the biography's first paragraph as the lede and the rest
 * as prose, then the records as margin sections. The rhythm between them is
 * `page-sections`, in `app/assets/css/main.css`.
 */

/*
 * The title stands off the biography by the design system's `space-40`, the page title
 * to the body below it. The name and the paragraphs are the grid's two cells, aligned
 * on the lede's first baseline, so the grid's row gap is only ever the name to the
 * lede, and the paragraphs space themselves: the design system's `space-20` between
 * paragraphs, the lede included, set by the column's gap alone.
 */
.about-introduction :deep(h1) {
  margin: 0 0 var(--space-40);
  text-wrap: balance;
}

.about-biography-copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-20);
}

.about-biography-copy :deep(p) {
  margin: 0;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink);
  text-wrap: pretty;
}

/*
 * The biography opens with what a lede is elsewhere on the site — the one paragraph
 * that says what the page is — so it is set as one.
 */
.about-biography-copy :deep(p:first-of-type) {
  font-size: 20px;
  line-height: 1.45;
  color: var(--ink-muted);
}

/* One comma list, in the navigation's ink: a line of prose, not a row of badges. */
.about-technologies {
  margin: 0;
  font-size: 18px;
  line-height: 1.6;
  color: var(--ink-secondary);
}

/*
 * Below 920px the title stands off the biography as Home's opening line does, and the
 * name sits just above the lede, as Home's names sit above their paragraphs.
 */
@media (max-width: 919px) {
  .about-introduction :deep(h1) {
    margin-bottom: var(--space-32);
  }

  .about-biography {
    row-gap: 8px;
  }
}
</style>
