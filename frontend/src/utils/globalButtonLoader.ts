// Global button loader: automatically shows a spinner and disables any clicked
// button while an API request (fetch) triggered by that click is in flight.
let activeButton: HTMLButtonElement | null = null;
let activeButtonTimer: number | null = null;
let inFlightCount = 0;

function setButtonLoading(btn: HTMLButtonElement, loading: boolean) {
  if (loading) {
    if (btn.dataset.globalLoading === 'true') return;
    btn.dataset.globalLoading = 'true';
    btn.dataset.prevDisabled = btn.disabled ? 'true' : 'false';
    btn.disabled = true;
    btn.classList.add('opacity-75', 'cursor-wait');

    const spinner = document.createElement('span');
    spinner.className =
      'inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin mr-1.5 align-middle global-btn-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    btn.insertBefore(spinner, btn.firstChild);
  } else {
    if (btn.dataset.globalLoading !== 'true') return;
    delete btn.dataset.globalLoading;
    if (btn.dataset.prevDisabled !== 'true') {
      btn.disabled = false;
    }
    delete btn.dataset.prevDisabled;
    btn.classList.remove('opacity-75', 'cursor-wait');
    const spinner = btn.querySelector('.global-btn-spinner');
    if (spinner) spinner.remove();
  }
}

export function initGlobalButtonLoader() {
  if (typeof window === 'undefined' || (window as any).__globalBtnLoaderInit) return;
  (window as any).__globalBtnLoaderInit = true;

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button') as HTMLButtonElement | null;
      if (!btn || btn.disabled) return;
      activeButton = btn;
      if (activeButtonTimer) window.clearTimeout(activeButtonTimer);
      activeButtonTimer = window.setTimeout(() => {
        if (inFlightCount === 0) activeButton = null;
      }, 250);
    },
    true
  );

  const origFetch = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const boundBtn = activeButton;
    inFlightCount++;
    if (boundBtn) {
      setButtonLoading(boundBtn, true);
    }
    try {
      return await origFetch(...args);
    } finally {
      inFlightCount = Math.max(0, inFlightCount - 1);
      if (boundBtn && inFlightCount === 0) {
        setButtonLoading(boundBtn, false);
        activeButton = null;
      }
    }
  };
}
