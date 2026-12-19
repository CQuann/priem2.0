import type { APIRoute, GetStaticPaths } from 'astro';
import { articles } from '../data/articles';
import { topics } from '../data/topics';
import { catalogAsOf, landings, programs, universities, universityPath } from '../data/catalog';
import { siteContentUpdatedAt, siteUrl } from '../data/site';

export const getStaticPaths: GetStaticPaths = () => siteUrl ? [{ params: { sitemap: 'sitemap' } }] : [];

export const GET: APIRoute = () => {
  const paths = ['/', '/vuz/', '/about/', '/calendar/', '/privacy/', ...(articles.length ? ['/articles/', ...articles.map(article => '/articles/' + article.slug + '/')] : []), ...topics.filter(topic => topic.indexable).map(topic => topic.route), ...universities.map(item => universityPath(item.slug)), ...programs.map(item => item.route), ...landings.map(item => item.route)];
  const lastmod = catalogAsOf > siteContentUpdatedAt ? catalogAsOf : siteContentUpdatedAt;
  const urls = [...new Set(paths)].map(path => '  <url><loc>' + new URL(path, siteUrl!).href + '</loc><lastmod>' + lastmod + '</lastmod></url>');
  return new Response(['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>'].join('\n'),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
