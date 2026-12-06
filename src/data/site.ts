const configuredUrl = import.meta.env.PUBLIC_SITE_URL?.trim();

export const siteUrl = import.meta.env.PROD && configuredUrl ? new URL(configuredUrl) : null;

if (siteUrl && (siteUrl.protocol !== 'https:' || siteUrl.pathname !== '/' || siteUrl.search || siteUrl.hash || siteUrl.username || siteUrl.password)) {
  throw new Error('PUBLIC_SITE_URL must be an HTTPS origin, for example https://edu-traektoria.online');
}
