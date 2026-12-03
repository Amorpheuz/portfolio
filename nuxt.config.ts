import { globalRobotsDirective, resolveDiscoveryMode, writeDiscoveryContract } from './contracts/discovery.contract'
import { codeHighlightThemes } from './contracts/highlighting.contract'
import { canonicalOrigin, siteLanguage, writePublicDeliveryContract } from './contracts/routes.contract'
import { socialCardDimensions, socialCardExtension } from './contracts/social-card.contract'

// One build produces one discovery policy. Resolving the mode here keeps every route,
// the robots policy, and the generated artifacts describing the same deployment.
const discoveryMode = resolveDiscoveryMode(process.env)

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/content',
    'nuxt-og-image'
  ],

  devtools: {
    enabled: true
  },

  app: {
    // The document language of every generated document, including the two Deindexed
    // artifacts that never run `app.vue`. It is read from the site record rather than
    // spelled here, so the authored content contract stays its one authority.
    head: {
      htmlAttrs: { lang: siteLanguage }
    }
  },

  css: ['~/assets/css/main.css'],

  // A card states an absolute URL, because the platform fetching it is not on this
  // host. The origin is read from the site record through the delivery contract, so it
  // has one spelling here and in every generated document.
  site: {
    url: canonicalOrigin
  },

  content: {
    build: {
      // Screenshots become Figures while the document is parsed, so the caption a
      // project authors as a list item and the image's own dimensions are in the stored
      // body rather than worked out again on every render. `content.figures.ts` says why.
      transformers: ['~~/lib/content.transformers.ts']
    },
    database: {
      type: 'sqlite',
      filename: './.data/content/contents.sqlite'
    },
    experimental: {
      sqliteConnector: 'better-sqlite3'
    }
  },

  mdc: {
    // Syntax highlighting is the one thing the site's own palette cannot draw, so it is
    // drawn with two published VS Code themes instead. `highlighting.contract.ts` owns
    // the names, and why all three keys have to be stated to displace the three the
    // framework installs.
    highlight: {
      theme: codeHighlightThemes
    }
  },

  ui: {
    fonts: false,
    // The framework otherwise hands Tailwind the theme of every component it ships, so
    // the entry stylesheet carried the classes of well over a hundred components the
    // site never renders. Detection limits it to the components the app uses and those
    // they depend on, plus the prose recipes content renders through; that halves the
    // stylesheet every page waits on. A component only ever resolved by name at
    // runtime would be missed, and would be listed here instead of `true`.
    experimental: { componentDetection: true }
  },

  runtimeConfig: {
    public: {
      // Build-time crawler policy. Nothing resolves it at request time, because the
      // deployed artifact has no runtime Worker to resolve it with.
      robots: globalRobotsDirective(discoveryMode),
      // The footer's copyright year, fixed when the site is built so the prerendered
      // page and the hydrated one never disagree about it.
      copyrightYear: new Date().getFullYear(),
      // What a link is measured against to decide whether it leaves the site, so a
      // component decides it exactly as the content transformer does, wherever the
      // page is served from. `content.links.ts` states the rule.
      siteOrigin: canonicalOrigin
    }
  },

  routeRules: {
    '/': { prerender: true },
    '/about': { prerender: true },
    '/uses': { prerender: true },
    '/projects': { prerender: true },
    '/posts': { prerender: true }
  },

  features: {
    // Every page is prerendered and complete as HTML, so a production page ships none
    // of Nuxt's scripts: no entry, no chunks, no payload fetched, nothing to hydrate.
    // What a page does when pressed is the Page script's (`app/page-script/`), inlined
    // into every page, and every link is a full page load. Development keeps Vue for
    // hot reloading. Measured on a throttled phone, a page is usable about two seconds
    // sooner and a text page transfers about a sixth of the bytes, and a page left for
    // another site is restored from the back-forward cache rather than evicted by the
    // router.
    noScripts: 'production'
  },

  experimental: {
    // Cloudflare serves `404.html` for every miss, so it is rendered from `error.vue`
    // at build time rather than left an empty shell that only draws the page once the
    // app has loaded.
    prerenderErrorPages: [404]
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    preset: 'static',
    // Only the options the top-level `prerender` does not take stay here.
    prerender: {
      autoSubfolderIndex: false,
      failOnError: true
    }
  },

  typescript: {
    // The build-time delivery contract reads and writes generated output.
    nodeTsConfig: {
      compilerOptions: {
        types: ['node']
      }
    }
  },

  hooks: {
    // Runs once the public assets are in the generated output, so the redirect,
    // header, and Published resume contract lands beside them without a Worker.
    async 'nitro:build:public-assets'(nitro) {
      await writePublicDeliveryContract(nitro.options.output.publicDir, nitro.options.rootDir)
      await writeDiscoveryContract(nitro.options.output.publicDir, discoveryMode)
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  /**
   * The Social card every canonical route carries, drawn at build time.
   *
   * `zeroRuntime` is the setting that makes the module admissible at all: the
   * deployment is `nuxt generate` output behind an asset-only Worker, so nothing may be
   * rendered on request. It strips the runtime renderer from the build and leaves only
   * the prerender pass, which is where every card this site publishes is drawn.
   *
   * The size is the contract's rather than the module's: its own default is 1200×600,
   * and the platforms want 1.91:1. Emoji support is off because the design system's
   * emoji rule keeps them out of every title a card can carry, and leaving it on would
   * have a build reach for an icon service to draw one that cannot appear.
   */
  ogImage: {
    zeroRuntime: true,
    // Said twice on purpose. `zeroRuntime` strips the renderers from the build; this
    // states the same thing as a policy, so the module stops guessing what an
    // unrecognised `static` preset could run and there is a line to point at when
    // someone asks whether a card can be drawn on request. It cannot.
    compatibility: {
      runtime: { satori: false, takumi: false, resvg: false, sharp: false, browser: false }
    },
    defaults: {
      width: socialCardDimensions.width,
      height: socialCardDimensions.height,
      extension: socialCardExtension,
      emojis: false
    }
  },

  prerender: {
    crawlLinks: true,
    routes: ['/', '/about', '/uses', '/projects', '/posts']
  }
})
