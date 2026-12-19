export type ArticleImage = { src: string; alt: string; width: number; height: number };
export type Article = {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  author: string;
  publishedAt: string;
  updatedAt?: string;
  image?: ArticleImage;
  sections: { heading: string; paragraphs: string[]; bullets?: string[]; image?: ArticleImage }[];
  sources?: { href: string; name: string }[];
};

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' });
export const formatDate = (date: string) => dateFormat.format(new Date(date));
export const articlePath = (article: Article) => '/articles/' + article.slug + '/';
export const articleDate = (article: Article) => article.updatedAt ?? article.publishedAt;
export const listPath = (page: number) => page === 1 ? '/articles/' : '/articles/page/' + page + '/';
export const pageSize = 6;
export const minutes = (article: Article) => Math.max(1, Math.ceil(article.sections
  .flatMap(section => [section.heading, ...section.paragraphs, ...(section.bullets ?? [])])
  .join(' ').trim().split(/\s+/).length / 200));

function check(condition: unknown, detail: string) {
  if (!condition) throw new Error('Article validation: ' + detail);
}
function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0,10) === date;
}
function validateImage(image: ArticleImage | undefined, slug: string) {
  if (!image) return;
  check(Object.keys(image).every(key=>['src','width','height','alt'].includes(key)),slug+' image fields');
  check(/^\/articles-media\/[a-z0-9_-]+\.(?:webp|png|jpe?g|avif)$/.test(image.src)
    && image.alt.trim() && [image.width,image.height].every(n=>Number.isSafeInteger(n)&&n>0), slug + ' image');
}

export function prepareArticles(items: Article[]) {
  const seen = new Set<string>();
  for (const article of items) {
    const {slug, publishedAt, updatedAt, sections} = article;
    check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !['page','index'].includes(slug) && !seen.has(slug),slug);
    seen.add(slug);
    check(validDate(publishedAt) && (updatedAt === undefined || (validDate(updatedAt) && updatedAt >= publishedAt)),slug + ' dates');
    check([article.title,article.author,article.category,article.subtitle].every(value=>value?.trim()),slug+' metadata');
    check(sections.length,slug+' empty body');
    validateImage(article.image,slug);
    for (const section of sections) {
      check(section.heading.trim() && section.paragraphs.length && [...section.paragraphs,...(section.bullets ?? [])].every(value=>value.trim()),slug+' section');
      validateImage(section.image,slug);
    }
    for (const link of article.sources ?? []) {
      const url = new URL(link.href);
      check(url.protocol === 'https:' && !url.username && !url.password && link.name.trim(),slug+' source');
    }
  }
  return [...items].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug));
}
