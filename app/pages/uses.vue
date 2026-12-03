<script setup lang="ts">
import { usesSectionTag } from '~~/lib/content.uses'
import MarginSection from '~/components/MarginSection.vue'

const { data: page } = await useAsyncData('page-uses', () => queryCollection('pages').path('/uses').first())
const { data: records } = await usePortfolioData()

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Uses page not found' })
}

const site = getPortfolioRecord(records.value, 'site')

/*
 * Each tool list was paired into a definition list while the document was parsed
 * (`content.uses.ts`), and each section named so that it reaches the page as the same
 * margin section every other page's sections are.
 */
const contentComponents = { [usesSectionTag]: MarginSection }

usePageSeo(site, {
  title: page.value.title,
  description: page.value.description,
  path: '/uses',
  schemaType: 'WebPage'
})
</script>

<template>
  <ContentRenderer
    class="uses page-sections"
    :value="page!"
    :components="contentComponents"
  />
</template>

<style scoped>
/*
 * Uses as the design system's Build handoff lays out an editorial page: the title as
 * the page's one large line, the introduction in the text column with "Setup" in the
 * margin, then one margin section per group of tools, each a DefinitionList. The rhythm
 * between them is `page-sections`, in `app/assets/css/main.css`.
 *
 * Every selector reaches into the rendered document, because the page is the authored
 * one throughout: what this file styles is the shape `content.uses.ts` put it in.
 */

/*
 * The title stands off the introduction by the design system's `space-40`, the page
 * title to the body below it, as on About. The name and the copy are the grid's two
 * cells, aligned on the introduction's first baseline, so the grid's row gap is only
 * ever the name to the copy, and the paragraphs space themselves.
 */
.uses :deep(.uses-opening h1) {
  margin: 0 0 var(--space-40);
  text-wrap: balance;
}

.uses :deep(.uses-introduction-copy) {
  display: flex;
  flex-direction: column;
  /* The design system's `space-20` between paragraphs, should the introduction run to two. */
  gap: var(--space-20);
}

/*
 * Uses opens with an introduction rather than with a lede: it says what the page is
 * for in reading text, and the one large line above it carries the page on its own.
 */
.uses :deep(.uses-introduction-copy p) {
  margin: 0;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink);
  text-wrap: pretty;
}

/*
 * A sentence a section opens with, above its list — the browser one names the browsers
 * the extensions are for. It reads as body text rather than as an entry.
 */
.uses :deep(.margin-section-body > p) {
  margin: 0 0 20px;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink-secondary);
  text-wrap: pretty;
}

/*
 * The design system's DefinitionList: a 176px name column and the description beside
 * it, aligned on their first baseline.
 */
.uses :deep(dl) {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
}

.uses :deep(dl > div) {
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr);
  column-gap: 24px;
  align-items: baseline;
}

.uses :deep(dt) {
  margin: 0;
  font-size: 18px;
  line-height: 1.4;
  color: var(--ink);
}

.uses :deep(dd) {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: var(--ink-muted);
}

/* The shells the Terminal entry runs, the one entry that lists anything of its own. */
.uses :deep(dd ul) {
  margin: 8px 0 0;
  padding-left: 20px;
}

.uses :deep(dd li + li) {
  margin-top: 4px;
}

.uses :deep(dd li::marker) {
  color: var(--accent);
}

/*
 * Below 920px the title stands off the introduction by `space-32`, and the name sits
 * just above the copy, as About's and Home's names sit above their paragraphs.
 */
@media (max-width: 919px) {
  .uses :deep(.uses-opening h1) {
    margin-bottom: var(--space-32);
  }

  .uses :deep(.uses-introduction) {
    row-gap: 8px;
  }
}

/* Below 600px the description drops under its name, and the entries stand further apart. */
@media (max-width: 599px) {
  .uses :deep(dl) {
    gap: 18px;
  }

  .uses :deep(dl > div) {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
}
</style>
