<script setup lang="ts">
import type { ProjectsCollectionItem } from '@nuxt/content'
import type { CollectionSummary } from '~/components/CollectionIndex.vue'

/** What a project row shows; the body stays out of the page's payload. */
function toRow({ slug, title, description, publishedAt, tags }: ProjectsCollectionItem): CollectionSummary {
  return { slug, title, description, publishedAt, tags }
}

const { data: records } = await usePortfolioData()
const { data: projects } = await useAsyncData('projects-published', async () =>
  (await queryPublishedProjects()).map(toRow))
const site = getPortfolioRecord(records.value, 'site')
const title = 'Projects'
const description = 'Projects by Yash Dave spanning web applications, content systems, developer automation, and software experiments.'

usePageSeo(site, { title, description, path: '/projects', schemaType: 'WebPage' })
</script>

<template>
  <CollectionIndex
    kind="projects"
    :title="title"
    :description="description"
    :items="projects ?? []"
  />
</template>
