/** How long a copy button says "Copied" before it goes back to offering the copy. */
const copiedFor = 2000

/**
 * Copies a code block's text to the clipboard from its strip's button.
 *
 * What is copied is the block's source as authored, which the button carries
 * (`PublishedPre.vue`), rather than the text of the rendered block: the two differ by
 * whitespace that ends a line, which the rendered block does not keep. A refused
 * clipboard leaves the label alone rather than claiming a copy.
 */
export function enhanceCopyCode(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-code]')) {
    const label = button.querySelector('[aria-live]')
    let revert: ReturnType<typeof setTimeout> | undefined

    button.addEventListener('click', async () => {
      const source = button.dataset.code
        ?? button.closest('[data-code-block]')?.querySelector('pre')?.textContent
        ?? ''

      try {
        await navigator.clipboard.writeText(source)
      } catch {
        return
      }

      if (label) {
        label.textContent = 'Copied'
        clearTimeout(revert)
        revert = setTimeout(() => {
          label.textContent = 'Copy'
        }, copiedFor)
      }
    })
  }
}
