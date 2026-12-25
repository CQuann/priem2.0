export const compareLimit = 25;
export type ListKind = 'favorite' | 'compare';
const keys: Record<ListKind, string> = { favorite: 'priem-favorites-v1', compare: 'priem-comparison-v1' };
const memory = new Map<ListKind, string[]>();
const failedWrites = new Set<ListKind>();
export function normalizeRoutes(value: unknown, kind: ListKind): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((path): path is string => typeof path === 'string' && /^\/vuz\/[^/?#]+\/[^/?#]+\/$/u.test(path)))].slice(0, kind === 'compare' ? compareLimit : 2000) : [];
}
export function readList(kind: ListKind): string[] {
  if (failedWrites.has(kind)) return memory.get(kind) ?? [];
  try {
    let saved = localStorage.getItem(keys[kind]);
    if (kind === 'compare' && saved === null) {
      const legacy = sessionStorage.getItem(keys[kind]);
      if (legacy !== null) {
        const migrated = normalizeRoutes(JSON.parse(legacy), kind);
        localStorage.setItem(keys[kind], JSON.stringify(migrated));
        saved = JSON.stringify(migrated);
      }
    }
    const result = normalizeRoutes(JSON.parse(saved ?? '[]'), kind);
    memory.set(kind, result);
    return result;
  } catch { return memory.get(kind) ?? []; }
}
export function writeList(kind: ListKind, routes: string[]) {
  const result = normalizeRoutes(routes, kind);
  memory.set(kind, result);
  let persisted = true;
  try { localStorage.setItem(keys[kind], JSON.stringify(result)); failedWrites.delete(kind); } catch { persisted = false; failedWrites.add(kind); }
  window.dispatchEvent(new CustomEvent('priem-list-change', { detail: { kind, persisted } }));
  return persisted;
}
export function toggleRoute(kind: ListKind, route: string) {
  const routes = readList(kind);
  if (routes.includes(route)) return { full: false, persisted: writeList(kind, routes.filter(item => item !== route)) };
  if (kind === 'compare' && routes.length >= compareLimit) return { full: true, persisted: true };
  const persisted = writeList(kind, [...routes, route]);
  if (persisted && readList(kind).includes(route)) {
    document.dispatchEvent(new CustomEvent('priem-list-added', {detail:kind}));
  }
  return { full: false, persisted };
}
