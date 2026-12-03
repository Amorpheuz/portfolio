<script setup lang="ts">
import type { ContentsEntry } from '~/utils/publishedDocuments'

/**
 * The design system's ContentsRail: a document's sections as links, in the hanging
 * margin under the metadata while the page is wide enough for one, and a collapsible
 * block between two rule lines once the margin folds. The section being read is marked
 * by the Accent rail down its left edge and by `aria-current="location"`, which is the
 * same fact told twice, once to the eye and once to a screen reader.
 *
 * This renders the list as a page first shows it: closed in the folded layout, and with
 * no section marked. Opening it and marking the section being read are the Page
 * script's (`app/page-script/contents.ts`).
 *
 * Below 920px the list is a disclosure, and it starts closed so the reader meets the
 * text first. The shell hides its Menu with the `hidden` attribute; this cannot, because
 * the same list is open at every width above the fold, where there is a margin to hang
 * it in. Only the folded layout hides it, so only the folded layout says so.
 *
 * The ids are fixed rather than generated: the button's `aria-controls` has to name the
 * list in the prerendered page, and a page carries one contents list, so one id is
 * enough.
 */
const props = defineProps<{
  entries: readonly ContentsEntry[]
}>()
</script>

<template>
  <nav
    class="published-contents"
    aria-labelledby="published-contents-label"
    data-contents
  >
    <span
      id="published-contents-label"
      class="published-contents-label"
    >Contents</span>

    <!--
      The state word is the button's own, not part of its name: `aria-expanded` already
      says open or closed, and a screen reader would otherwise hear it twice.
    -->
    <button
      type="button"
      class="published-contents-toggle"
      aria-expanded="false"
      aria-controls="published-contents-list"
      data-contents-toggle
    >
      Contents<span
        class="published-contents-state"
        aria-hidden="true"
        data-contents-state
      >Show</span>
    </button>

    <ol
      id="published-contents-list"
      class="published-contents-list published-contents-list-closed"
    >
      <li
        v-for="entry in props.entries"
        :key="entry.id"
        :class="{ 'published-contents-subsection': entry.depth > 2 }"
      >
        <a :href="`#${entry.id}`">{{ entry.text }}</a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.published-contents {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 40px;
}

.published-contents-label {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--ink-secondary);
}

/* The disclosure the folded layout needs, and nothing at the width that has a margin. */
.published-contents-toggle {
  display: none;
}

/*
 * The hairline the whole list hangs from, and the Accent rail that marks one entry: the
 * entry's own left border, drawn a pixel outside the hairline so that it covers it
 * rather than sitting beside it.
 */
.published-contents-list {
  margin: 0;
  padding: 0;
  border-left: 1px solid var(--rule);
  list-style: none;
}

.published-contents-list li {
  margin-left: -1px;
}

.published-contents-list a {
  display: block;
  padding: 5px 0 5px 14px;
  border-left: 2px solid transparent;
  font-size: 14px;
  line-height: 1.4;
  color: var(--ink-muted);
}

.published-contents-subsection a {
  padding-left: 28px;
}

/* Plain links: inherited ink at rest, the Accent with its underline on hover. */
.published-contents-list a:hover {
  color: var(--accent);
  text-decoration-line: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.18em;
  text-decoration-color: var(--accent-underline);
}

.published-contents-list a[aria-current="location"] {
  border-left-color: var(--accent);
  color: var(--ink);
}

/*
 * Below 920px the margin folds away, and with it the room for a list beside the text.
 * It becomes a block under the metadata, set off by a rule line above and below, that
 * the reader opens for themselves.
 */
@media (max-width: 919px) {
  .published-contents {
    gap: 0;
    margin-top: 24px;
    border-top: 1px solid var(--rule);
    border-bottom: 1px solid var(--rule);
  }

  .published-contents-label {
    display: none;
  }

  .published-contents-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    height: 48px;
    padding: 0;
    border: 0;
    background: none;
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink-secondary);
    cursor: pointer;
  }

  .published-contents-state {
    font-size: 14px;
    color: var(--ink-subtle);
  }

  .published-contents-list {
    margin-bottom: 16px;
  }

  .published-contents-list-closed {
    display: none;
  }

  /* Every entry is a target a thumb can hit, whether or not its words fill one. */
  .published-contents-list a {
    min-height: var(--touch-target);
    padding-top: 10px;
    padding-bottom: 10px;
    font-size: 16px;
  }

  .published-contents-subsection a {
    padding-left: 30px;
  }
}
</style>
