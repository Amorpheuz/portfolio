<script setup lang="ts">
import type { NuxtError } from '#app'

/**
 * The error the framework is rendering. The page's words are fixed — a visitor is told
 * the same thing whatever the boundary caught — but its code is the response's own, so
 * the one line that states a number cannot state a false one.
 */
const props = defineProps<{
  error: NuxtError
}>()

/**
 * This page renders instead of `app.vue`, so it never runs a content query and cannot
 * read the site record the way a route does. It states the site's name itself, once,
 * for both the document title and the header;
 * `tests/contracts/discovery-contract.test.ts` reconciles it with
 * `content/data/site.yml` so the two cannot drift apart.
 */
const siteName = 'Yash Dave'

const statusLabel = computed(() => `Error ${props.error.statusCode}`)

// One title, crawler protection, and no canonical or social metadata that could
// compete with a real resource.
useHead({
  title: `Page not found - ${siteName}`,
  meta: [{ name: 'robots', content: 'noindex, follow' }]
})
</script>

<template>
  <UApp>
    <!--
      The site name alone: a way home rather than a second navigation. The shell's
      header is not reached from here, so this page writes the one line of chrome it
      keeps.
    -->
    <header class="missing-header frame">
      <NuxtLink
        class="site-name plain-link"
        to="/"
      >
        {{ siteName }}
      </NuxtLink>
    </header>

    <main
      id="main-content"
      class="page-sections frame"
    >
      <div>
        <h1 class="page-title page-opening-title">
          Page not found
        </h1>
        <div class="missing-opening margin-grid">
          <p class="page-opening-label">
            {{ statusLabel }}
          </p>
          <div class="missing-message">
            <p class="page-opening-lede">
              That URL does not point to a page, project, post, or document on this site.
            </p>

            <!-- The words are fixed: tests find the way home by its name. -->
            <NuxtLink
              class="missing-back back-link plain-link"
              to="/"
            >
              Back to Home
            </NuxtLink>
          </div>
        </div>
      </div>
    </main>
  </UApp>
</template>

<style scoped>
/*
 * The Missing route as the design system's Build handoff lays it out: the site name as
 * the page's only header, "Page not found" as its one large line across the frame, the
 * code in the 200px margin, and the message and the way home in the 624px reading
 * column. The opening is the shared one in `app/assets/css/main.css`, which the
 * Collection index opens with too, so a visitor who lands here has arrived at a page of
 * the same site rather than at a different kind of document.
 */
.missing-header {
  display: flex;
  align-items: center;
  min-height: var(--header-height);
}

/*
 * The message and the way home share the reading column's one cell, so the grid holds
 * only the code and the message and the code hangs from the message's first baseline.
 * The way home stands `space-32` under the message at every width, set by the cell's
 * gap alone: the grid's own row gap, once the margin folds, is only ever the code to
 * the message.
 */
.missing-message {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-32);
}

@media (max-width: 919px) {
  /*
   * Folded, the code is a band between the title and the message, and it needs room
   * not to read as the message's first line.
   */
  .missing-opening {
    row-gap: var(--space-16);
  }

  .missing-message {
    grid-column: 1;
  }
}
</style>
