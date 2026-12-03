<script setup lang="ts">
import { NuxtLink, ProseA } from '#components'
import { newTabLabel, newTabTarget, opensInNewTab } from '~~/lib/content.links'

/**
 * A link a component writes, which decides for itself whether it opens a new tab.
 *
 * It is the same rule the content transformer applies to every link authored in
 * Markdown (`content.links.ts`), so a destination behaves the same whether a document
 * links to it or the frame does. One that leaves the site opens a tab of its own, and
 * its accessible name ends by saying so; one that stays is left to the router.
 *
 * The words are a prop rather than a slot so that the name is built from exactly what
 * the link shows, which is what lets a reader who says what they see reach it by voice.
 *
 * `prose` draws it as a prose link, underlined at rest, where it sits among words. It
 * is otherwise drawn as the caller marks it, which is usually `plain-link`.
 */
const props = defineProps<{
  href: string
  label: string
  prose?: boolean
}>()

const { siteOrigin } = useRuntimeConfig().public

/*
 * The target is all a new-tab link needs to say. Both link components read one as
 * leaving the site: they keep the router off it, which matters for the resume, a
 * document the site serves itself that would otherwise be navigated to as a page, and
 * they give it `rel="noopener noreferrer"` themselves when no `rel` is passed.
 */
const newTabAttributes = computed(() => opensInNewTab(props.href, siteOrigin)
  ? { 'target': newTabTarget, 'aria-label': newTabLabel(props.label) }
  : {})
</script>

<template>
  <component
    :is="props.prose ? ProseA : NuxtLink"
    :href="props.href"
    v-bind="newTabAttributes"
  >
    {{ props.label }}
  </component>
</template>
