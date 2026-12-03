<script setup lang="ts">
const route = useRoute()
const slug = Array.isArray(route.params.slug) ? route.params.slug[0] : route.params.slug

const { data: project } = await useAsyncData(`project-${slug}`, () => queryCollection('projects')
  .where('slug', '=', slug)
  .where('draft', '=', false)
  .first())

if (!project.value) {
  throw createError({ statusCode: 404, statusMessage: 'Project not found' })
}
</script>

<template>
  <PublishedDetail
    kind="project"
    :document="project!"
  />
</template>
