<script setup lang="ts">
import {
  formatPublishedDateWithinYear,
  formatPublishedMonthWithinYear,
  groupPublishedByYear
} from '~/utils/publishedDocuments'

/**
 * What a Collection index row shows of a document. The body and the frontmatter image
 * both stay out of it: no row renders a picture, so none reaches the page's payload.
 */
export interface CollectionSummary {
  slug: string
  title: string
  description: string
  publishedAt: string
  /** A project's technologies. A post row renders none, so a post summary carries none. */
  tags?: string[]
}

const props = defineProps<{
  kind: 'projects' | 'posts'
  title: string
  description: string
  items: CollectionSummary[]
}>()

/**
 * Everything that differs between the two collections, in one place, so the kind is
 * decoded once rather than at each of the four points that used to ask.
 *
 * `formatDate` is what the year section leaves to the row: the section already carries
 * the year, so a project gives its month and a post its day and month.
 */
const collectionKind = {
  projects: { variant: 'project', singular: 'project', formatDate: formatPublishedMonthWithinYear },
  posts: { variant: 'post', singular: 'post', formatDate: formatPublishedDateWithinYear }
} as const

const collection = computed(() => collectionKind[props.kind])
const emptyMessage = computed(() => `No ${props.kind} have been published yet.`)
const years = computed(() => groupPublishedByYear(props.items))
// Counted off the sections rather than off what was handed in, so the count can never
// disagree with the rows underneath it about what the page publishes.
const count = computed(() => years.value.reduce((total, year) => total + year.documents.length, 0))
const countLabel = computed(() => `${count.value} ${count.value === 1 ? collection.value.singular : props.kind}`)
</script>

<template>
  <div class="collection-index page-sections">
    <!--
      The page's one large line, then its description as the lede with the count beside
      it in the margin. Both are the Collection index's own words, unchanged.
    -->
    <div>
      <h1 class="page-title page-opening-title">
        {{ props.title }}
      </h1>
      <div class="collection-introduction margin-grid">
        <p class="page-opening-label">
          {{ countLabel }}
        </p>
        <p class="page-opening-lede">
          {{ props.description }}
        </p>
      </div>
    </div>

    <MarginSection
      v-for="year in years"
      :key="year.year"
      :title="year.year"
    >
      <ol>
        <IndexRow
          v-for="item in year.documents"
          :key="item.slug"
          :variant="collection.variant"
          :title="item.title"
          :to="`/${props.kind}/${item.slug}`"
          :description="item.description"
          :tags="item.tags"
          :date="collection.formatDate(item.publishedAt)"
          :datetime="item.publishedAt"
        />
      </ol>
    </MarginSection>

    <!-- An empty collection says so once, in place of the rows it has none of. -->
    <p
      v-if="!years.length"
      class="column-note"
    >
      {{ emptyMessage }}
    </p>
  </div>
</template>

<style scoped>
/*
 * The Collection index as the design system's Build handoff lays it out: the title as
 * the page's one large line across the frame, the description as the lede with the
 * count in the margin beside it, then one margin section per year. The opening itself
 * is `page-opening-title`, `page-opening-label` and `page-opening-lede` in
 * `app/assets/css/main.css`, which the Missing route opens with too; the count needs
 * no nudge to sit level with the lede, because that grid is baseline-aligned. The
 * sections stand 104px apart on the full frame and 72px once it folds, as Home's do.
 */
@media (max-width: 919px) {
  /*
   * Folded, the count is a band under the title rather than something beside the lede,
   * and it needs room not to read as the lede's first line. The Published detail folds
   * its dates and tags the same way.
   */
  .collection-introduction {
    row-gap: 16px;
  }
}
</style>
