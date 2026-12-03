import type { ProjectsCollectionItem } from '@nuxt/content'
import { selectPublishedDocuments } from '~/utils/publishedDocuments'

export async function queryPublishedProjects(): Promise<ProjectsCollectionItem[]> {
  const projects = await queryCollection('projects')
    .where('draft', '=', false)
    .all()
  return selectPublishedDocuments(projects)
}
