<script setup lang="ts">
import { render } from 'chavi-viz'
import type { KeymapInput, LayoutInput } from 'chavi-viz'

/**
 * A keyboard's keymap, drawn by chavi-viz as keycaps, with two more keycaps to switch
 * between its Layers. chavi-viz makes each Layer a radio and its tab the radio's label,
 * so the switch is CSS alone and works on a page that ships no framework script.
 */
const props = defineProps<{
  layout: LayoutInput
  keymap: KeymapInput
  /** What each Layer holds, in the keymap's order. */
  layerNotes: string[]
}>()

const board = computed(() => render(props.layout, props.keymap, { legend: false }))
const titleId = useId()
</script>

<template>
  <section
    class="keymap"
    :aria-labelledby="titleId"
  >
    <div class="keymap-heading">
      <h2 :id="titleId">
        Keymap
      </h2>
      <p
        v-for="note in props.layerNotes"
        :key="note"
        class="keymap-note"
      >
        {{ note }}
      </p>
    </div>
    <!-- chavi-viz escapes every Label, and both documents are committed here. -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div
      class="keymap-board"
      v-html="board"
    />
    <p class="keymap-hint">
      Pressing Fn on the board shows its layer too. Faded keys there do what they do on Base.
    </p>
  </section>
</template>

<style src="chavi-viz/base.css"></style>

<!-- Not scoped: what it styles is chavi-viz's markup. Everything sits under `.keymap`. -->
<style>
/*
 * The heading and the two tabs share the first row, the tabs at its right. A key unit is
 * the frame's 872px over the board's 16 units, and it never shrinks, because the longest
 * Labels only just fit it; a narrower page scrolls the board sideways instead.
 */
.keymap {
  --chavi-unit: 54.5px;
  --chavi-gap: 3px;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.keymap-heading {
  grid-area: 1 / 1;
  align-self: start;
}

.keymap-board {
  grid-area: 1 / 1;
}

.keymap h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 500;
  line-height: 1.25;
  color: var(--ink);
}

/* The line under the heading says what the chosen Layer holds. */
.keymap-note {
  display: none;
  margin: 4px 0 0;
  font-size: 16px;
  line-height: 1.5;
  color: var(--ink-muted);
}

.keymap:has(.chavi-switch:nth-of-type(1):checked) .keymap-note:nth-of-type(1),
.keymap:has(.chavi-switch:nth-of-type(2):checked) .keymap-note:nth-of-type(2) {
  display: block;
}

.keymap-hint {
  margin: 14px 0 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-subtle);
}

/* The page's own heading stands for this one, which still names the board's region. */
.keymap .chavi-title {
  display: none;
}

/*
 * chavi-viz scrolls each Layer on its own, so switching from the Fn key on a phone would
 * open the other Layer back at its left edge. Here both Layers scroll in the one box
 * around them, which keeps its place, and the tabs are laid out from outside that box so
 * they stay put while the board moves. The space they stand in is the board's padding.
 */
.keymap .chavi {
  position: relative;
  padding-top: 76px;
}

.keymap .chavi-layers {
  position: static;
  display: block;
  overflow-x: auto;
}

.keymap .chavi-layer {
  overflow: visible;
}

/* A radio is never seen, but it stays over its own tab, where VoiceOver clicks for it. */
.keymap .chavi-switch {
  position: absolute;
  top: 0;
  right: 0;
  appearance: none;
  margin: 0;
}

.keymap .chavi-switch:first-child,
.keymap .chavi-switch:first-child + .chavi-tab {
  right: 99px;
}

/*
 * A keycap seen from above, after the keyboards of the 1980s: a face, and four sides
 * that fall away from it, each its own tone because the light comes from the top left.
 * `::before` is the sides, as four borders that meet on the diagonal the way a cap's
 * corners do, and `::after` is the face over them. The borders are twice as wide as the
 * sides look, so the diagonals carry on behind the face's rounded corners. No gradient
 * and no shadow, because the design has neither.
 *
 * The plastics are painted outside the Palette, whose neutrals carry less yellow than old
 * plastic does. Every one is Warm, and the Labels on them are in the Palette's colours.
 */
.keymap .chavi-key {
  --cap-face: #e8e3d5;
  --cap-top: #ddd7c7;
  --cap-left: #d3cdbb;
  --cap-right: #b3ad9a;
  --cap-bottom: #938d7b;
}

.keymap .chavi-key[data-role="mod"],
.keymap .chavi-tab {
  --cap-face: #c9c3b1;
  --cap-top: #beb7a4;
  --cap-left: #b4ae9b;
  --cap-right: #918b79;
  --cap-bottom: #706b5c;
}

/* A key the Layer leaves alone steps back to the page. */
.keymap .chavi-key[data-binding="transparent"] {
  --cap-face: var(--surface);
  --cap-top: #efece2;
  --cap-left: #ece8dc;
  --cap-right: #e0dccd;
  --cap-bottom: #d2cdbc;

  color: var(--ink-subtle);
}

.keymap .chavi-tab:hover {
  --cap-face: #dcd6c5;
}

.dark .keymap .chavi-key {
  --cap-face: #57534a;
  --cap-top: #6b665b;
  --cap-left: #49463e;
  --cap-right: #38352e;
  --cap-bottom: #2a2822;
}

.dark .keymap .chavi-key[data-role="mod"],
.dark .keymap .chavi-tab {
  --cap-face: #3f3c34;
  --cap-top: #524e45;
  --cap-left: #33302a;
  --cap-right: #262420;
  --cap-bottom: #1e1c18;
}

.dark .keymap .chavi-key[data-binding="transparent"] {
  --cap-face: #2a2824;
  --cap-top: #312f2a;
  --cap-left: #242220;
  --cap-right: #1e1d1a;
  --cap-bottom: #191816;
}

