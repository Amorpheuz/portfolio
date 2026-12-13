<script setup lang="ts">
import type { PageCollectionItemBase } from '@nuxt/content'
import { usesSectionTag } from '~~/lib/content.uses'
import MarginSection from '~/components/MarginSection.vue'

/**
 * A document whose lists name a thing and describe it: Uses itself, and the keyboards
 * under it. Each list was paired into a definition list while the document was parsed
 * (`content.uses.ts`), and each section named so that it reaches the page as the same
 * margin section every other page's sections are.
 */
const props = defineProps<{
  document: PageCollectionItemBase
}>()

const contentComponents = { [usesSectionTag]: MarginSection }
</script>

<template>
  <ContentRenderer
    class="uses-document"
    :value="props.document"
    :components="contentComponents"
  />
</template>

<style scoped>
/*
 * A sentence a section opens with, above its list — the browser one names the browsers
 * the extensions are for. It reads as body text rather than as an entry.
 */
.uses-document :deep(.margin-section-body > p) {
  margin: 0 0 20px;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink-secondary);
  text-wrap: pretty;
}

/* A section that is only words ends with them, so the page's gap is the whole of it. */
.uses-document :deep(.margin-section-body > p:last-child) {
  margin-bottom: 0;
}

/*
 * The design system's DefinitionList: a 176px name column and the description beside
 * it, aligned on their first baseline.
 */
.uses-document :deep(dl) {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
}

.uses-document :deep(dl > div) {
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr);
  column-gap: 24px;
  align-items: baseline;
}

.uses-document :deep(dt) {
  margin: 0;
  font-size: 18px;
  line-height: 1.4;
  color: var(--ink);
}

.uses-document :deep(dd) {
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  color: var(--ink-muted);
}

/* The shells the Terminal entry runs, the one entry that lists anything of its own. */
.uses-document :deep(dd ul) {
  margin: 8px 0 0;
  padding-left: 20px;
}

.uses-document :deep(dd li + li) {
  margin-top: 4px;
}

.uses-document :deep(dd li::marker) {
  color: var(--accent);
}

/* Below 600px the description drops under its name, and the entries stand further apart. */
@media (max-width: 599px) {
  .uses-document :deep(dl) {
    gap: 18px;
  }

  .uses-document :deep(dl > div) {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
}
</style>
