const sazumi_menu = document.querySelector('#menu');
const sazumi_menuButton = document.querySelector('[data-menu-button]');

const sazumi_toggleMenu = (sazumi_open) => {
  sazumi_menu.classList.toggle('is-open', sazumi_open);
  sazumi_menuButton.setAttribute('aria-expanded', sazumi_open);
};

sazumi_menuButton.addEventListener('click', () => sazumi_toggleMenu(!sazumi_menu.classList.contains('is-open')));

document.addEventListener('keydown', (sazumi_event) => {
  if (sazumi_event.key === 'Escape') sazumi_toggleMenu(false);
});

document.querySelectorAll('[data-open-modal]').forEach((sazumi_button) => {
  sazumi_button.addEventListener('click', () => document.getElementById(sazumi_button.dataset.openModal).showModal());
});

document.querySelectorAll('[data-close-modal]').forEach((sazumi_button) => {
  sazumi_button.addEventListener('click', () => sazumi_button.closest('dialog').close());
});

const sazumi_bell = document.querySelector('[data-bell]');
const sazumi_toast = document.querySelector('[data-toast]');
const sazumi_pageTitle = document.title;
let sazumi_toastTimer;

function sazumi_showToast(sazumi_item) {
  if (!sazumi_item || sazumi_item.at <= Number(localStorage.getItem('kittype_toast'))) return;
  localStorage.setItem('kittype_toast', sazumi_item.at);
  sazumi_toast.textContent = sazumi_item.text;
  sazumi_toast.href = sazumi_item.link;
  sazumi_toast.hidden = false;
  clearTimeout(sazumi_toastTimer);
  sazumi_toastTimer = setTimeout(() => {
    sazumi_toast.hidden = true;
  }, 8000);
}

async function sazumi_checkUnread() {
  if (document.hidden || document.body.classList.contains('is-typing')) return;
  const sazumi_response = await fetch('/api/notifications').catch(() => null);
  if (!sazumi_response?.ok) return;
  const { chat: sazumi_messages, notices: sazumi_notices, latest: sazumi_latest } = await sazumi_response.json();
  const sazumi_chat = location.pathname === '/support' ? 0 : sazumi_messages;
  const sazumi_total = sazumi_chat + sazumi_notices;
  document.querySelectorAll('[data-unread]').forEach((sazumi_badge) => {
    sazumi_badge.textContent = sazumi_chat;
    sazumi_badge.hidden = !sazumi_chat;
  });
  const sazumi_count = sazumi_bell.querySelector('[data-bell-count]');
  sazumi_count.textContent = sazumi_total > 99 ? '99+' : sazumi_total;
  sazumi_count.hidden = !sazumi_total;
  sazumi_bell.setAttribute('aria-label', sazumi_total ? `Notifications, ${sazumi_total} new` : 'Notifications');
  document.title = sazumi_total ? `(${sazumi_total}) ${sazumi_pageTitle}` : sazumi_pageTitle;
  sazumi_showToast(sazumi_latest.find((sazumi_item) => sazumi_item.link !== location.pathname));
}

if (sazumi_bell) {
  sazumi_checkUnread();
  setInterval(sazumi_checkUnread, 10000);
  document.addEventListener('visibilitychange', sazumi_checkUnread);
}

const sazumi_announcement = document.querySelector('[data-announcement]');
if (sazumi_announcement) {
  const sazumi_text = sazumi_announcement.querySelector('p').textContent;
  sazumi_announcement.hidden = localStorage.getItem('kittype_announcement') === sazumi_text;
  sazumi_announcement.querySelector('button').addEventListener('click', () => {
    localStorage.setItem('kittype_announcement', sazumi_text);
    sazumi_announcement.hidden = true;
  });
}
