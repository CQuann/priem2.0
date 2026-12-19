import { prepareArticles, pageSize, type Article } from './articles';

// Only approved files belong here. No drafts or previews in the release build.
const files = import.meta.glob<Article>('../articles/*.json', { eager: true, import: 'default' });
for (const [file, item] of Object.entries(files)) {
  if (!file.endsWith('/' + item.slug + '.json')) throw new Error('Article slug and filename differ: ' + file);
}
export const articles = prepareArticles(Object.values(files));
export const pageCount = Math.ceil(articles.length / pageSize);
