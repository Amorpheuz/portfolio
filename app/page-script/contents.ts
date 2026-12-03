import { contentsReadingLine, selectCurrentHeading } from '../utils/publishedDocuments'

/**
 * The ContentsRail's two behaviours: the disclosure the folded layout needs, and the
 * Accent rail that marks the section being read.
 *
 * `PublishedContents.vue` renders the list closed and unmarked, which is what a page
 * looks like before this runs. The rule for which section is current is
 * `selectCurrentHeading`, imported rather than restated, so the page and its unit tests
 * hold the same one.
 */
export function enhanceContents(): void {
  const contents = document.querySelector<HTMLElement>('[data-contents]')
  const toggle = contents?.querySelector<HTMLButtonElement>('[data-contents-toggle]')
  const list = document.getElementById(toggle?.getAttribute('aria-controls') ?? '')

  if (!contents || !toggle || !list) {
    return
  }

  disclose(toggle, list)
  markCurrentSection(list)
}

/**
 * Below 920px the list is a disclosure, and it starts closed so the reader meets the
 * text first. Only the folded layout hides it — the class does nothing at a width with
 * a margin to hang the list in — so the button is the only thing that says so.
 */
function disclose(toggle: HTMLButtonElement, list: HTMLElement): void {
  const state = toggle.querySelector('[data-contents-state]')

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true'

    toggle.setAttribute('aria-expanded', String(open))
    list.classList.toggle('published-contents-list-closed', !open)
    if (state) {
      state.textContent = open ? 'Hide' : 'Show'
    }
  })
}

function markCurrentSection(list: HTMLElement): void {
  const links = [...list.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
  const idOf = (link: HTMLAnchorElement) => decodeURIComponent(link.hash.slice(1))
  const headings = links
    .map(link => document.getElementById(idOf(link)))
    .filter(heading => heading !== null)

  /**
   * The entry the reader pressed, held until the scroll it started has finished.
   *
   * A smooth jump travels through every section between here and there, and the observer
   * reports each one, which would drag the mark along behind the reader instead of
   * answering the press. Only a browser that tells us when scrolling stops can hold it,
   * because a mark held with no way to release it would never move again; the rest keep
   * the plainer behaviour, where the mark arrives by following the scroll.
   */
  const releasesOnScrollEnd = 'onscrollend' in window
  let pressed: string | undefined

  const mark = (id: string | undefined) => {
    for (const link of links) {
      if (idOf(link) === id) {
        link.setAttribute('aria-current', 'location')
      } else {
        link.removeAttribute('aria-current')
      }
    }
  }

  /**
   * Which section the reader is in, from where its heading sits in the viewport.
   *
   * The end of the document is asked separately because no heading's position can answer
   * it: a page stops scrolling with its last section on screen and that heading still
   * below the reading line, so without this the rail would settle a section short of
   * where the reader actually is.
   */
  const markCurrentHeading = () => {
    if (pressed !== undefined) {
      return
    }

    const scrolled = window.scrollY
    const atDocumentEnd = scrolled > 0
      && scrolled + window.innerHeight >= document.documentElement.scrollHeight - 1

    mark(selectCurrentHeading(
      headings.map(heading => ({ id: heading.id, top: heading.getBoundingClientRect().top })),
      { atDocumentEnd }
    ))
  }

  /*
   * The observer watches the reading line, which is where the answer changes: a heading
   * crossing it is the only event that can move the mark, so scrolling within one section
   * measures nothing at all. It cannot see the page run out of scroll, though, so the
   * answer is settled again whenever scrolling stops.
   */
  const observer = new IntersectionObserver(markCurrentHeading, {
    rootMargin: `-${contentsReadingLine}px 0px 0px 0px`
  })
  for (const heading of headings) {
    observer.observe(heading)
  }

  window.addEventListener('scrollend', () => {
    pressed = undefined
    markCurrentHeading()
  })

  // A pressed entry is marked at once, and holds the mark until its jump has landed.
  for (const link of links) {
    link.addEventListener('click', () => {
      const id = idOf(link)

      mark(id)
      if (releasesOnScrollEnd) {
        pressed = id
      }
    })
  }

  markCurrentHeading()
}
