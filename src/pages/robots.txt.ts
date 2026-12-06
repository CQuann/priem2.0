import type { APIRoute } from 'astro';
import { siteUrl } from '../data/site';

export const GET: APIRoute = () => new Response(siteUrl
  ? 'User-agent: *\nDisallow:\nSitemap: ' + new URL('/sitemap.xml', siteUrl).href + '\n'
  : 'User-agent: *\nDisallow: /\n',
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
