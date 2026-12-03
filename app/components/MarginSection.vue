<script setup lang="ts">
/**
 * The design system's MarginSection, the page's one structural idea: the section's name
 * in the 200px hanging margin, its content in the 624px reading column, the two aligned
 * on their first baseline. Space alone separates one section from the next, so the page
 * that stacks them owns the gap between them.
 */
const props = defineProps<{
  /** The section's name, set as its `h2`. */
  title: string
  /**
   * The id the name keeps, for a section a document authored and a reader may hold a
   * link to. A section the page itself writes needs none and takes a generated one.
   */
  titleId?: string
}>()

defineSlots<{
  default(): unknown
}>()

const generatedId = useId()
const nameId = computed(() => props.titleId ?? generatedId)
</script>

<template>
  <section
    class="margin-section margin-grid"
    :aria-labelledby="nameId"
  >
    <h2
      :id="nameId"
      class="margin-name"
    >
      {{ title }}
    </h2>

    <div class="margin-section-body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
/* The grid and the name are `margin-grid` and `margin-name`, in `app/assets/css/main.css`. */

/* Below 920px the margin folds away and the name sits above its content. */
@media (max-width: 919px) {
  .margin-section {
    row-gap: 20px;
  }
}
</style>
