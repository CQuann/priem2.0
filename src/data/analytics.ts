const counter = 114973459;
const preferenceKey = 'priem2-analytics-v1';
const linkGoals = ['university_outbound', 'source_outbound'] as const;
type LinkGoal = (typeof linkGoals)[number];
type Goal = LinkGoal | 'ege_selection' | 'program_card_view';
type Command = [number, string, ...unknown[]];
type Metrika = ((...command: Command) => void) & { a?: Command[]; l?: number };

export function setupAnalytics() {
  const panel = document.querySelector<HTMLElement>('[data-analytics-preference]');
  const settings = document.querySelector<HTMLButtonElement>('[data-analytics-settings]');
  if (!panel || !settings) return;

  const browser = window as Window & { ym?: Metrika };
  let active = false;
  let subjectSelected = false;

  function reach(goal: Goal) {
    if (active) browser.ym?.(counter, 'reachGoal', goal);
  }

  function enable() {
    if (active) return;
    active = true;
    const queue: Command[] = [];
    const ym: Metrika = (...command) => queue.push(command);
    ym.a = queue;
    ym.l = Date.now();
    browser.ym = ym;

    const pageUrl = new URL(location.pathname, location.origin).href;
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
    if (document.querySelector('[data-program-page]')) reach('program_card_view');

    const script = document.createElement('script');
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    document.head.append(script);
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.querySelector('button')?.focus();
  });
  const choose = (choice: 'allow' | 'deny') => {
    try { localStorage.setItem(preferenceKey, choice); } catch { /* The preference applies to this page. */ }
    panel.hidden = true;
    settings.focus({ preventScroll: true });
    if (choice === 'allow') enable();
    if (choice === 'deny' && active) {
      active = false;
      location.reload();
    }
  };
  panel.querySelector('[data-analytics-choice=allow]')?.addEventListener('click', () => choose('allow'));
  panel.querySelector('[data-analytics-choice=deny]')?.addEventListener('click', () => choose('deny'));

  document.addEventListener('change', event => {
    if (!active || subjectSelected || !(event.target instanceof HTMLInputElement)
        || !event.target.matches('#selection input[name=exam]:checked')) return;
    subjectSelected = true;
    reach('ege_selection');
  });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const goal = event.target.closest('a[data-analytics-goal]')?.getAttribute('data-analytics-goal');
    if (goal && linkGoals.includes(goal as LinkGoal)) reach(goal as LinkGoal);
  }, { capture: true });

  let preference: string | null = null;
  try { preference = localStorage.getItem(preferenceKey); } catch { /* Analytics stays off. */ }
  if (preference === 'allow') enable();
  else if (preference !== 'deny') panel.hidden = false;
}
