<script setup lang="ts">
import type { KeymapInput, LayoutInput } from 'chavi-viz'

const route = useRoute()
const slug = Array.isArray(route.params.slug) ? route.params.slug[0] : route.params.slug
const path = `/uses/${slug}`

// Each board's two chavi-viz documents, committed beside the Markdown that describes it.
const boards = import.meta.glob('../../../content/keyboards/*.json', { eager: true, import: 'default' })
function boardDocument(kind: 'layout' | 'keymap') {
  const document = boards[`../../../content/keyboards/${slug}.${kind}.json`]

  if (!document) {
    throw new Error(`content/keyboards/${slug}.md needs ${slug}.${kind}.json beside it`)
  }

  return document
}

const { data: keyboard } = await useAsyncData(`keyboard-${slug}`, () => queryCollection('keyboards').path(path).first())
const { data: records } = await usePortfolioData()

if (!keyboard.value) {
  throw createError({ statusCode: 404, statusMessage: 'Keyboard not found' })
}

usePageSeo(getPortfolioRecord(records.value, 'site'), {
  title: keyboard.value.title,
  description: keyboard.value.description,
  path,
  schemaType: 'WebPage'
})
</script>

<template>
  <div class="keyboard">
    <NuxtLink
      class="keyboard-back back-link plain-link"
      to="/uses"
    >
      Back to Uses
    </NuxtLink>

    <h1 class="keyboard-title page-title">
      {{ keyboard!.title }}
    </h1>
    <p class="keyboard-lede">
      {{ keyboard!.description }}
    </p>

    <div class="keyboard-sections">
      <dl class="keyboard-specs">
        <div
          v-for="spec in keyboard!.specs"
          :key="spec.label"
        >
          <dt>{{ spec.label }}</dt>
          <dd class="keyboard-spec-value">
            <DestinationLink
              v-if="spec.href"
              prose
              :href="spec.href"
              :label="spec.value"
            />
            <template v-else>
              {{ spec.value }}
            </template>
          </dd>
          <dd class="keyboard-spec-note">
            {{ spec.note }}
          </dd>
        </div>
      </dl>

      <KeyboardKeymap
        :layout="boardDocument('layout') as LayoutInput"
        :keymap="boardDocument('keymap') as KeymapInput"
        :layer-notes="keyboard!.layerNotes"
      />

      <UsesDocument
        class="keyboard-sections"
        :document="keyboard!"
      />
    </div>
  </div>
</template>

<style scoped>
/*
 * One keyboard: the way back, its name as the page's one large line, the lede, then
 * what it is made of, its keymap across the whole frame, and the authored sections on
 * the margin grid.
 */
.keyboard {
  display: flex;
  flex-direction: column;
  padding-top: var(--page-top);
}

.keyboard-back {
  align-self: flex-start;
}

/* Closer than `space-40`, because what follows is the lede that finishes the title, not the body. */
.keyboard-title {
  margin: var(--space-16) 0 var(--space-20);
  text-wrap: balance;
}

.keyboard-lede {
  max-width: var(--column-text);
  margin: 0 0 var(--space-48);
  font-size: 20px;
  line-height: 1.45;
  color: var(--ink-muted);
  text-wrap: pretty;
}

.keyboard-sections {
  display: flex;
  flex-direction: column;
  gap: var(--space-72);
}

.keyboard-specs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
  margin: 0;
}

.keyboard-specs dt,
.keyboard-spec-note {
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-subtle);
}

.keyboard-specs dd {
  margin: 4px 0 0;
}

.keyboard-spec-value {
  font-size: 18px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--ink);
}

.keyboard-spec-note {
  color: var(--ink-muted);
}

@media (max-width: 919px) {
  .keyboard-specs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 599px) {
  .keyboard-title {
    margin-top: 4px;
  }
}
</style>
