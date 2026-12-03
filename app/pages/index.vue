<script setup lang="ts">
import type { PostsCollectionItem, ProjectsCollectionItem } from '@nuxt/content'

/** What a Home row shows of a document; the body stays out of the page's payload. */
function toRow({ slug, title, description, tags, publishedAt }: PostsCollectionItem | ProjectsCollectionItem) {
  return { slug, title, description, tags, publishedAt }
}

async function selectRows(documents: Promise<(PostsCollectionItem | ProjectsCollectionItem)[]>) {
  const selection = selectHomeDocuments(await documents)
  return { rows: selection.documents.map(toRow), hasMore: selection.hasMore }
}

const { data: page } = await useAsyncData('page-home', () => queryCollection('pages').path('/').first())
const { data: records } = await usePortfolioData()
const { data: projects } = await useAsyncData('projects-home', () => selectRows(queryPublishedProjects()))
const { data: posts } = await useAsyncData('posts-home', () => selectRows(queryPublishedPosts()))

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Home page not found' })
}

// The authored introduction in two parts: its one large line, which crosses the frame,
// and the prose after it, which the margin names.
const [openingLine, ...elsewhere] = page.value.body.value
const opening = { type: 'minimark', value: [openingLine] }
const elsewhereCopy = { type: 'minimark', value: elsewhere }

const site = getPortfolioRecord(records.value, 'site')
const socials = getPortfolioRecord(records.value, 'socials')
const experience = getPortfolioRecord(records.value, 'experience')
const publishedResume = getPortfolioRecord(records.value, 'published-resume')

const email = socials.links.find(social => social.id === 'email')!
const emailAddress = email.href.replace(/^mailto:/, '')
// Both sit in a sentence, so both are prose links. The resume is a document rather than
// a page, so it opens in a tab of its own; `DestinationLink` decides that.
const emailLink = { href: email.href, label: emailAddress, prose: true }
const resumeLink = { href: publishedResume.pdfUrl, label: 'resume (PDF)', prose: true }

usePageSeo(site, {
  title: page.value.title,
  description: page.value.description,
  path: '/',
  schemaType: 'WebSite'
})
</script>

<template>
  <div class="landing page-sections">
    <!--
      The authored introduction opens with the page's one large line, which crosses the
      frame. The prose after it and the closing sentence each read in the text column
      with a name in the margin, set like the sections' names below but not headings:
      they name a paragraph rather than open a section. The closing sentence is built
      from the records, so the resume is offered only while it is published.
    -->
    <section
      class="landing-introduction page-opening"
      aria-label="Introduction"
    >
      <ContentRenderer :value="opening" />
      <div class="landing-introduction-parts">
        <div class="landing-introduction-part margin-grid">
          <div class="margin-name">
            Elsewhere
          </div>
          <ContentRenderer
            class="landing-introduction-copy"
            :value="elsewhereCopy"
          />
        </div>
        <div class="landing-introduction-part margin-grid">
          <div class="margin-name">
            Contact
          </div>
          <p>
            Write to me at <DestinationLink v-bind="emailLink" /><span v-if="publishedResume.published">, or read my <DestinationLink v-bind="resumeLink" /></span>.
          </p>
        </div>
      </div>
    </section>

    <MarginSection title="Projects">
      <ol v-if="projects?.rows.length">
        <IndexRow
          v-for="project in projects.rows"
          :key="project.slug"
          variant="project"
          :title="project.title"
          :to="`/projects/${project.slug}`"
          :description="project.description"
          :tags="project.tags"
          :date="formatPublishedYear(project.publishedAt)"
          :datetime="project.publishedAt"
        />
      </ol>
      <p
        v-else
        class="landing-note"
      >
        No projects yet.
      </p>
      <p
        v-if="projects?.hasMore"
        class="landing-more"
      >
        <NuxtLink
          class="plain-link"
          to="/projects"
        >
          All projects
        </NuxtLink>
      </p>
    </MarginSection>

    <MarginSection title="Posts">
      <ol v-if="posts?.rows.length">
        <IndexRow
          v-for="post in posts.rows"
          :key="post.slug"
          variant="post"
          :title="post.title"
          :to="`/posts/${post.slug}`"
          :date="formatPublishedMonth(post.publishedAt)"
          :datetime="post.publishedAt"
        />
      </ol>
      <p
        v-else
        class="landing-note"
      >
        No posts yet.
      </p>
      <p
        v-if="posts?.hasMore"
        class="landing-more"
      >
        <NuxtLink
          class="plain-link"
          to="/posts"
        >
          All posts
        </NuxtLink>
      </p>
    </MarginSection>

    <MarginSection title="Experience">
      <!-- One row per employer, named by the last role held there. -->
      <ol>
        <IndexRow
          v-for="item in experience.items"
          :key="`${item.organization}-${item.dates}`"
          variant="role"
          :title="item.roles.at(-1)!"
          :employer="item.organization"
          :date="item.dates"
        />
      </ol>
    </MarginSection>
  </div>
</template>

<style scoped>
/*
 * The landing page: the opening sentence across the frame, then the introduction's two
 * paragraphs in the text column, each named in the margin, then the sections. The
 * rhythm between them is `page-sections`, in `app/assets/css/main.css`.
 */

/*
 * The opening sentence stands off the introduction by the design system's `space-48`,
 * and the two named paragraphs stand `space-20` apart, the space between paragraphs.
 * The two distances belong to different pairs, so each is set on its own element.
 */
.landing-introduction :deep(h1) {
  margin: 0 0 var(--space-48);
  text-wrap: pretty;
}

.landing-introduction-parts {
  display: flex;
  flex-direction: column;
  gap: var(--space-20);
}

.landing-introduction :deep(h1 a) {
  text-decoration-thickness: 2px;
  text-underline-offset: 0.14em;
}

/* The authored paragraphs join their part's grid directly, in the text column. */
.landing-introduction-copy {
  display: contents;
}

.landing-introduction-part {
  row-gap: 20px;
}

.landing-introduction :deep(p) {
  grid-column: 2;
  margin: 0;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink-secondary);
  text-wrap: pretty;
}

.landing-note,
.landing-more {
  margin: 20px 0 0;
  font-size: 16px;
  line-height: 1.5;
}

.landing-note {
  color: var(--ink-muted);
}

/*
 * "All projects" and "All posts" are plain links in the secondary ink the navigation
 * uses, so they read as a way onward rather than as one more row.
 */
.landing-more {
  color: var(--ink-secondary);
}

/*
 * Below 920px the sentence stands off the introduction by `space-32`, and each name sits
 * just above its paragraph, closer than to the one before.
 */
@media (max-width: 919px) {
  .landing-introduction :deep(h1) {
    margin-bottom: var(--space-32);
  }

  .landing-introduction-part {
    row-gap: 8px;
  }

  .landing-introduction :deep(p) {
    grid-column: 1;
  }
}
</style>
