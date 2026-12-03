import { resolve } from 'node:path'
import { addTemplate, addTypeTemplate, defineNuxtModule, updateTemplates } from '@nuxt/kit'
import { rolldown } from 'rolldown'

/**
 * Builds the Page script (`app/page-script/`) into the one string every page inlines.
 *
 * A production page carries none of Nuxt's scripts, so the Page script cannot ride in
 * the client bundle the way a component's script does: nothing would load it. It is
 * bundled here instead, on its own, into a minified immediately-invoked function, and
 * handed to the app as the default export of `#build/page-script.mjs`, which
 * `app/plugins/page-script.server.ts` writes into the document.
 *
 * Bundling, rather than inlining the sources as written, is what lets the script import
 * the site's own utilities, so the rule a behaviour follows is the one the unit tests
 * hold rather than a copy of it.
 */
const templateName = 'page-script.mjs'

export default defineNuxtModule({
  meta: { name: 'page-script' },

  setup(_options, nuxt) {
    const entry = resolve(nuxt.options.srcDir, 'page-script/index.ts')

    // Every file the last bundle was built from, so an edit to any of them rebuilds it.
    let sources = new Set<string>()

    addTemplate({
      filename: templateName,
      async getContents() {
        const bundle = await rolldown({ input: entry, platform: 'browser' })

        try {
          const { output: [chunk] } = await bundle.generate({ format: 'iife', minify: true })

          sources = new Set(chunk.moduleIds)

          return `export default ${JSON.stringify(chunk.code.trim())}\n`
        } finally {
          await bundle.close()
        }
      }
    })

    addTypeTemplate({
      filename: 'types/page-script.d.ts',
      getContents: () => [
        `declare module '#build/${templateName}' {`,
        '  const pageScript: string',
        '  export default pageScript',
        '}',
        ''
      ].join('\n')
    })

    nuxt.hook('builder:watch', async (_event, path) => {
      const changed = [resolve(nuxt.options.rootDir, path), resolve(nuxt.options.srcDir, path)]

      if (changed.some(file => sources.has(file))) {
        await updateTemplates({ filter: template => template.filename === templateName })
      }
    })
  }
})
