export type Article = { slug: string; title: string; subtitle: string; publishedAt: string; updatedAt?: string; image?: { src: string; alt: string }; sections: { heading: string; paragraphs: string[] }[]; sources?: { href: string; name: string }[] };
// Publish only reviewed, current, rights-cleared content; keep drafts out of this array.
export const articles: Article[] = [];
