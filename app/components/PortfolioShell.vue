<script setup lang="ts">
import type { PortfolioRecordOfKind } from '~/composables/usePortfolioData'

const props = defineProps<{
  site: PortfolioRecordOfKind<'site'>
  navigation: PortfolioRecordOfKind<'navigation'>
  socials: PortfolioRecordOfKind<'socials'>
  publishedResume: PortfolioRecordOfKind<'published-resume'>
}>()

defineSlots<{
  default(): unknown
}>()

const route = useRoute()

/**
 * The section a page belongs to is current, not only the section's own index: a post
 * marks Posts and a project marks Projects, because the reader is still in that section.
 */
function isCurrentSection(to: string): boolean {
  return route.path === to || route.path.startsWith(`${to}/`)
}

/**
 * Everything the header offers, in order: the four sections, then the Published resume
 * as the global action that ends the list. The resume is a document rather than a
 * section, so it is never marked current, and it opens in a tab of its own
 * (`DestinationLink` decides that).
 */
const destinations = computed(() => [
  ...props.navigation.items.map(item => ({
    label: item.label,
    to: item.to,
    current: isCurrentSection(item.to)
  })),
  ...(props.publishedResume.published
    ? [{ label: 'Resume', to: props.publishedResume.pdfUrl, current: false }]
    : [])
])

/**
 * The colour-mode button's label. The build cannot know which mode a visitor will
 * arrive in, so the Page script (`app/page-script/colour-mode.ts`) writes the label
 * again once it does, and answers the press.
 */
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')

const copyrightYear = useRuntimeConfig().public.copyrightYear

/** The owner's profiles. Email is left to the home introduction. */
const profileLinks = computed(() => props.socials.links.filter(social => social.id !== 'email'))
</script>

<template>
  <a
    class="skip-link"
    href="#main-content"
  >
    Skip to main content
  </a>

  <header class="shell-header frame">
    <NuxtLink
      class="site-name plain-link"
      to="/"
    >
      {{ props.site.name }}
    </NuxtLink>

    <div class="shell-header-actions">
      <nav
        class="shell-nav"
        aria-label="Primary navigation"
      >
        <DestinationLink
          v-for="destination in destinations"
          :key="destination.to"
          class="plain-link"
          :href="destination.to"
          :label="destination.label"
          :aria-current="destination.current ? 'page' : undefined"
        />
      </nav>

      <button
        type="button"
        class="shell-icon-button"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        data-colour-mode-toggle
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="8.5"
          />
          <path
            d="M12 3.5a8.5 8.5 0 0 1 0 17z"
            fill="currentColor"
          />
        </svg>
      </button>
    </div>

    <!--
      Below 600px the navigation moves behind a Menu button: a disclosure that opens the
      links below the header and pushes the page down, rather than a dialog over it. It
      is the browser's own disclosure, so it opens, closes, swaps its label and says
      whether it is expanded with no script at all; the Page script adds Escape
      (`app/page-script/menu.ts`).
    -->
    <details
      class="shell-menu"
      data-menu
    >
      <!--
        Both labels are always laid out, one over the other, and the one not in force is
        hidden rather than removed: the button is as wide as its wider label in either
        state, so opening it never moves the colour-mode button beside it. A hidden label
        is also left out of the name the button is announced by.
      -->
      <summary class="shell-menu-button">
        <span class="shell-menu-label-closed">Menu</span>
        <span class="shell-menu-label-open">Close</span>
      </summary>

      <nav
        class="shell-menu-list"
        aria-label="Mobile navigation"
      >
        <DestinationLink
          v-for="destination in destinations"
          :key="destination.to"
          class="plain-link"
          :href="destination.to"
          :label="destination.label"
          :aria-current="destination.current ? 'page' : undefined"
        />
      </nav>
    </details>
  </header>

  <main
    id="main-content"
    class="frame"
    tabindex="-1"
  >
    <slot />
  </main>

  <footer class="shell-footer frame">
    <p>© {{ copyrightYear }} {{ props.site.owner }}</p>

    <nav aria-label="Contact and social links">
      <DestinationLink
        v-for="profile in profileLinks"
        :key="profile.id"
        class="plain-link"
        :href="profile.href"
        :label="profile.label"
      />
    </nav>
  </footer>
