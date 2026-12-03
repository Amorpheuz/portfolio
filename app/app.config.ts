import { neutralPaletteName } from '../contracts/palette.contract'

/**
 * How the design sets a literal inside a sentence: 0.84em of the text around it, the
 * small radius, the padding that keeps it off its own edges, and no weight step.
 *
 * Inline code and a key name are the same thing to a reader — something typed, quoted
 * in prose — so they are set the same way rather than twice. What each adds on top is
 * only what its own element needs.
 *
 * 0.84em is a ratio rather than a size, so it answers whatever it is set in — and a
 * definition's description on Uses is 16px, where it lands at 13.44px, under the
 * scale's floor of 14. The floor is therefore stated with the ratio rather than left to
 * the one context that happens to break it, which is also why it is a `max()` rather
 * than a size per surface.
 */
const literalText = 'px-[0.3em] py-[0.1em] text-[max(14px,0.84em)] font-normal rounded-[2px]'

/**
 * What a body heading's self-link mark may not do. The hash itself is the owner's
 * choice over the design system's one-icon rule (2026-09-20); the framework brings it
 * in by fading it up over 0.15s on a rounded, raised panel, and the design has neither
 * motion nor a panel behind a mark. `p-0` and `bg-transparent` retire the panel,
 * `rounded-none` its 6px corner — a radius the Palette does not contain — and
 * `transition-none` the fade. The `[&>a>code]` rule is that same fade on a heading that
 * holds code, set on the heading rather than on the code, which is why the inline-code
 * recipe cannot reach it.
 *
 * Both headings take it: they differ only in the offset the framework gives the mark,
 * which neither slot touches.
 */
const headingAnchor = {
  slots: {
    base: '[&>a>code]:transition-none',
    leading: 'p-0 bg-transparent rounded-none transition-none'
  }
}

