<script setup lang="ts">
const { data: page } = await useAsyncData('page-uses', () => queryCollection('pages').path('/uses').first())
const { data: records } = await usePortfolioData()

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Uses page not found' })
}

const site = getPortfolioRecord(records.value, 'site')

usePageSeo(site, {
  title: page.value.title,
  description: page.value.description,
  path: '/uses',
  schemaType: 'WebPage'
})
</script>

<template>
  <UsesDocument
    class="uses page-sections"
    :document="page!"
  />
</template>

<style scoped>
/*
 * Uses as the design system's Build handoff lays out an editorial page: the title as
 * the page's one large line, the introduction in the text column with "Setup" in the
 * margin, then one margin section per group of tools, each a DefinitionList, which
 * `UsesDocument` draws. The rhythm between them is `page-sections`, in
 * `app/assets/css/main.css`.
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
</style>
