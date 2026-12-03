/**
 * The one name the app config and the stylesheet have to agree on.
 *
 * Nuxt UI resolves its numbered neutral steps from `--color-<name>-<step>`, so the
 * ramp's identity is split across two files that cannot import each other:
 * `app.config.ts` chooses the name, and `app/assets/css/palette.css` defines the ramp
 * under it. Get them out of step and nothing fails — the framework's `var()` fallback
 * answers with a ramp of its own, and any component asking for a numbered step renders in
 * colours nobody chose.
 *
 * The config selects it twice, for the neutral and for the primary scale. The Accent is
 * one colour per mode rather than a ramp, so `palette.css` points the primary token
 * itself at it, and a component asking for a numbered primary step gets a warm grey the
 * palette already uses rather than a second hue.
 *
 * The name is therefore stated once, here, and imported by the config rather than
 * spelled in it. The stylesheet still spells it literally, because CSS cannot import a
 * constant; that the two agree is asserted by the palette contract test.
 *
 * It is `taupe` because Nuxt UI types `colors.neutral` as a closed union of nine
 * names, so a palette this repository owns has to arrive under one the union already
 * lists. Four of the nine — `taupe`, `mauve`, `mist`, `olive` — ship no ramp in the
 * framework's CSS, which makes them labels rather than inherited palettes. `taupe`
 * describes a warm, low-chroma grey, which is what the ramp is.
 */
export const neutralPaletteName = 'taupe'
