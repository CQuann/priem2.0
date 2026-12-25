const counter = 114973459;
const preferenceKey = 'priem2-analytics-v1';
const linkGoals = ['university_outbound', 'source_outbound', 'article_to_catalog', 'tag_click'] as const;
type LinkGoal = (typeof linkGoals)[number];
type Goal = LinkGoal | 'article_view' | 'ege_selection' | 'program_card_view' | 'search_used' | 'results_requested'
  | 'results_empty' | 'score_started' | 'score_checked' | 'calendar_campus_selected' | 'calendar_outbound'
  | 'favorite_added' | 'comparison_added' | 'comparison_view' | 'comparison_link_copied'
  | 'sort_used' | 'filter_used' | 'favorites_view';
type Command = [number, string, ...unknown[]];
type Metrika = ((...command: Command) => void) & { a?: Command[]; l?: number };

// Only predefined campaign labels may accompany a page view. Never forward a
// full query, free-form terms, saved program IDs, or the comparison hash.
function analyticsUrl() {
  const url = new URL(location.pathname, location.origin);
  const params = new URLSearchParams(location.search);
  const allowed = {
    utm_source: /^(telegram|tg|vk|geekz|itkidz|yandex|google|newsletter|partner)$/,
    utm_medium: /^(social|post|messenger|email|referral|cpc|organic|qr)$/,
    utm_campaign: /^(mvp|launch|admissions|ege|articles|catalog|calendar|open_day)([_-]20(26|27))?$/,
    utm_content: /^(post|story|banner|button|link|video|bio)([_-][0-9]{1,2})?$/,
  };
  for (const [key, rule] of Object.entries(allowed)) {
    const values = params.getAll(key);
    if (values.length === 1 && rule.test(values[0])) url.searchParams.set(key,values[0]);
  }
  return url.href;
}

