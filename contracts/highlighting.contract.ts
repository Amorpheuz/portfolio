/**
 * Which published theme highlights the corpus, in each colour mode.
 *
 * The site's own palette is warm greys and one Accent, and syntax highlighting is the
 * one thing that cannot be drawn that way: telling a string from a keyword is what the
 * colours are for. So the highlighting is not this repository's design — it is VS Code
 * Light+ and Dark+, taken as published. Nothing here substitutes a token colour, and
 * nothing should: a theme with one colour edited is a bespoke theme wearing a familiar
 * name, and the reason to use a stock one is precisely that a reader already knows it.
 *
 * What is tuned instead is the ground under them, which `app/assets/css/palette.css`
 * states as `--ui-bg-code`. The design puts code on its raised Ground; Dark+ clears
 * there, and Light+ carries one token that misses, so the light block moves to Light+'s
 * own editor white — moving the ground is what makes the unmodified themes pass.
 *
 * The names are stated here rather than in `nuxt.config.ts` because the generated
 * output is checked against them: a build that highlighted with something else, or with
 * one mode left on the framework's default, would otherwise be visible only to a reader
 * comparing two files.
 */

/**
 * All three keys, including a `default` that duplicates the light theme.
 *
 * Nuxt UI installs the markdown module with a theme for each of `light`, `default`, and
 * `dark`, and configuration merges key by key — so a build that named only the two
 * painted modes would silently keep the framework's `material-theme` under `default`
 * and ship a third palette nobody chose. The duplication is what closes that.
 *
 * `default` is a fallback no visitor sees: the highlighter selects it from
 * `html .shiki span`, which the more specific `html.light` and `html.dark` rules always
 * beat, and the framework resolves a mode class onto every document. It answers with
 * Light+ because `:root` carries the light palette, so the two agree on what a document
 * with no mode class yet would be.
 *
 * The visible cost is one repeated word: every generated block lists its themes as
 * `shiki-themes light-plus light-plus dark-plus`, because the highlighter names them in
 * key order. Two palettes are emitted, not three, and the duplicate is the honest shape
 * of a configuration that has three keys and two themes.
 */
export const codeHighlightThemes: Record<'light' | 'default' | 'dark', string> = {
  light: 'light-plus',
  default: 'light-plus',
  dark: 'dark-plus'
}

/**
 * The distinct themes a generated document should name, which is what `shiki-themes`
 * lists on every highlighted block. Derived rather than restated, so the check and the
 * configuration cannot disagree.
 */
export const stockHighlightThemes: readonly string[] = [...new Set(Object.values(codeHighlightThemes))]
