import type { MarkdownInstance } from 'astro';
import { prepareArticles, pageSize, type Article } from './articles';

// Only reviewed Markdown belongs here. The filename is the permanent URL.
type Metadata = Omit<Article, 'slug' | 'headings' | 'body'>;
const files = import.meta.glob<MarkdownInstance<Metadata>>('../articles/*.md', { eager: true });
export const articles = prepareArticles(Object.entries(files).map(([file, item]) => ({
  ...item.frontmatter,
  slug: file.split('/').pop()!.slice(0,-3),
  headings: item.getHeadings().filter(h => h.depth === 2),
  body: item.rawContent(),
})));
export const articleContent = (slug: string) => files['../articles/' + slug + '.md'].Content;
export const pageCount = Math.ceil(articles.length / pageSize);
