import { prepareArticles, pageSize, type Article } from './articles';

// Only approved files belong here. No drafts or previews in the release build.
const files = import.meta.glob<Article>('../articles/*.json', { eager: true, import: 'default' });
export const articles = prepareArticles(Object.values(files));
export const pageCount = Math.ceil(articles.length / pageSize);
