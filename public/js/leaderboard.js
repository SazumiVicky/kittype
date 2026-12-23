const sazumi_board = document.querySelector('[data-leaderboard]');
const sazumi_form = document.querySelector('[data-search]');
let sazumi_lastHtml = '';
let sazumi_request;
let sazumi_searchTimer;

const sazumi_readRows = () => new Map([...sazumi_board.querySelectorAll('[data-row]')].map((sazumi_row) => [sazumi_row.dataset.row, sazumi_row]));

function sazumi_animateRows(sazumi_before) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [sazumi_name, sazumi_row] of sazumi_readRows()) {
    const sazumi_top = sazumi_row.getBoundingClientRect().top;
    const sazumi_frames = sazumi_before.has(sazumi_name)
      ? [{ transform: `translateY(${sazumi_before.get(sazumi_name) - sazumi_top}px)` }, { transform: 'none' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    sazumi_row.animate(sazumi_frames, { duration: 400, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  }
}

async function sazumi_refresh(sazumi_isPoll = false) {
  sazumi_request?.abort();
  sazumi_request = new AbortController();
  const { signal: sazumi_signal } = sazumi_request;
  if (!sazumi_isPoll) sazumi_board.setAttribute('aria-busy', 'true');
  try {
    const sazumi_response = await fetch(`/leaderboard/content${location.search}`, { signal: sazumi_signal });
    if (!sazumi_response.ok) throw new Error('Leaderboard unavailable');
    const sazumi_html = await sazumi_response.text();
    if (sazumi_html !== sazumi_lastHtml) {
      const sazumi_before = new Map([...sazumi_readRows()].map(([sazumi_name, sazumi_row]) => [sazumi_name, sazumi_row.getBoundingClientRect().top]));
      const sazumi_focused = sazumi_board.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null;
      const sazumi_isFirstPoll = sazumi_isPoll && !sazumi_lastHtml;
      sazumi_board.innerHTML = sazumi_html;
      sazumi_lastHtml = sazumi_html;
      if (sazumi_focused) sazumi_board.querySelector(`a[href="${CSS.escape(sazumi_focused)}"]`)?.focus({ preventScroll: true });
      if (!sazumi_isFirstPoll) sazumi_animateRows(sazumi_before);
    }
    sazumi_board.removeAttribute('aria-busy');
  } catch (sazumi_error) {
    if (sazumi_error.name === 'AbortError') return;
    sazumi_board.removeAttribute('aria-busy');
    if (!sazumi_isPoll) location.reload();
  }
}

function sazumi_syncForm() {
  const sazumi_query = new URLSearchParams(location.search);
  for (const sazumi_name of ['device', 'mode', 'duration']) {
    if (sazumi_query.has(sazumi_name)) sazumi_form.elements[sazumi_name].value = sazumi_query.get(sazumi_name);
  }
  if (document.activeElement !== sazumi_form.elements.search) sazumi_form.elements.search.value = sazumi_query.get('search') ?? '';
}

function sazumi_search(sazumi_event) {
  sazumi_event?.preventDefault();
  clearTimeout(sazumi_searchTimer);
  history.replaceState(null, '', `/leaderboard?${new URLSearchParams(new FormData(sazumi_form))}`);
  sazumi_refresh();
}

sazumi_board.addEventListener('click', (sazumi_event) => {
  const sazumi_link = sazumi_event.target.closest('[data-board-link]');
  if (!sazumi_link || sazumi_event.ctrlKey || sazumi_event.metaKey || sazumi_event.shiftKey) return;
  sazumi_event.preventDefault();
  history.pushState(null, '', sazumi_link.href);
  sazumi_syncForm();
  sazumi_refresh();
});

sazumi_form.addEventListener('submit', sazumi_search);
sazumi_form.elements.search.addEventListener('input', () => {
  clearTimeout(sazumi_searchTimer);
  sazumi_searchTimer = setTimeout(sazumi_search, 250);
});

addEventListener('popstate', () => {
  sazumi_syncForm();
  sazumi_refresh();
});

setInterval(() => {
  if (!document.hidden && !sazumi_board.hasAttribute('aria-busy')) sazumi_refresh(true);
}, 10000);
