import notoSerifLatin400 from '@fontsource/noto-serif/files/noto-serif-latin-400-normal.woff2?url'
import notoSerifLatin500 from '@fontsource/noto-serif/files/noto-serif-latin-500-normal.woff2?url'

/**
 * Preloads the two faces the first screen of every page is set in: Noto Serif at 400
 * and 500, Latin. The 400 sets the text; the 500 sets the site's name, which opens the
 * shell's header and is the whole of the Missing route's, so no page draws its first
 * line without both. Left to the stylesheet, each would be found only once the entry
 * CSS had arrived and been parsed, a round trip behind the document. Every other face
 * waits until the page asks for it, which is what keeps the italic to pages with a
 * caption and the extended Latin files to pages that use them.
 *
 * The URLs are imported rather than written, because the build fingerprints the files:
 * importing the same paths `typefaces.css` names resolves to the same emitted assets,
 * so the preloads and the faces they warm cannot drift apart. A plugin rather than
 * `app.vue`, because the Missing route renders `error.vue` in its place and sets text
 * in the same faces.
 */
export default defineNuxtPlugin(() => {
  useHead({
    link: [notoSerifLatin400, notoSerifLatin500].map(href =>
      ({ rel: 'preload', as: 'font', type: 'font/woff2', href, crossorigin: 'anonymous' }))
  })
})
