<script setup lang="ts">
const route = useRoute()
const slug = Array.isArray(route.params.slug) ? route.params.slug[0] : route.params.slug

const { data: post } = await useAsyncData(`post-${slug}`, () => queryCollection('posts')
  .where('slug', '=', slug)
  .where('draft', '=', false)
  .first())

if (!post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Post not found' })
}
</script>

<template>
  <PublishedDetail
    kind="post"
    :document="post!"
  />
</template>
