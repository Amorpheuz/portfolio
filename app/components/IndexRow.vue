<script setup lang="ts">
/**
 * The design system's IndexRow: one project, post or role in a list, its title and
 * details on the left and its date on the right, on the title's first baseline. The
 * row is a list item, so the list it sits in is the caller's.
 *
 * - `project`: the title as an `h3` link, then the description and the technologies.
 * - `post`: the title as a link.
 * - `role`: "Role, Employer", with the employer quieter, and no link. About sets
 *   `twoLine` for the form it uses instead: what was held on the first line and where
 *   on the second, which is an organization and a role for a job and a qualification
 *   and an institution for a degree — two lines rather than one because About lists
 *   every record it holds, where Home lists only the most recent jobs. An `aside` sets
 *   a short note in brackets beside the title, quieter than it.
 *
 * Titles wrap rather than truncate, and the date never wraps, so a long title pushes
 * its row down while the date stays level with its first line. Below 600px the date
 * leaves the right-hand column: a project sets it before its technologies, and a post
 * or role sets it under the title.
 */
const props = defineProps<{
  variant: 'project' | 'post' | 'role'
  /** The document's title, or the role held. */
  title: string
  /** Where a project or post row leads. */
  to?: string
  /** The organization a role was held at, on the same line as the role. */
  employer?: string
  /** The Role variant's two-line form: `description` sits under the title. */
  twoLine?: boolean
  /** A short note beside a role's title, set in brackets, such as an employer's batch. */
  aside?: string
  description?: string
  tags?: readonly string[]
  /** The date as the row shows it: a year, "Aug 2020", or a range. */
  date: string
  /** The calendar date behind `date`, when there is one, for a `time` element. */
  datetime?: string
}>()

const tagList = computed(() => props.tags?.join(', '))
</script>

<template>
  <li
    class="index-row"
    :class="[`index-row-${props.variant}`, { 'index-row-two-line': props.twoLine }]"
  >
    <h3
      v-if="props.variant === 'project'"
      class="index-row-title"
    >
      <NuxtLink
        class="plain-link"
        :to="props.to"
      >
        {{ props.title }}
      </NuxtLink>
    </h3>
    <NuxtLink
      v-else-if="props.variant === 'post'"
      class="index-row-title plain-link"
      :to="props.to"
    >
      {{ props.title }}
    </NuxtLink>
    <span
      v-else
      class="index-row-title"
    >{{ props.title }}<template v-if="props.employer">, <span class="index-row-employer">{{ props.employer }}</span></template><template v-if="props.aside">{{ ' ' }}<span class="index-row-aside">({{ props.aside }})</span></template></span>

    <p
      v-if="props.description"
      class="index-row-description"
    >
      {{ props.description }}
    </p>
    <p
      v-if="tagList"
      class="index-row-tags"
    >
      {{ tagList }}
    </p>

    <time
      v-if="props.datetime"
      class="index-row-date"
      :datetime="props.datetime"
    >{{ props.date }}</time>
    <span
      v-else
      class="index-row-date"
    >{{ props.date }}</span>
  </li>
</template>

<style scoped>
.index-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 32px;
  row-gap: 6px;
  align-items: baseline;
  font-size: 18px;
  line-height: 1.4;
  color: var(--ink);
}

.index-row > * {
  grid-column: 1;
  margin: 0;
}

.index-row-date {
  grid-column: 2;
  grid-row: 1;
  font-size: 14px;
  color: var(--ink-subtle);
  font-variant-numeric: lining-nums tabular-nums;
  white-space: nowrap;
}

.index-row + .index-row {
  margin-top: 16px;
}

.index-row-project + .index-row-project {
  margin-top: 32px;
}

.index-row-project .index-row-title {
  font-size: 20px;
  font-weight: 500;
  line-height: 1.3;
}

.index-row-employer,
.index-row-description {
  color: var(--ink-muted);
}

.index-row-description {
  font-size: 16px;
  line-height: 1.5;
}

/*
 * An aside that does not fit beside the title moves under it whole, and wraps inside
 * itself only where it is wider than the column.
 */
.index-row-aside {
  display: inline-block;
  font-size: 16px;
  color: var(--ink-subtle);
}

.index-row-tags {
  font-size: 14px;
  line-height: 1.4;
  color: var(--ink-subtle);
}

/*
 * The two-line form: what was held, then where, close under it. Rows stand further
 * apart than the one-line form's so that the pair reads as one entry.
 */
.index-row-two-line {
  row-gap: 2px;
}

.index-row-two-line + .index-row-two-line {
  margin-top: 22px;
}

@media (max-width: 599px) {
  .index-row {
    display: flex;
    flex-wrap: wrap;
    column-gap: 12px;
    row-gap: 2px;
  }

  .index-row > * {
    flex-basis: 100%;
  }

  .index-row-date {
    flex-basis: auto;
  }

  .index-row + .index-row {
    margin-top: 20px;
  }

  .index-row-role + .index-row-role {
    margin-top: 16px;
  }

  /* A two-line row is twice the height of a one-line one, so it keeps its own air. */
  .index-row-two-line + .index-row-two-line {
    margin-top: 20px;
  }

  /* A project's last line is its year, then its technologies. */
  .index-row-project {
    row-gap: 6px;
  }

  .index-row-project + .index-row-project {
    margin-top: 28px;
  }

  .index-row-project .index-row-date {
    order: 1;
  }

  .index-row-project .index-row-tags {
    order: 2;
    flex: 1 1 0;
    min-width: 0;
  }
}
</style>
