const consentKey = 'priem2.analytics';
type Consent = 'granted' | 'denied';
type Goal = 'exam_selection' | 'program_open' | 'university_click' | 'source_click';
type Metrika = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };

declare global {
  interface Window { ym?: Metrika }
}

function readConsent(): Consent | null {
  try {
    const stored = localStorage.getItem(consentKey);
    return stored === 'granted' || stored === 'denied' ? stored : null;
  } catch {
    return null;
  }
}

function storeConsent(consent: Consent) {
  try {
    localStorage.setItem(consentKey, consent);
  } catch {
    // The preference still applies to the current document.
  }
}

export function initMetrika(panel: HTMLElement) {
  const id = Number(panel.dataset.metrikaCounter);
  const settings = document.querySelector<HTMLButtonElement>('[data-analytics-settings]');
  if (!Number.isSafeInteger(id) || id <= 0 || !settings) return;

  let consent = readConsent();
  let initialized = false;
  let scriptLoaded = false;
  let restoreFocus = false;
  let queued: Metrika | undefined;

  function start() {
    if (initialized) return;
    initialized = true;
    const tag = document.createElement('script');
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + id;
    tag.async = true;
    tag.referrerPolicy = 'no-referrer';
    tag.addEventListener('load', () => { scriptLoaded = true; }, { once: true });
    tag.addEventListener('error', () => {
      if (window.ym === queued) window.ym = undefined;
      tag.remove();
      initialized = false;
    }, { once: true });

    if (!window.ym) {
      const queue: Metrika = (...args) => { (queue.a ??= []).push(args); };
      queue.l = Date.now();
      queued = window.ym = queue;
    }
    window.ym(id, 'init', {
      defer: true,
      webvisor: false,
      clickmap: false,
      trackLinks: false,
      trackHash: false,
      ecommerce: false,
      accurateTrackBounce: false,
      disableYtm: true,
    });
    const url = new URL(location.pathname, location.origin).href;
    const referer = document.referrer ? new URL(document.referrer).origin + '/' : '';
    window.ym(id, 'hit', url, { referer });
    if (document.querySelector('[data-program-page]')) reach('program_open');
    document.head.append(tag);
  }

  function reach(goal: Goal, callback?: () => void) {
    if (consent === 'granted') window.ym?.(id, 'reachGoal', goal, {}, callback);
  }

  function setPanel(open: boolean) {
    panel.hidden = !open;
    settings!.setAttribute('aria-expanded', String(open));
  }

  settings.hidden = false;
  setPanel(consent === null);
  if (consent === 'granted') start();

  settings.addEventListener('click', () => {
    restoreFocus = panel.hidden;
    setPanel(panel.hidden);
    if (restoreFocus) panel.querySelector('button')?.focus();
  });

  panel.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-analytics-choice]') : null;
    const choice = button?.dataset.analyticsChoice;
    if (choice !== 'granted' && choice !== 'denied') return;
    const mustStop = consent === 'granted' && choice === 'denied' && initialized;
    consent = choice;
    storeConsent(choice);
    setPanel(false);
    if (restoreFocus) settings.focus();
    if (mustStop) location.reload();
    else if (choice === 'granted') start();
  });

  function checkWithdrawal() {
    const stored = readConsent();
    if (consent === 'granted' && stored !== 'granted') {
      consent = stored;
      location.reload();
    }
  }

  window.addEventListener('storage', event => {
    if (event.key === consentKey || event.key === null) checkWithdrawal();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) checkWithdrawal();
  });

  document.addEventListener('change', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.checked && input.matches('#selection input[name="exam"]')) {
      reach('exam_selection');
    }
  });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || consent !== 'granted' || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[data-analytics-goal]');
    const goal = link?.dataset.analyticsGoal;
    if (!link || (goal !== 'university_click' && goal !== 'source_click')) return;
    const sameTab = !link.target || link.target === '_self';
    if (!scriptLoaded || !sameTab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download')) {
      reach(goal);
      return;
    }

    event.preventDefault();
    let navigating = false;
    const navigate = () => {
      if (navigating) return;
      navigating = true;
      location.assign(link.href);
    };
    window.setTimeout(navigate, 180);
    reach(goal, navigate);
  });
}
