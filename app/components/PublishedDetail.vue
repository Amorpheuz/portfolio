<script setup lang="ts">
import type { PageCollectionItemBase } from '@nuxt/content'
import { figureTag } from '~~/lib/content.figures'
import PublishedFigure from '~/components/content/PublishedFigure.vue'
import PublishedH2 from '~/components/content/PublishedH2.vue'
import PublishedH3 from '~/components/content/PublishedH3.vue'
import PublishedPre from '~/components/content/PublishedPre.vue'
import { formatPublishedDate, selectContentsEntries, selectNeighbours } from '~/utils/publishedDocuments'

export interface PublishedDocument extends PageCollectionItemBase {
  title: string
  description: string
  slug: string
  publishedAt: string
  updatedAt?: string
  tags: string[]
  image?: string
  imageAlt?: string
  /** Where a project's code lives. Posts have none. */
  sourceUrl?: string
  /** Where a project runs, if it still does. Posts have none. */
  liveUrl?: string
}

const props = defineProps<{
  kind: 'project' | 'post'
  document: PublishedDocument
}>()

const { data: records } = await usePortfolioData()
const site = getPortfolioRecord(records.value, 'site')
const publishedKind = {
  project: {
    collection: 'projects',
    collectionLabel: 'Projects',
    collectionPath: '/projects',
    pagerLabel: 'More projects',
    schemaType: 'CreativeWork'
  },
  post: {
    collection: 'posts',
    collectionLabel: 'Posts',
    collectionPath: '/posts',
    pagerLabel: 'More posts',
    schemaType: 'BlogPosting'
  }
} as const
const kind = publishedKind[props.kind]
// What the body renders as, where the design departs from the framework's own prose.
const contentComponents = {
  // Headings link to their own id, so a section can be linked to directly; the owner
  // chose that, and its hover icon, over the design system's single-icon rule.
  h2: PublishedH2,
  h3: PublishedH3,
  pre: PublishedPre,
  // Every body image is a figure by the time it gets here; `content.figures.ts` paired
  // each one with the words the author wrote for it while the document was parsed.
  [figureTag]: PublishedFigure
}
const tagList = computed(() => props.document.tags.join(', '))
/*
 * Where a project's code and running site live, each named for where it goes. A source
 * off GitHub is called what it is rather than claiming a host it is not on.
 */
const marginLinks = computed(() => [
  ...props.document.sourceUrl
    ? [{
        label: new URL(props.document.sourceUrl).hostname === 'github.com' ? 'Source on GitHub' : 'Source code',
        href: props.document.sourceUrl
      }]
    : [],
  ...props.document.liveUrl ? [{ label: 'Live site', href: props.document.liveUrl }] : []
])
// The body's own headings, which the renderer has already collected and given ids to.
const contentsEntries = computed(() => selectContentsEntries(props.document.body?.toc?.links))
const pathOf = (slug: string) => `${kind.collectionPath}/${slug}`

// Only what the pager shows is fetched, so no neighbour's body joins this page's payload.
const { data: neighbours } = await useAsyncData(`${props.kind}-neighbours-${props.document.slug}`, async () => {
  const documents = await queryCollection(kind.collection)
    .where('draft', '=', false)
    .select('slug', 'title', 'publishedAt')
    .all()

  return selectNeighbours(documents, props.document.slug)
})

/** The pager's links, older first, leaving out the side the collection does not have. */
const pagerLinks = computed(() => ([
  { side: 'older', label: 'Older', document: neighbours.value?.older },
  { side: 'newer', label: 'Newer', document: neighbours.value?.newer }
] as const).flatMap(({ document, ...link }) => document ? [{ ...link, document }] : []))

// The frontmatter image is the social preview only: every project repeats it as its
// first screenshot, so the page itself never renders it.
usePageSeo(site, {
  title: props.document.title,
  description: props.document.description,
  path: pathOf(props.document.slug),
  schemaType: kind.schemaType,
  image: props.document.image,
  imageAlt: props.document.imageAlt,
  publishedAt: props.document.publishedAt,
  updatedAt: props.document.updatedAt,
  tags: props.document.tags
})
</script>

