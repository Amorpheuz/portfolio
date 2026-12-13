<script setup lang="ts">
import type { FigureProps } from '~~/lib/content.figures'
import { deliveryMediaType, deliverySizes, srcsetOf } from '~~/contracts/image-delivery.contract'

/**
 * The design system's Figure: a screenshot at the reading column's width, outlined by
 * the rule colour, with "Figure N" and the author's words under it.
 *
 * `content.figures.ts` builds these nodes while a document is parsed, pairing each
 * screenshot with the list item that names it and reading the image's own dimensions
 * off the file. This renders what it hands over and decides nothing itself, so the
 * number a reader sees is the one the whole page was counted for.
 *
 * The image states its intrinsic size, so the browser holds its space before it arrives
 * and a project's screenshots no longer push the text down as they load. It is never
 * cropped: a screenshot is evidence of the shipped thing, so it keeps its whole height
 * and its own colours in both Colour modes, unless it was given a dark counterpart.
 *
 * Such a picture is drawn twice and shown once. The stylesheet picks
 * by the `dark` class rather than a `<source media>` asking the system, because the
 * reader's own choice of Colour mode can differ from the system's. Both are lazy, which
 * is what stops a browser fetching the one that is not displayed.
 */
const props = defineProps<FigureProps>()

const pictures = computed(() => props.dark
  ? [
      { src: props.src, variants: props.variants, mode: 'light' },
      { ...props.dark, mode: 'dark' }
    ]
  : [{ src: props.src, variants: props.variants, mode: undefined }])
</script>

<template>
  <figure class="published-figure">
    <!--
      One offer and one fallback. The `<source>` carries the build's own encodings of
      this picture, at the width the column uses and at twice it, and a browser that
      takes the format picks between them by the `sizes` the column measures. A browser
      that takes none of it reads straight past to the `<img>`, which is the committed
      file — so the picture is never conditional on the delivery having worked.

      The offer is absent rather than empty where nothing was worth offering, because a
      variant heavier than the file it replaces is not published at all.
      `image-delivery.contract.ts` owns all of that; this renders what it decided.
    -->
    <picture
      v-for="picture in pictures"
      :key="picture.src"
      :data-picture-mode="picture.mode"
    >
      <source
        v-if="picture.variants?.length"
        :type="deliveryMediaType"
        :srcset="srcsetOf(picture.variants)"
        :sizes="deliverySizes"
      >
      <img
        :src="picture.src"
        :alt="props.alt ?? ''"
        :width="props.width"
        :height="props.height"
        :loading="picture.mode && 'lazy'"
      >
    </picture>

    <!-- An image the author gave no words has no caption line and no number. -->
    <figcaption v-if="props.caption">
      <span class="published-figure-number">Figure {{ props.caption.number }}</span>
      <span class="published-figure-text">{{ props.caption.words }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.published-figure {
  margin: 28px 0 0;
}

/*
 * The outline is the whole frame — no shadow, mat or fill — and it is drawn inside the
 * edge so it follows the corners rather than standing off them. It is what keeps a
 * screenshot of a white interface from dissolving into the page in light mode.
 */
/* A `<picture>` is an inline box by default, which would leave the outlined image
 * sitting on a text baseline with a descender's worth of page under it. */
.published-figure picture {
  display: block;
}

.published-figure [data-picture-mode="dark"],
.dark .published-figure [data-picture-mode="light"] {
  display: none;
}

.dark .published-figure [data-picture-mode="dark"] {
  display: block;
}

.published-figure img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 4px;
  outline: 1px solid var(--rule);
  outline-offset: -1px;
}

/*
 * The caption is two columns rather than one line, so a caption that wraps hangs under
 * its own words and leaves the number alone in the margin beside them.
 */
.published-figure figcaption {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 12px;
  align-items: baseline;
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.5;
}

.published-figure-number {
  font-weight: 500;
  color: var(--ink-secondary);
  font-variant-numeric: lining-nums tabular-nums;
  white-space: nowrap;
}

/* The one italic on the site, which is why only a page with a caption fetches the face. */
.published-figure-text {
  font-style: italic;
  color: var(--ink-muted);
}
</style>