export default defineAppConfig({
  ui: {
    colors: {
      // The ramp itself lives in `assets/css/palette.css`; `palette.contract.ts` owns
      // the name the two sides resolve through, and why it is the one it is.
      //
      // `primary` is the same ramp even though the site has an Accent, because the
      // Accent is one colour per mode rather than a ramp. `palette.css` points
      // `--ui-primary` at it, which covers every component that asks for the primary
      // colour as one colour — but a handful ask for a numbered step instead, and those
      // would answer in the framework's green. Selecting the warm neutral here makes
      // them answer in a grey the palette already uses rather than in a second hue.
      primary: neutralPaletteName,
      neutral: neutralPaletteName
    },
    // The Portfolio shell's `main` is the frame, and supplies the page's width and side
    // gutters at every breakpoint. A container inside it that capped its width and
    // padded its sides again would draw a second, narrower frame, so it fills the one
    // it is in. The pages that still use one drop it as they are rebuilt.
    container: { base: 'max-w-none px-0 sm:px-0 lg:px-0' },
    // The eyebrow above a page title or a section heading, which the framework paints in
    // the primary token. That token is now the Accent, and the design never sets text
    // that is not a link in it, so the eyebrow takes a muted ink instead. The pages that
    // carry one are rebuilt without it; until then it reads as the label it is.
    pageHeader: { slots: { headline: 'text-muted' } },
    pageHero: { slots: { headline: 'text-muted' } },
    pageSection: { slots: { headline: 'text-muted' } },
    /*
     * The key name a post body writes as `<kbd>`, which the framework draws through
     * this component and the prose recipe below restyles. The outline variant it
     * defaults to draws the key's edge as an inset ring, which is a `box-shadow` — and
     * the design lifts nothing off the page. Choosing the soft variant means the ring
     * is never asked for, rather than asked for and then shrunk to nothing.
     */
    kbd: { defaultVariants: { variant: 'soft' } },
    prose: {
      a: {
        /**
         * A prose link as the design system draws it: ink blue, with a persistent 1px
         * underline in the Accent's quieter companion, 0.18em below the text, turning
         * to the link's own colour on hover.
         *
         * The underline is load-bearing rather than styling. `axe-core` runs
         * `link-in-text-block` at `wcag2a`, inside the gate's tag set, and it passes when
         * a link differs from its paragraph by 3:1 in colour *or* by a distinct style.
         * Ink blue sits about 1.5:1 from the body ink — 1.52:1 in light, 1.62:1
         * in dark — so the colour route is shut even with an Accent and only the style
         * route is left.
         *
         * The framework draws its link edge as a transparent bottom border that turns
         * primary on hover. `border-0` retires it, because a border sits below the
         * descenders and cannot take the offset or the thickness the design sets, and
         * the underline is drawn as a text decoration instead. `font-normal` retires the
         * framework's weight step: the design marks a link by colour and underline, and
         * a heavier link would satisfy the rule a second time for no reader.
         *
         * The focus ring is the design's: a 2px outline in the Accent, 3px out. The
         * framework's is a quarter-opacity tint of the primary token, which on
         * parchment is too faint to find.
         */
        base: [
          'border-0 font-normal',
          'underline decoration-1 underline-offset-[0.18em] decoration-accent-underline hover:decoration-current',
          'outline-primary focus-visible:outline-2 focus-visible:outline-offset-3',
          'transition-none [&>code]:transition-none'
        ].join(' ')
      },
      /**
       * Emphasis, in the two weights the design has. The framework leaves both to the
       * browser, which draws `em` italic and `strong` at 700 — and the design spends
       * italic on figure captions alone and declares no cut above 500. A 700 request
       * already rendered as the 500 (`font-synthesis-weight: none` in `main.css`), so
       * this states the weight the reader was seeing rather than changing it, and
       * retires the italic that was genuinely being drawn.
       *
       * Both marks are therefore the same mark. That is the design's own economy: it
       * separates by weight and size rather than by a third treatment, and the authored
       * Markdown keeps saying `_this_` or `**this**` without either becoming louder
       * than the page allows.
       */
      em: { base: 'not-italic font-medium' },
      strong: { base: 'font-medium' },
      /**
       * A key name, which the design system has no pattern for. It is a literal the
       * reader types, which is what inline code already is on this site, so it is set
       * as one rather than as a second small treatment: `literalText` above, plus the
       * monospace face and the inline-code Ground that `code` below also takes.
       *
       * Every class here displaces one the framework's `Kbd` sets: it draws a key as a
       * fixed-height 11px sans-serif box in capitals inside a ring, which is a smaller
       * size than the design allows, a second family, a shape with no place in the
       * palette, and a word rewritten in capitals the author did not type.
       */
      kbd: {
        base: `${literalText} font-mono border-0 text-toned bg-accented inline align-baseline h-auto min-w-0 normal-case`
      },
      /**
       * Inline code as CodeBlock sets it in prose: 0.84em of the text around it, in the
       * secondary Ink on the inline-code Ground, with the small radius and no border.
       * The framework draws it as a bordered `inline-block` in a heavier weight; the
       * weight goes because the design has no bold, and the `inline-block` because it
       * keeps a long identifier from breaking, which widens the page on a phone.
       *
       * 0.84em is a ratio rather than a size, so it answers whatever it is set in — and
       * a definition's description on Uses is 16px, where it lands at 13.44px, under the
       * scale's floor of 14. The floor is therefore stated with the ratio rather than
       * left to the one context that happens to break it, which is also why it is a
       * `max()` rather than a size per surface.
       *
       * The colours sit in the `neutral` variant because that is where the framework
       * puts its own, and a variant's classes are merged after the base's.
       */
      code: {
        base: `${literalText} inline transition-none`,
        variants: {
          color: {
            neutral: 'border-0 text-toned bg-accented'
          }
        }
      },
      // The self-link mark, stated once at the top of this file and taken by both.
      h2: headingAnchor,
      h3: headingAnchor,
      pre: {
        // Under `slots` rather than beside `base` the way `a` above is: the framework
        // composes the code block from several parts — a filename header, a copy
        // button, the block itself — so its recipe is a slot set and the block's own
        // classes are one slot within it.
        slots: {
          /**
           * The design system's CodeBlock: the code Ground as the whole treatment, with
           * no border, the medium radius, and code that scrolls sideways inside the
           * block rather than wrapping.
           *
           * The block is highlighted with unmodified VS Code Light+ and Dark+. The design
           * puts code on its raised Ground, and Light+ carries one token that misses the
           * body-text floor there — 4.37:1 on the raised parchment. Editing a published
           * theme to fix it would make the highlighting bespoke, which is the one thing
           * it is not allowed to be, so the ground moves instead, in light only.
           * `palette.css` states where it moves and why. A token of its own is what lets
           * the code Ground move without moving every other panel with it.
           *
           * The Ground is what marks the block off: it rises above the page in both
           * modes, as the design system's raised Ground does. `border-0` retires the
           * framework's hairline, so nothing else draws the block's edge.
           *
           * Every block takes focus (`PublishedPre`), because any of them may scroll at
           * some width, so it wears the design's focus ring rather than the framework's
           * quarter-opacity tint of it.
           *
           * The padding is a custom property rather than a length (`main.css` states it
           * and narrows it on phones) because a marked line has to follow it exactly,
           * and a breakpoint variant on each of the three would be three places to keep
           * in step rather than one.
           *
           * The five classes after those draw a Marked line, replacing the tint
           * the framework marks one with. That tint is `bg-accented/50!`, and it
           * composites a second Ground under Inks belonging to two published themes
           * rather than to this palette, and it drops the darkest of them under the
           * floor. No lighter tint rescues the light mode either — the code Ground
           * clears Light+'s darkest Ink by only 4.60:1, so any darkening at all spends
           * more than the whole margin. The mark therefore cannot be a colour behind the
           * line, and is a form beside it: a rule down the left edge, drawn in the
           * strongest Ink of each mode, with the Ground under the line left as it was.
           *
           * The `!` and the `px-` are load-bearing rather than stylistic. `tailwind-merge`
           * drops the framework's tint only for an override that is `!important` too, and
           * displaces its `px-4` only for another `px-` — a `pl-` override leaves both
           * paddings standing and lets stylesheet order settle the geometry. The line
           * reaches out by the block's padding and gives back exactly the rule's width,
           * so a marked line's text starts where an unmarked line's does; the 2px the
           * right edge loses is invisible on code.
           */
          base: [
            'bg-code border-0 rounded-[4px] whitespace-pre wrap-normal',
            'outline-primary focus-visible:outline-2 focus-visible:outline-offset-3',
            'px-(--code-block-padding-inline) py-(--code-block-padding-block)',
            '**:[.line.highlight]:-mx-(--code-block-padding-inline)',
            '**:[.line.highlight]:bg-code!',
            '**:[.line.highlight]:px-[calc(var(--code-block-padding-inline)_-_2px)]',
            '**:[.line.highlight]:border-l-2',
            '**:[.line.highlight]:border-inverted'
          ].join(' ')
        }
      }
    }
  }
})