<template>
  <div class="published-detail">
    <!-- The words are fixed: tests find the way back by its name. -->
    <NuxtLink
      class="published-back back-link plain-link"
      :to="kind.collectionPath"
    >
      Back to {{ kind.collectionLabel }}
    </NuxtLink>

    <article class="published-document margin-grid">
      <h1 class="published-title page-title">
        {{ props.document.title }}
      </h1>

      <!--
        The margin column: what the page says about itself, and the way into its
        sections. It is one element so that the two travel together when it sticks.
      -->
      <div class="published-margin">
        <div class="published-metadata">
          <p class="published-metadata-date">
            <time :datetime="props.document.publishedAt">{{ formatPublishedDate(props.document.publishedAt) }}</time>
          </p>
          <p
            v-if="props.document.updatedAt"
            class="published-metadata-updated"
          >
            Updated <time :datetime="props.document.updatedAt">{{ formatPublishedDate(props.document.updatedAt) }}</time>
          </p>
          <p
            v-if="tagList"
            class="published-metadata-tags"
          >
            {{ tagList }}
          </p>
          <ul
            v-if="marginLinks.length"
            class="published-metadata-links"
          >
            <li
              v-for="link in marginLinks"
              :key="link.href"
            >
              <DestinationLink
                prose
                :href="link.href"
                :label="link.label"
              />
            </li>
          </ul>
        </div>

        <!-- A document with fewer than two headings has no contents to offer. -->
        <PublishedContents
          v-if="contentsEntries.length"
          :entries="contentsEntries"
        />
      </div>

      <div class="published-body">
        <p class="published-lede">
          {{ props.document.description }}
        </p>
        <ContentRenderer
          class="published-prose"
          :value="props.document"
          :components="contentComponents"
        />
      </div>
    </article>

    <!--
      Each side keeps its own column while the two sit side by side, so a lone newer
      document still reads on the right and a lone older one on the left. The space between label and title is for the
      accessible name; the flex column lays the two out without it.
    -->
    <nav
      v-if="pagerLinks.length"
      class="published-pager"
      :aria-label="kind.pagerLabel"
    >
      <NuxtLink
        v-for="link in pagerLinks"
        :key="link.side"
        class="plain-link"
        :class="`published-pager-${link.side}`"
        :to="pathOf(link.document.slug)"
      >
        <span class="published-pager-label">{{ link.label }}</span>{{ ' ' }}<span class="published-pager-title">{{ link.document.title }}</span>
      </NuxtLink>
    </nav>
  </div>
</template>

<style scoped>
/*
 * The Published detail as the design system's Build handoff lays it out: the way back,
 * then the title as the page's one large line across the frame; the dates and tags in
 * the 200px margin; the lede and the body in the 624px reading column; and the pager to
 * the neighbouring documents under the text. Below 920px the margin folds and the
 * metadata sits under the title.
 *
 * An identifier with no wrap opportunity (a workflow file path, a bare URL) is
 * legitimate authored prose, but a browser widens the document rather than break one,
 * which hands a 360px visitor a scrollbar over the whole page. `anywhere` breaks it and
 * lets the grid's columns keep their widths. Code blocks keep `white-space: pre`, which
 * gives this nothing to act on, so they scroll inside their own frame instead.
 */
.published-detail {
  /*
   * How far below the top of the viewport the frame parks what the reader is pointed
   * at. The margin column rests there while the page scrolls, and an anchor jump leaves
   * its heading there, so the contents list and the section it points to line up. Stated
   * once because the two cannot disagree without the list pointing off its own mark.
   */
  --reading-offset: 24px;

  display: flex;
  flex-direction: column;
  /* The header to the way back, as far as every other page's first line: `main.css`. */
  padding-top: var(--page-top);
  overflow-wrap: anywhere;
}

/* What it reads like is `back-link`, in `app/assets/css/main.css`; this is where it sits. */
.published-back {
  align-self: flex-start;
}

/*
 * The shared margin grid, aligned to `start` rather than to the first baseline: the
 * margin column sticks, so it has to begin at the top of the text rather than be hung
 * from a baseline it scrolls away from. The metadata pads itself back level with the
 * lede instead.
 */
.published-document {
  align-items: start;
  margin-top: 16px;
}

/*
 * The title stands off what follows it by the design system's `space-40`, the page
 * title to the body under it, and by `space-32` once the margin folds, as every other
 * page's title does. The grid sets no row gap, so the title's margin is the whole of it.
 */
.published-title {
  grid-column: 1 / -1;
  margin: 0 0 var(--space-40);
  text-wrap: balance;
}

/*
 * The margin column keeps up with the reading: it sticks at the reading offset below
 * the top of the viewport, so the contents list is there whenever the reader wants it. It travels
 * inside its own grid area, which ends where the text does, so it stops well above the
 * pager and the footer rather than riding over them.
 */
.published-margin {
  position: sticky;
  top: var(--reading-offset);
  grid-column: 1;
}

/* Nudged down so the 14px date sits level with the lede's first line. */
.published-metadata {
  padding-top: 5px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-subtle);
  font-variant-numeric: lining-nums tabular-nums;
}

.published-metadata p {
  margin: 0;
}

.published-metadata p + p {
  margin-top: 4px;
}

.published-metadata .published-metadata-date {
  color: var(--ink-secondary);
}

.published-metadata .published-metadata-tags {
  margin-top: 16px;
}

/* Links in the margin are marked as prose links are, so they read as links among the notes. */
.published-metadata-links {
  margin-top: 16px;
}

.published-metadata-links li + li {
  margin-top: 4px;
}

.published-body {
  grid-column: 2;
  min-width: 0;
}

.published-lede {
  margin: 0 0 36px;
  font-size: 20px;
  line-height: 1.45;
  color: var(--ink-muted);
  text-wrap: pretty;
}