.dark .keymap .chavi-tab:hover {
  --cap-face: #49463e;
}

.keymap .chavi-tab,
.keymap .chavi-key {
  display: flex;
  border-radius: 2px;
  color: var(--ink);
  white-space: nowrap;
}

.keymap .chavi-tab::before,
.keymap .chavi-key::before {
  content: "";
  position: absolute;
  z-index: -2;
  inset: 0;
  border: solid;
  border-width: 6px 8px 20px;
  border-color: var(--cap-top) var(--cap-right) var(--cap-bottom) var(--cap-left);
  border-radius: 2px;
  background: var(--cap-face);
}

.keymap .chavi-tab::after,
.keymap .chavi-key::after {
  content: "";
  position: absolute;
  z-index: -1;
  inset: 3px 4px 10px;
  border-radius: 4px;
  background: var(--cap-face);
}

/*
 * A letter sits at the top left of its face and a word halfway down it, as they are
 * printed. 18px puts a capital at 24% of a key unit, which is what the keyboard these
 * are drawn after measures.
 */
.keymap .chavi-key {
  align-items: flex-start;
  padding: 4px 0 0 8px;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.15;
}

/* On the first Layer every word has a Role and no letter does; every key Fn changes is set as a word. */
.keymap .chavi-key[data-role],
.keymap .chavi-layer ~ .chavi-layer .chavi-key:not([data-binding]) {
  align-items: center;
  padding: 3px 0 10px 6px;
  font-size: 14px;
  font-weight: 400;
}

/* The whole keycap switches, not only its Label. */
.keymap .chavi-layer-link {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  padding: 3px 0 10px 6px;
}

.keymap .chavi-tab {
  position: absolute;
  top: 0;
  right: 0;
  isolation: isolate;
  align-items: center;
  width: 96px;
  height: 56px;
  padding: 3px 0 10px 12px;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.3;
}

/*
 * A cap that is down: the chosen tab, and Fn on its own Layer. It sits 4px lower, so less
 * of its near side shows, and it is cut from ink where the others are pale, which is
 * ivory in dark mode, so the one that is down is found at a glance.
 */
.keymap .chavi-switch:checked + .chavi-tab,
.keymap .chavi-key[data-binding="transparent"]:has(.chavi-hold) {
  --cap-face: #3d3a32;
  --cap-top: #6b6556;
  --cap-left: #5c574a;
  --cap-right: #26231d;
  --cap-bottom: #141413;

  padding-top: 7px;
  padding-bottom: 6px;
  color: var(--surface);
}

.dark .keymap .chavi-switch:checked + .chavi-tab,
.dark .keymap .chavi-key[data-binding="transparent"]:has(.chavi-hold) {
  --cap-face: #f0eee6;
  --cap-top: #fffdf6;
  --cap-left: #d8d3c5;
  --cap-right: #b5af9e;
  --cap-bottom: #948d7b;
}

.keymap .chavi-switch:checked + .chavi-tab::before,
.keymap .chavi-key[data-binding="transparent"]:has(.chavi-hold)::before {
  top: 4px;
  border-bottom-width: 12px;
}

.keymap .chavi-switch:checked + .chavi-tab::after,
.keymap .chavi-key[data-binding="transparent"]:has(.chavi-hold)::after {
  top: 7px;
  bottom: 6px;
}

.keymap .chavi-switch:focus-visible + .chavi-tab,
.keymap .chavi-layers:has(> .chavi-layer:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

/* The ring is drawn around the box that scrolls, since inside it the box would cut it off. */
.keymap .chavi-layer:focus-visible {
  outline: none;
}

/* The focused tab's ring goes over its neighbour. */
.keymap .chavi-switch:focus-visible + .chavi-tab {
  z-index: 1;
}

/* Where the system picks the colours, a cap is one thin outline. */
@media (forced-colors: active) {
  .keymap .chavi-tab::before,
  .keymap .chavi-key::before {
    border-width: 1px;
  }

  .keymap .chavi-tab::after,
  .keymap .chavi-key::after {
    content: none;
  }

  /* The system backs each Label with its own colour, which would cover the outline above a letter. */
  .keymap .chavi-key {
    padding-top: 5px;
  }

  /* The system's own colour for what is there but not in play, so a faded key still looks faded. */
  .keymap .chavi-key[data-binding="transparent"]:not(:has(.chavi-hold)) {
    color: GrayText;
  }

  .keymap .chavi-key[data-binding="transparent"]:not(:has(.chavi-hold))::before {
    border-color: GrayText;
  }

  /* A cap that is down has a heavier outline, which leaves the ring to mean focus alone. */
  .keymap .chavi-switch:checked + .chavi-tab::before,
  .keymap .chavi-key[data-binding="transparent"]:has(.chavi-hold)::before {
    border-width: 3px;
  }
}

/* Paper cannot scroll, so the board is scaled to fit it, and its caps keep their colours. */
@media print {
  .keymap .chavi-layers {
    zoom: 0.7;
  }

  .keymap .chavi-tab,
  .keymap .chavi-key {
    print-color-adjust: exact;
  }
}

/* On a phone the tabs drop under the heading, and the board runs to the screen's edge. */
@media (max-width: 599px) {
  .keymap {
    row-gap: 12px;
  }

  .keymap-board {
    grid-area: auto;
  }

  .keymap-hint {
    margin-top: 2px;
  }

  .keymap .chavi-switch,
  .keymap .chavi-tab {
    right: auto;
    left: 99px;
  }

  .keymap .chavi-switch:first-child,
  .keymap .chavi-switch:first-child + .chavi-tab {
    right: auto;
    left: 0;
  }

  .keymap .chavi-layers {
    margin-right: -20px;
  }
}
</style>
