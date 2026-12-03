<script setup lang="ts">
import { ProsePre } from '#components'

/**
 * The design system's CodeBlock: a strip inside the block's fill, then the code.
 *
 * The strip is always there, captioned or not. It is what gives the copy button a place
 * to stand: the framework floats the button over the top right of the code, where on a
 * phone it covers the end of the first line, and a control floating over the code is the
 * window chrome CodeBlock does without. Space alone separates the strip from the code,
 * because the `rule` hairline reaches only 1.34:1 on the light code Ground.
 *
 * The caption names the file the code belongs to, authored in the fence as
 * ```yml [config/application.yml]. Blocks that are commands rather than a file's
 * contents have none, and the strip then holds the button alone.
 *
 * Code never wraps, so a long line scrolls sideways inside the block, and a region that
 * scrolls has to take focus for a visitor without a pointer to reach what it hides. The
 * framework's block binds its attributes onto the `pre` and also lets them fall through
 * to the wrapper around it, which would make every block two tab stops; the same
 * component with fallthrough turned off puts `tabindex` on the `pre` alone, and does it
 * on the server, so the prerendered page is already reachable. A captioned block is
 * named after its file, so a keyboard reaches "config/application.yml" rather than an
 * unnamed region; the name is stated outright rather than pointed at the caption,
 * because an id generated per render is one more thing that can arrive from the server
 * and the browser differently.
 */
const props = defineProps<{
  /** The file the code belongs to, from the fence's `[name]`. */
  filename?: string
  /**
   * The block's source, which Nuxt Content passes beside the highlighted markup. The
   * copy button carries it, because the rendered block does not keep everything the
   * source says: whitespace that ends a line is gone from it.
   */
  code?: string
}>()

defineOptions({ inheritAttrs: false })

const ScrollablePre = { ...ProsePre, inheritAttrs: false } as typeof ProsePre
</script>

<template>
  <div
    class="code-block"
    data-code-block
  >
    <div class="code-block-strip">
      <span
        v-if="props.filename"
        class="code-block-caption"
      >{{ props.filename }}</span>

      <!--
        Rendered whether or not the browser will copy, because deciding that in the
        browser would leave the prerendered strip without it and move the code when it
        arrived. Pressing it is the Page script's (`app/page-script/copy-code.ts`).
      -->
      <button
        type="button"
        class="code-block-copy"
        :aria-label="props.filename ? `Copy ${props.filename}` : 'Copy code'"
        data-copy-code
        :data-code="props.code"
      >
        <span aria-live="polite">Copy</span>
      </button>
    </div>

    <ScrollablePre
      v-bind="$attrs"
      :copy="false"
      :ui="{ root: 'my-0' }"
      :aria-label="props.filename"
      tabindex="0"
    >
      <slot />
    </ScrollablePre>
  </div>
</template>

<style scoped>
.code-block {
  margin: 20px 0;
}

/*
 * The strip and the code are one fill: the strip takes the block's top corners and the
 * code area the bottom, and neither is inset from the other.
 */
.code-block-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--touch-target);
  padding-inline: var(--code-block-padding-inline);
  border-radius: 4px 4px 0 0;
  background: var(--ui-bg-code);
}

/*
 * The strip already opens the block, so the code gives back most of its top padding.
 *
 * A line cut off at the block's edge is easy to take for the end of it, so the
 * scrollbar that says otherwise is kept in view: thin, its thumb in the quietest Ink,
 * which still clears 3:1 on either Code ground, over no track. Only where the platform
 * lets a page ask — macOS, iOS and Android draw overlay scrollbars whatever is asked.
 */
.code-block :deep(pre) {
  padding-top: 12px;
  border-start-start-radius: 0;
  border-start-end-radius: 0;
  scrollbar-width: thin;
  scrollbar-color: var(--ink-subtle) transparent;
}

/*
 * Every line is a block as wide as the `pre`, so a long one overflows its own box, and
 * a browser adds the block's end padding after the boxes it holds, not after what
 * spills out of them: scrolled to its end, the longest line ran into the right edge.
 * The code is instead as wide as its longest line, and never narrower than the block,
 * so the padding follows that line.
 */
.code-block :deep(pre > code) {
  display: block;
  width: max-content;
  min-width: 100%;
}

.code-block-caption {
  min-width: 0;
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-subtle);
  overflow-wrap: anywhere;
}

/* The caption is the only thing on the left, so the button keeps the right edge. */
.code-block-copy {
  margin-inline-start: auto;
  margin-inline-end: -12px;
  padding-inline: 12px;
  height: var(--touch-target);
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-secondary);
  cursor: pointer;
}

.code-block-copy:hover {
  color: var(--accent);
}
</style>