/*
 * The design system's prose: `text-body` in the reading column, headings on the scale,
 * each heading closer to what follows it than to what precedes it. Margins collapse, so
 * each element states the space it wants and the larger of two neighbours wins.
 */
.published-prose {
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink);
}

.published-prose > :deep(:first-child) {
  margin-top: 0;
}

.published-prose > :deep(:last-child) {
  margin-bottom: 0;
}

.published-prose :deep(p) {
  /* The design system's `space-20` between paragraphs, at every width. */
  margin: var(--space-20) 0;
  line-height: inherit;
  text-wrap: pretty;
}

.published-prose :deep(h2) {
  margin: 52px 0 16px;
  font-size: 24px;
  font-weight: 500;
  line-height: 1.25;
  color: var(--ink);
}

.published-prose :deep(h3) {
  margin: 44px 0 12px;
  font-size: 20px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--ink);
}

.published-prose :deep(h2 + h3) {
  margin-top: 24px;
}

/*
 * Where an anchor jump leaves a heading. The framework clears a sticky header with it,
 * and sets a different distance per heading level; this header does not travel with the
 * page, so a jumped-to section was landing 112px down for no reason a reader could see.
 * The frame states its own instead, level with the contents list.
 */
.published-prose :deep(:is(h2, h3)) {
  scroll-margin-top: var(--reading-offset);
}

.published-prose :deep(:is(ul, ol)) {
  margin: 20px 0;
  padding-left: 22px;
}

.published-prose :deep(li) {
  margin: 0;
  padding-left: 4px;
  line-height: inherit;
}

.published-prose :deep(li + li) {
  margin-top: 8px;
}

.published-prose :deep(li > :is(ul, ol)) {
  margin: 8px 0 0;
}

.published-prose :deep(li > p) {
  margin: 0;
}

.published-prose :deep(li::marker) {
  color: var(--accent);
}

/*
 * Quoted passages. The design system names no quotation and reserves italic for figure
 * captions, so the framework's italic quote stays upright here and is set off by an
 * indent and the rule colour alone.
 */
.published-prose :deep(blockquote) {
  margin: 20px 0;
  padding-left: 20px;
  border-left: 2px solid var(--rule);
  font-style: normal;
  color: var(--ink-secondary);
}

.published-prose :deep(hr) {
  margin: 40px 0;
}

/*
 * CodeBlock's type and ink. Its Ground, padding and marked lines are the `pre` recipe's
 * in `app.config.ts`, which is also where the framework's hairline border is retired.
 */
.published-prose :deep(pre) {
  font-size: 14px;
  line-height: 1.55;
  color: var(--ink-secondary);
}

/*
 * The pager stands `space-48` under the body at every width. The body's last element
 * sets no bottom margin and the frame is a flex column, so this is the whole of it.
 */
.published-pager {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 32px;
  margin: var(--space-48) 0 0 var(--column-indent);
  padding-top: 28px;
  border-top: 1px solid var(--rule);
}

.published-pager a {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.published-pager-older {
  grid-column: 1;
}

.published-pager-newer {
  grid-column: 2;
  text-align: right;
}

.published-pager-label {
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-subtle);
}

.published-pager-title {
  font-size: 18px;
  line-height: 1.4;
  color: var(--accent);
}

/* Below 920px the margin folds: the metadata runs under the title as one wrapped line. */
@media (max-width: 919px) {
  .published-title {
    margin-bottom: var(--space-32);
  }

  /* Folded, the column is a band under the title rather than something to keep in view. */
  .published-margin {
    position: static;
  }

  .published-metadata {
    display: flex;
    flex-wrap: wrap;
    column-gap: 16px;
    padding-top: 0;
  }

  .published-metadata p + p,
  .published-metadata .published-metadata-tags {
    margin-top: 0;
  }

  /* The links take a line of their own under the wrapped metadata, side by side. */
  .published-metadata-links {
    display: flex;
    flex-basis: 100%;
    flex-wrap: wrap;
    column-gap: 16px;
    margin-top: 8px;
  }

  .published-metadata-links li + li {
    margin-top: 0;
  }

  .published-body {
    grid-column: 1;
    margin-top: 32px;
  }

  .published-lede {
    margin-bottom: 28px;
  }

  .published-prose :deep(h2) {
    margin: 44px 0 14px;
    font-size: 22px;
  }

  .published-prose :deep(h3) {
    margin: 40px 0 10px;
  }

  .published-prose :deep(h2 + h3) {
    margin-top: 20px;
  }

}

/* Below 600px the pager stacks and both its links are left-aligned. */
@media (max-width: 599px) {
  .published-document {
    margin-top: 4px;
  }

  .published-prose :deep(pre) {
    font-size: 13px;
  }

  /* On a phone each is a 44px target, and the targets set the spacing. */
  .published-metadata-links {
    margin-top: 0;
  }

  .published-metadata-links a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-target);
  }

  .published-pager {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 20px;
    padding-top: 24px;
  }

  .published-pager a {
    gap: 2px;
  }

  .published-pager-newer {
    grid-column: 1;
    text-align: left;
  }
}
</style>
