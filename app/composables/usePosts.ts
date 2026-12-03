import type { PostsCollectionItem } from '@nuxt/content'
import { selectPublishedDocuments } from '~/utils/publishedDocuments'

export async function queryPublishedPosts(): Promise<PostsCollectionItem[]> {
  const posts = await queryCollection('posts')
    .where('draft', '=', false)
    .all()
  return selectPublishedDocuments(posts)
}