</template>

<style scoped>
/*
 * The design system's SiteHeader: the name on the left and the navigation on the right,
 * aligned to the frame's edges. No bar, no border and nothing sticky; the header is the
 * top line of the document.
 */
.shell-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
}

/* On phones the Menu button joins the row too, so the name holds the space between. */
.shell-header > .site-name {
  margin-right: auto;
}

/* The name itself is `site-name`, in `app/assets/css/main.css`. */
.shell-header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  height: var(--header-height);
  /* The icon, not its 44px target, aligns with the frame's right edge. */
  margin-right: -12px;
}

.shell-nav {
  display: flex;
  align-items: center;
  gap: 28px;
  font-size: 16px;
  line-height: 1.5;
  color: var(--ink-secondary);
}

/*
 * In the header the current section is marked in ink with a quiet underline rather than
 * the Accent, so it reads as where the visitor is rather than as another link. The open
 * Menu marks it in the Accent instead, below.
 */
.shell-nav a[aria-current="page"] {
  color: var(--ink);
  text-decoration-line: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.4em;
  text-decoration-color: var(--ink-subtle);
}

.shell-icon-button,
.shell-menu-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: var(--touch-target);
  border-radius: 4px;
  color: var(--ink-secondary);
  cursor: pointer;
}

.shell-icon-button {
  width: var(--touch-target);
}

.shell-menu-button {
  padding: 0 12px;
  font-size: 16px;
  /* The disclosure marker `summary` is drawn with; the label says what it does. */
  list-style: none;
}

.shell-menu-button::-webkit-details-marker {
  display: none;
}

/* Both labels share one cell, so the button is as wide as the wider of them. */
.shell-menu-button {
  display: inline-grid;
  justify-items: end;
}

.shell-menu-button > span {
  grid-area: 1 / 1;
}

.shell-menu:not([open]) .shell-menu-label-open,
.shell-menu[open] .shell-menu-label-closed {
  visibility: hidden;
}

.shell-menu {
  display: none;
}

/*
 * The design system's SiteFooter: a rule across the frame, the copyright on the left in
 * the subtlest ink and the profile links on the right.
 */
.shell-footer {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 104px;
  padding: 32px 0 56px;
  border-top: 1px solid var(--rule);
  font-size: 16px;
  line-height: 1.5;
  color: var(--ink-subtle);
}

.shell-footer nav {
  display: flex;
  flex-wrap: wrap;
  column-gap: 24px;
  color: var(--ink-secondary);
}

/* Below 600px the links, Resume included, move behind the Menu button. */
@media (max-width: 599px) {
  /* The Menu button is the last thing on the row now, so it meets the frame's edge. */
  .shell-header-actions {
    gap: 0;
    margin-right: 0;
  }

  .shell-nav {
    display: none;
  }

  /*
   * The disclosure lends its two parts to the header rather than boxing them: the
   * button sits in the row beside the colour-mode button, and the list wraps to a row
   * of its own below. `details` hides its content by the box it wraps it in, which
   * dissolves with it, so the closed list is hidden here instead.
   */
  .shell-menu,
  .shell-menu::details-content {
    display: contents;
  }

  .shell-menu-button {
    margin-right: -12px;
  }

  .shell-menu:not([open]) > .shell-menu-list {
    display: none;
  }

  /* The open menu fills the frame's width below the header, pushing the page down. */
  .shell-menu-list {
    display: flex;
    flex-direction: column;
    flex-basis: 100%;
    padding: 12px 0 28px;
    border-bottom: 1px solid var(--rule);
    color: var(--ink-secondary);
  }

  .shell-menu-list a {
    padding: 10px 0;
    font-size: 22px;
    line-height: 1.25;
  }

  .shell-menu-list a[aria-current="page"] {
    color: var(--accent);
  }

  /* The links rise above the copyright, each a 44px target. */
  .shell-footer {
    flex-direction: column-reverse;
    align-items: flex-start;
    gap: 12px;
    margin-top: 72px;
    padding-top: 22px;
  }

  .shell-footer nav a {
    padding: 10px 0;
  }
}
</style>
