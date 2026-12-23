const sazumi_chat = document.querySelector('[data-chat]');
const sazumi_messages = sazumi_chat.querySelector('[data-messages]');
const sazumi_form = sazumi_chat.querySelector('form');
const sazumi_input = sazumi_form.elements.message;
const sazumi_button = sazumi_form.querySelector('button');
const sazumi_error = sazumi_chat.querySelector('[data-chat-error]');

const sazumi_scrollDown = () => sazumi_messages.scrollTo({ top: sazumi_messages.scrollHeight });

function sazumi_showError(sazumi_text) {
  sazumi_error.textContent = sazumi_text;
  sazumi_error.hidden = !sazumi_text;
}

async function sazumi_refresh() {
  const sazumi_response = await fetch(sazumi_chat.dataset.chat).catch(() => null);
  if (!sazumi_response?.ok) return;
  if (sazumi_response.redirected) return location.reload();
  const sazumi_template = document.createElement('template');
  sazumi_template.innerHTML = await sazumi_response.text();
  const sazumi_items = [...sazumi_template.content.children];
  if (!sazumi_items.length) return sazumi_messages.replaceChildren();
  const sazumi_last = Number(sazumi_messages.lastElementChild?.dataset.at ?? 0);
  const sazumi_isAtEnd = sazumi_messages.scrollHeight - sazumi_messages.scrollTop - sazumi_messages.clientHeight < 80;
  const sazumi_new = sazumi_items.filter((sazumi_item) => Number(sazumi_item.dataset.at) > sazumi_last);
  sazumi_messages.append(...sazumi_new);
  if (sazumi_new.length && sazumi_isAtEnd) sazumi_scrollDown();
}

sazumi_form.addEventListener('submit', async (sazumi_event) => {
  sazumi_event.preventDefault();
  if (sazumi_button.disabled || !sazumi_input.value.trim()) return;
  sazumi_button.disabled = true;
  const sazumi_response = await fetch(sazumi_form.action, {
    method: 'POST',
    body: new URLSearchParams(new FormData(sazumi_form)),
    redirect: 'manual'
  }).catch(() => null);
  sazumi_button.disabled = false;
  if (sazumi_response?.type !== 'opaqueredirect') {
    return sazumi_showError(sazumi_response?.status === 429 ? 'Too many messages. Try again in a few minutes.' : 'That did not send. Try again.');
  }
  sazumi_showError('');
  sazumi_input.value = '';
  await sazumi_refresh();
  sazumi_scrollDown();
});

sazumi_input.addEventListener('keydown', (sazumi_event) => {
  if (sazumi_event.key !== 'Enter' || sazumi_event.shiftKey || sazumi_event.isComposing || matchMedia('(pointer: coarse)').matches) return;
  sazumi_event.preventDefault();
  sazumi_form.requestSubmit();
});

sazumi_scrollDown();
setInterval(() => {
  if (!document.hidden) sazumi_refresh();
}, 3000);
