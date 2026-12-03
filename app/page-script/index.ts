import { enhanceColourMode } from './colour-mode'
import { enhanceContents } from './contents'
import { enhanceCopyCode } from './copy-code'
import { enhanceMenu } from './menu'

/**
 * The Page script: everything a prerendered page does when it is pressed, and the only
 * script a production page runs.
 *
 * The site ships no framework to the browser (`features.noScripts`), so the components
 * render markup and stop there. What used to be their client-side halves lives here,
 * one module per behaviour, and binds to the markup by its `data-` hooks. It is bundled
 * and minified when the site is built (`modules/page-script.ts`) and written inline at
 * the end of every page's body, so it runs once the markup it binds to has been parsed
 * and before the page's `DOMContentLoaded`, with no request of its own.
 *
 * Every behaviour is one the page can do without: the markup is complete and every link
 * works before this runs, and a visitor without scripts loses a convenience, never a
 * page.
 */
enhanceColourMode()
enhanceMenu()
enhanceCopyCode()
enhanceContents()
