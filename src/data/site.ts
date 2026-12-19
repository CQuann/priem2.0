const configuredUrl = import.meta.env.PUBLIC_SITE_URL?.trim();

export const siteUrl = import.meta.env.PROD && configuredUrl ? new URL(configuredUrl) : null;
export const metricsEnabled = siteUrl?.hostname === 'edu-traektoria.online' && import.meta.env.PUBLIC_METRIKA_ENABLED === 'true';
export const projectEmail = 'support@geekz.ru';
export const siteContentUpdatedAt = '2026-12-19';
export const feedbackUrl = 'mailto:' + projectEmail + '?subject=' + encodeURIComponent('Ошибка в каталоге «Приём 2.0»');

export function structuredJson(value: unknown) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

if (siteUrl && (siteUrl.protocol !== 'https:' || siteUrl.pathname !== '/' || siteUrl.search || siteUrl.hash || siteUrl.username || siteUrl.password)) {
  throw new Error('PUBLIC_SITE_URL must be an HTTPS origin, for example https://edu-traektoria.online');
}
