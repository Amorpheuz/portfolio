import { defineCollection, defineContentConfig } from '@nuxt/content'
import { generalPageSchema, keyboardSchema, portfolioDataSchema, postSchema, projectSchema } from './lib/content.schema'
import { definePublishedDocumentSource } from './lib/content.sources'

export default defineContentConfig({
  collections: {
    pages: defineCollection({
      type: 'page',
      source: {
        include: 'pages/**/*.md',
        prefix: ''
      },
      schema: generalPageSchema
    }),
    keyboards: defineCollection({
      type: 'page',
      source: {
        include: 'keyboards/*.md',
        prefix: '/uses'
      },
      schema: keyboardSchema
    }),
    projects: defineCollection({
      type: 'page',
      source: definePublishedDocumentSource('projects'),
      schema: projectSchema
    }),
    posts: defineCollection({
      type: 'page',
      source: definePublishedDocumentSource('posts'),
      schema: postSchema
    }),
    data: defineCollection({
      type: 'data',
      source: 'data/**/*.{json,yaml,yml}',
      schema: portfolioDataSchema
    })
  }
})
