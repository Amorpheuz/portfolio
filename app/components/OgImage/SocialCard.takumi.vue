<script setup lang="ts">
import type { SocialCardSubject } from '~~/contracts/social-card.contract'
import {
  socialCardDimensions,
  socialCardFontFamily,
  socialCardFooting,
  socialCardFrame,
  socialCardPalette,
  socialCardTitleLines,
  socialCardTitleType,
  socialCardType
} from '~~/contracts/social-card.contract'

/**
 * The Social card every canonical route carries: the site's own page, drawn at the size
 * a crawler wants it.
 *
 * It is the page's opening block and nothing else. The origin hangs in the margin where
 * a section's name would, the title crosses the frame as the page's one large line, and
 * the page's own note about itself — a post's date, the word a project is one of —
 * closes the card at the foot. There is no description: every platform that shows a
 * card prints `og:description` as text beside it, so repeating it inside the image
 * spends the card's one large surface on a line that arrives at about eleven pixels
 * wherever a card is actually seen.
 *
 * Nothing here is styled by a class. A template is rendered without the site's
 * stylesheet, so the Palette, the frame and the type come from the contract as values,
 * and the contract test is what holds them to what `palette.css` declares.
 */
/**
 * What the card is of, plus the one line on it that is the site's rather than the
 * page's.
 *
 * The fields are spelled out rather than taken from `SocialCardSubject` directly: the
 * renderer passes props to this component as an island, and a `defineProps` written
 * over an imported type compiles to no runtime props at all — every card then renders
 * from an empty object and the build fails with nothing pointing here. The two are
 * still tied together, because `socialCardFooting(props)` below only typechecks while
 * these fields remain what the contract says a card is drawn from.
 */
const props = defineProps<{
  title: string
  date?: string
  kind?: SocialCardSubject['kind']
  origin: string
}>()

const titleType = computed(() => socialCardTitleType(props.title))
const footing = computed(() => socialCardFooting(props))

const note = {
  fontSize: `${socialCardType.note.size}px`,
  fontWeight: socialCardType.note.weight,
  lineHeight: socialCardType.note.lineHeight,
  color: socialCardPalette.inkMuted
}
</script>

<template>
  <div
    :style="{
      display: 'flex',
      flexDirection: 'column',
      width: `${socialCardDimensions.width}px`,
      height: `${socialCardDimensions.height}px`,
      padding: `${socialCardFrame.padding}px`,
      backgroundColor: socialCardPalette.ground,
      fontFamily: socialCardFontFamily,
      color: socialCardPalette.ink
    }"
  >
    <!--
      The origin hangs in the margin column, where a section's name sits, and it holds
      the same place on all eighteen cards: it is the one mark that is the site's rather
      than the page's, so it reads as a letterhead only while it never moves.
    -->
    <div :style="{ display: 'flex', width: `${socialCardFrame.margin}px`, ...note }">
      {{ props.origin }}
    </div>

    <!--
      The one large line, crossing the margin and the reading column both.

      It takes the rest of the frame and sits at the top of it when a footing closes the
      card, which is the page's own opening block. With no footing to anchor the foot it
      centres instead: left to hang from the top, a page called Posts left two thirds of
      the frame empty, and at the size a card is really seen that reads as a picture
      that failed to load rather than as space somebody chose.
    -->
    <div
      :style="{
        display: 'flex',
        flexGrow: 1,
        flexDirection: 'column',
        justifyContent: footing ? 'flex-start' : 'center',
        paddingTop: footing ? `${socialCardFrame.titleGap}px` : '0px'
      }"
    >
      <!--
        A block rather than a flex box: the renderer ignores `lineClamp` on a flex box
        and draws every line, which is how a sixth line would reach the footing. There is
        deliberately no `overflow: hidden` — the clamp draws its ellipsis without it, and
        at these line heights it would cut the descenders off the last line.
      -->
      <div
        :style="{
          display: 'block',
          lineClamp: socialCardTitleLines,
          textOverflow: 'ellipsis',
          fontSize: `${titleType.size}px`,
          fontWeight: titleType.weight,
          lineHeight: titleType.lineHeight,
          letterSpacing: titleType.letterSpacing,
          color: socialCardPalette.ink
        }"
      >
        {{ props.title }}
      </div>
    </div>

    <div
      v-if="footing"
      :style="{ display: 'flex', ...note }"
    >
      {{ footing }}
    </div>
  </div>
</template>
