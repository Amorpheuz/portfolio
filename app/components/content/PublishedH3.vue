<script setup lang="ts">
import type { VNode } from 'vue'

/**
 * A body subheading that links to itself, so a reader can link to a section directly.
 *
 * The framework wraps the whole heading in that link, which a heading the author
 * already put a link inside cannot take: an `a` inside an `a` is invalid, the browser's
 * parser rewrites it, and the page then hydrates against markup that no longer matches
 * what was rendered. The corpus has one such heading ("How does
 * .github/workflows/commiticons.yml work?"), so a heading carrying a link of its own
 * keeps it and goes without the self-link.
 */
defineProps<{
  id?: string
}>()

const slots = defineSlots<{
  default(): VNode[]
}>()

/** Anything with an `href`, whichever component the renderer built the link from. */
function carriesLink(nodes: readonly unknown[]): boolean {
  return nodes.some((node) => {
    const vnode = node as VNode

    if (vnode?.props?.href !== undefined) {
      return true
    }

    return Array.isArray(vnode?.children) ? carriesLink(vnode.children) : false
  })
}

const anchor = computed(() => !carriesLink(slots.default?.() ?? []))
</script>

<template>
  <ProseH3
    :id="id"
    :anchor="anchor"
  >
    <slot />
  </ProseH3>
</template>
