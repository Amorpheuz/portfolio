/**
 * The helper the colour-mode module's head script leaves on `window`. That script has
 * already applied the stored preference, or the system's, before the first paint; this
 * is what is left over for a press to work with.
 */
interface ColourModeHelper {
  preference: string
  value: string
  getColorScheme: () => string
  addColorScheme: (mode: string) => void
  removeColorScheme: (mode: string) => void
}

declare global {
  interface Window {
    __NUXT_COLOR_MODE__?: ColourModeHelper
  }
}

/** Where the colour-mode module keeps the visitor's choice, read by its head script on every page. */
const storageKey = 'nuxt-color-mode'

/**
 * The system setting decides until the visitor presses the button; pressing it stores
 * a preference, which the colour-mode module's head script then applies on every page
 * that follows. The label names the action the button performs rather than the mode
 * the page is in, so it is written here, once the mode is known: the prerendered page
 * cannot know which mode a visitor will arrive in.
 */
export function enhanceColourMode(): void {
  const helper = window.__NUXT_COLOR_MODE__
  const button = document.querySelector<HTMLButtonElement>('[data-colour-mode-toggle]')

  if (!helper || !button) {
    return
  }

  const root = document.documentElement
  const currentMode = () => root.classList.contains('dark') ? 'dark' : 'light'

  const label = () => {
    button.setAttribute('aria-label', currentMode() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
  }

  /*
   * Transitions are held off for the swap, as the module does, so a page changes mode
   * at once rather than animating every colour it has at the same time.
   */
  const apply = (mode: string) => {
    const previous = currentMode()

    if (mode === previous) {
      return
    }

    const held = document.createElement('style')
    held.textContent = '*{transition:none!important}'
    document.head.append(held)
    helper.removeColorScheme(previous)
    helper.addColorScheme(mode)
    helper.value = mode
    void getComputedStyle(held).opacity
    held.remove()
    label()
  }

  label()

  button.addEventListener('click', () => {
    const mode = currentMode() === 'dark' ? 'light' : 'dark'

    helper.preference = mode
    try {
      localStorage.setItem(storageKey, mode)
    } catch {
      // Storage refused, as in some private windows: the choice holds for this page only.
    }
    apply(mode)
  })

  // Until the visitor chooses, the page follows the system setting as it changes.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (helper.preference === 'system') {
      apply(helper.getColorScheme())
    }
  })
}
