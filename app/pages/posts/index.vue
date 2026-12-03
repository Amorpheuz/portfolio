<script setup lang="ts">
import type { PostsCollectionItem } from '@nuxt/content'
import type { CollectionSummary } from '~/components/CollectionIndex.vue'

/**
 * What a post row shows; the body stays out of the page's payload. A post row renders
 * no technologies, so its tags are left behind with the body rather than sent and
 * ignored.
 */
function toRow({ slug, title, description, publishedAt }: PostsCollectionItem): CollectionSummary {
  return { slug, title, description, publishedAt }
}

const { data: records } = await usePortfolioData()
const { data: posts } = await useAsyncData('posts-published', async () =>
  (await queryPublishedPosts()).map(toRow))
const site = getPortfolioRecord(records.value, 'site')
const title = 'Posts'
const description = 'Technical writing by Yash Dave about open source, developer tooling, and software projects.'

usePageSeo(site, { title, description, path: '/posts', schemaType: 'WebPage' })
</script>

<template>
  <CollectionIndex
    kind="posts"
    :title="title"
    :description="description"
    :items="posts ?? []"
  />
</template>