export function setupAnalytics() {
  const panel = document.querySelector<HTMLElement>('[data-analytics-preference]');
  const settings = document.querySelector<HTMLButtonElement>('[data-analytics-settings]');
  if (!panel || !settings) return;

  const browser = window as Window & { ym?: Metrika };
  let active = false;
  const recorded = new Set<Goal>();
  let searchTimer: number | undefined;
  let lastResult: { empty: boolean; comparable: boolean } | null = null;
  function clearAnalyticsCookies() {
    const names = document.cookie.split(';').map(part => part.trim().split('=')[0]).filter(name => /^_ym(?:_|$)/.test(name));
    const domains = ['', location.hostname, '.' + location.hostname];
    const paths = ['/', ...location.pathname.split('/').filter(Boolean).map((_, i, parts) => '/' + parts.slice(0, i + 1).join('/'))];
    for (const name of names) for (const domain of domains) for (const path of paths) document.cookie = name + '=; Max-Age=0; Path=' + path + (domain ? '; Domain=' + domain : '') + '; SameSite=Lax';
    try { for (const storage of [localStorage, sessionStorage]) for (const key of Object.keys(storage)) if (/^_ym(?:_|$)/.test(key)) storage.removeItem(key); } catch { /* Browser settings may block storage. */ }
  }

  function once(goal: Goal) {
    if (!active || recorded.has(goal)) return;
    recorded.add(goal);
    reach(goal);
  }

  function reach(goal: Goal) {
    if (active) browser.ym?.(counter, 'reachGoal', goal);
  }

  function listViews() {
    if (!active) return;
    if (document.querySelector('#favorites-list:not([hidden]) [data-program-route]')) once('favorites_view');
    if (document.querySelector('#compare-table:not([hidden]) table')) once('comparison_view');
  }

  function enable() {
    if (active) return;
    active = true;
    const queue: Command[] = [];
    const ym: Metrika = (...command) => queue.push(command);
    ym.a = queue;
    ym.l = Date.now();
    browser.ym = ym;

    const pageUrl = analyticsUrl();
    const referrer = document.referrer ? new URL(document.referrer).origin + '/' : '';
    ym(counter, 'init', {
      defer: true,
      webvisor: false,
      clickmap: false,
      trackLinks: false,
      accurateTrackBounce: false,
      ecommerce: false,
    });
    ym(counter, 'hit', pageUrl, { referer: referrer });
    listViews();
    if (document.querySelector('[data-article-page]')) once('article_view');
    if (document.querySelector('[data-program-page]')) reach('program_card_view');
    if (document.querySelector('#campus input:checked') || location.pathname === '/calendar/' && location.hash.startsWith('#campus-')) once('calendar_campus_selected');

    const script = document.createElement('script');
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    document.head.append(script);
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) { panel.scrollIntoView({block:'start'}); panel.querySelector('button')?.focus({preventScroll:true}); }
  });
  const choose = (choice: 'allow' | 'deny') => {
    try { localStorage.setItem(preferenceKey, choice); } catch { /* The preference applies to this page. */ }
    panel.hidden = true;
    settings.focus({ preventScroll: true });
    if (choice === 'allow') enable();
    if (choice === 'deny') {
      clearTimeout(searchTimer);
      clearAnalyticsCookies();
      if (active) { active = false; location.reload(); }
    }
  };
  panel.querySelector('[data-analytics-choice=allow]')?.addEventListener('click', () => choose('allow'));
  panel.querySelector('[data-analytics-choice=deny]')?.addEventListener('click', () => choose('deny'));

  const query = document.querySelector<HTMLInputElement>('#selection-search');
  const search = () => { if (query?.value.trim()) once('search_used'); };
  const measureResults = () => {
    if (!active) return;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      if (!active) return;
      search();
      if (lastResult?.empty) once('results_empty');
      if (lastResult?.comparable && recorded.has('score_started')) once('score_checked');
    }, 850);
  };
  document.addEventListener('priem-results-updated', event => {
    lastResult = (event as CustomEvent<{ empty: boolean; comparable: boolean }>).detail;
    measureResults();
  });
  query?.addEventListener('input', measureResults);
  document.querySelector('#selection')?.addEventListener('submit', () => {
    search();
    reach('results_requested');
    if (lastResult?.empty) once('results_empty');
    if (lastResult?.comparable && recorded.has('score_started')) once('score_checked');
  });
  document.querySelector('#campus')?.addEventListener('change', event => {
    if ((event.target as HTMLElement).matches('input:checked')) reach('calendar_campus_selected');
  });
  document.addEventListener('priem-list-added', event => {
    const kind = (event as CustomEvent<string>).detail;
    if (kind === 'favorite') reach('favorite_added');
    if (kind === 'compare') reach('comparison_added');
  });
  document.addEventListener('priem-cards-rendered', listViews);
  document.addEventListener('priem-comparison-rendered', listViews);
  document.addEventListener('priem-comparison-copied', () => reach('comparison_link_copied'));
  document.addEventListener('change', event => {
    const field = event.target;
    if (field instanceof HTMLSelectElement && field.id === 'results-sort') once('sort_used');
    if (field instanceof HTMLInputElement && field.checked &&
        field.matches('.selection [data-choice] input[type=checkbox], .selection [name=dvi], #selection-above, #topic-city input[type=checkbox], #uni-cities input[type=checkbox]')) {
      once('filter_used');
    }
    if (event.target instanceof HTMLInputElement && event.target.matches('#selection input[name=exam]:checked')) once('ege_selection');
  });
  document.addEventListener('input', event => {
    if (event.target instanceof HTMLInputElement && event.target.matches('#selection-sum, #selection-achievements') && event.target.value) once('score_started');
  }, { capture: true });
  const recordOutbound = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('#catalog [data-program] a')) search();
    const link = event.target.closest('a[data-analytics-goal]');
    const goal = link?.getAttribute('data-analytics-goal');
    if (goal && linkGoals.includes(goal as LinkGoal)) reach(goal as LinkGoal);
    if (goal === 'university_outbound' && link?.closest('.calendar-item')) reach('calendar_outbound');
  };
  document.addEventListener('click', recordOutbound, { capture: true });
  document.addEventListener('auxclick', event => { if (event.button === 1) recordOutbound(event); }, { capture: true });

  let preference: string | null = null;
  try { preference = localStorage.getItem(preferenceKey); } catch { /* Analytics stays off. */ }
  if (preference === 'allow') enable();
  else if (preference !== 'deny') panel.hidden = false;
}
