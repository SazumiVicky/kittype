import { sazumi_applyEvent, sazumi_createState, sazumi_isComplete, sazumi_scoreState } from '/shared/scoring.js';

const sazumi_find = (sazumi_selector) => document.querySelector(sazumi_selector);
const sazumi_test = sazumi_find('[data-test]');
const sazumi_result = sazumi_find('[data-result]');
const sazumi_stage = sazumi_find('[data-stage]');
const sazumi_words = sazumi_find('[data-words]');
const sazumi_input = sazumi_find('[data-input]');
const sazumi_tapText = sazumi_find('[data-tap-text]');
const sazumi_progress = sazumi_find('[data-progress]');
const sazumi_live = Object.fromEntries([...document.querySelectorAll('[data-live]')].map((sazumi_item) => [sazumi_item.dataset.live, sazumi_item]));
const sazumi_scores = Object.fromEntries([...document.querySelectorAll('[data-score]')].map((sazumi_item) => [sazumi_item.dataset.score, sazumi_item]));
const sazumi_modes = [...document.querySelectorAll('[name="mode"]')];
const sazumi_options = [...document.querySelectorAll('[name="mode"], [data-lengths] input')];
const sazumi_hasTouch = matchMedia('(pointer: coarse)').matches;
const sazumi_caret = Object.assign(document.createElement('span'), { className: 'caret' });

let sazumi_run = {};

const sazumi_clean = (sazumi_text) => sazumi_text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s/g, ' ');

function sazumi_readTyped(sazumi_text, sazumi_targets) {
  const sazumi_typed = [''];
  for (const sazumi_char of sazumi_clean(sazumi_text)) {
    const sazumi_index = sazumi_typed.length - 1;
    if (sazumi_char === ' ') {
      if (sazumi_typed[sazumi_index]) sazumi_typed.push('');
      continue;
    }
    sazumi_typed[sazumi_index] += sazumi_char;
    const sazumi_target = sazumi_targets[sazumi_index];
    const sazumi_isEnd = sazumi_index === sazumi_targets.length - 1 && sazumi_typed[sazumi_index] === sazumi_target;
    if (sazumi_typed[sazumi_index].length === sazumi_target?.length && !sazumi_isEnd) sazumi_typed.push('');
  }
  return sazumi_typed.join(' ');
}

async function sazumi_post(sazumi_url, sazumi_body) {
  const sazumi_response = await fetch(sazumi_url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sazumi_body)
  }).catch(() => {
    throw new Error('You seem to be offline. Check your connection and restart.');
  });
  const sazumi_data = await sazumi_response.json().catch(() => ({ error: 'Something broke on our side. Try again in a moment.' }));
  if (!sazumi_response.ok) throw Object.assign(new Error(sazumi_data.error), { status: sazumi_response.status });
  return sazumi_data;
}

function sazumi_showMessage(sazumi_message) {
  sazumi_tapText.textContent = sazumi_message;
  sazumi_stage.classList.add('is-blurred');
}

function sazumi_updateFocus() {
  if (!sazumi_run.passage || sazumi_run.done) return;
  if (document.activeElement === sazumi_input) return sazumi_stage.classList.remove('is-blurred');
  sazumi_showMessage(sazumi_hasTouch ? 'Tap to type' : 'Click to type');
}

function sazumi_placeCaret() {
  if (!sazumi_run.state) return;
  const sazumi_index = Math.min(sazumi_run.state.words.length, sazumi_run.elements.length) - 1;
  const sazumi_word = sazumi_run.elements[sazumi_index];
  const sazumi_length = sazumi_run.state.words[sazumi_index].length;
  const sazumi_letter = sazumi_word.children[sazumi_length];
  const sazumi_last = sazumi_word.lastElementChild;
  const sazumi_left = sazumi_letter ? sazumi_letter.offsetLeft : sazumi_last.offsetLeft + sazumi_last.offsetWidth;
  const sazumi_row = parseFloat(getComputedStyle(sazumi_words).lineHeight);
  sazumi_caret.style.transform = `translate(${sazumi_left}px, ${sazumi_word.offsetTop}px)`;
  sazumi_words.style.transform = `translateY(${-Math.max(0, sazumi_word.offsetTop - sazumi_row)}px)`;
}

function sazumi_renderPassage() {
  sazumi_run.elements = sazumi_run.state.targets.map((sazumi_target) => {
    const sazumi_word = Object.assign(document.createElement('span'), { className: 'word' });
    sazumi_word.append(...[...sazumi_target].map((sazumi_char) => Object.assign(document.createElement('span'), { className: 'letter', textContent: sazumi_char })));
    return sazumi_word;
  });
  sazumi_words.replaceChildren(sazumi_caret, ...sazumi_run.elements);
  sazumi_placeCaret();
}

function sazumi_renderWord(sazumi_index) {
  const sazumi_word = sazumi_run.elements[sazumi_index];
  if (!sazumi_word) return;
  const sazumi_target = sazumi_run.state.targets[sazumi_index];
  const sazumi_typed = sazumi_run.state.words[sazumi_index] ?? '';
  sazumi_word.querySelectorAll('.extra').forEach((sazumi_extra) => sazumi_extra.remove());
  [...sazumi_word.children].forEach((sazumi_letter, sazumi_position) => {
    const sazumi_char = sazumi_typed[sazumi_position];
    sazumi_letter.className = `letter ${sazumi_char ? (sazumi_char === sazumi_target[sazumi_position] ? 'ok' : 'bad') : ''}`;
  });
  for (const sazumi_char of sazumi_typed.slice(sazumi_target.length, sazumi_target.length + 8)) {
    sazumi_word.append(Object.assign(document.createElement('span'), { className: 'letter extra', textContent: sazumi_char }));
  }
  sazumi_word.classList.toggle('missed', sazumi_index < sazumi_run.state.words.length - 1 && sazumi_typed !== sazumi_target);
}

function sazumi_updateLive() {
  const sazumi_isWords = sazumi_run.mode === 'words';
  const sazumi_elapsed = sazumi_run.startedAt ? ((sazumi_run.finishedAt ?? performance.now()) - sazumi_run.startedAt) / 1000 : 0;
  const sazumi_seconds = sazumi_isWords ? sazumi_elapsed : Math.min(sazumi_elapsed, sazumi_run.duration);
  const sazumi_done = sazumi_isWords ? (sazumi_run.finishedAt ? sazumi_run.duration : (sazumi_run.state?.words.length ?? 1) - 1) : sazumi_seconds;
  sazumi_live.time.textContent = sazumi_isWords ? Math.floor(sazumi_seconds) : Math.ceil(sazumi_run.duration - sazumi_seconds);
  sazumi_progress.style.scale = `${sazumi_done / sazumi_run.duration} 1`;
  const sazumi_score = sazumi_run.startedAt ? sazumi_scoreState(sazumi_run.state, Math.max(sazumi_seconds, 1)) : { wpm: 0, cpm: 0, accuracy: 100, errors: 0 };
  sazumi_live.wpm.textContent = Math.round(sazumi_score.wpm);
  sazumi_live.cpm.textContent = sazumi_score.cpm;
  sazumi_live.accuracy.textContent = `${Math.round(sazumi_score.accuracy)}%`;
  sazumi_live.errors.textContent = sazumi_score.errors;
}

function sazumi_stop() {
  clearInterval(sazumi_run.ticker);
  clearInterval(sazumi_run.syncer);
  sazumi_run.done = true;
  document.body.classList.remove('is-typing');
}

function sazumi_sync() {
  const sazumi_active = sazumi_run;
  if (sazumi_active.sending) return;
  const sazumi_from = sazumi_active.sent;
  const sazumi_events = sazumi_active.events.slice(sazumi_from);
  sazumi_active.sending = sazumi_post(`/api/tests/${sazumi_active.id}/events`, { from: sazumi_from, events: sazumi_events })
    .then(() => {
      sazumi_active.sent = sazumi_from + sazumi_events.length;
    })
    .catch((sazumi_error) => {
      if (!sazumi_error.status || sazumi_error.status >= 500 || sazumi_active !== sazumi_run || sazumi_active.done) return;
      sazumi_stop();
      sazumi_showMessage(sazumi_error.message);
    })
    .finally(() => {
      sazumi_active.sending = null;
    });
}

function sazumi_showResult(sazumi_data) {
  const sazumi_titles = {
    legitimate: sazumi_data.personalBest ? 'New personal best' : 'Nice run',
    suspicious: 'This run is on hold',
    rejected: 'This run does not count'
  };
  const sazumi_notes = {
    legitimate: !sazumi_data.ranked ? 'Reach 75% accuracy to join the leaderboard.' : sazumi_data.saved ? '' : 'Create an account to save your next run and join the leaderboard.',
    suspicious: sazumi_data.saved
      ? 'Something about it looked unusual, so it stays off the leaderboard for now. Two clean runs at a similar speed will release it.'
      : 'Something about it looked unusual, so it would not reach the leaderboard.',
    rejected: 'We could not verify that it was typed by hand.'
  };
  sazumi_scores.wpm.textContent = sazumi_data.wpm;
  sazumi_scores.cpm.textContent = sazumi_data.cpm;
  sazumi_scores.errors.textContent = sazumi_data.errors;
  sazumi_scores.accuracy.textContent = `${sazumi_data.accuracy}%`;
  sazumi_scores.consistency.textContent = `${sazumi_data.consistency}%`;
  for (const sazumi_name of ['best', 'position']) {
    sazumi_find(`[data-score-box="${sazumi_name}"]`).hidden = sazumi_data[sazumi_name] === null;
    sazumi_scores[sazumi_name].textContent = sazumi_data[sazumi_name] ?? '';
  }
  sazumi_find('[data-result-title]').textContent = sazumi_titles[sazumi_data.status];
  const sazumi_note = sazumi_find('[data-result-note]');
  sazumi_note.textContent = sazumi_notes[sazumi_data.status];
  sazumi_note.hidden = !sazumi_note.textContent;
  sazumi_find('[data-board]')?.setAttribute('href', `/leaderboard?device=${sazumi_data.device}&mode=${sazumi_data.mode}&duration=${sazumi_data.duration}`);
  sazumi_test.hidden = true;
  sazumi_result.hidden = false;
  sazumi_find('[data-result-title]').focus({ preventScroll: true });
  scrollTo({ top: 0 });
}

async function sazumi_finish() {
  const sazumi_active = sazumi_run;
  sazumi_stop();
  sazumi_active.finishedAt = performance.now();
  sazumi_updateLive();
  sazumi_input.blur();
  sazumi_showMessage('Checking your run');
  await sazumi_active.sending;
  try {
    const sazumi_data = await sazumi_post(`/api/tests/${sazumi_active.id}/finish`, {
      from: sazumi_active.sent,
      events: sazumi_active.events.slice(sazumi_active.sent),
      signals: { ...sazumi_active.signals, touchPoints: navigator.maxTouchPoints, platform: navigator.platform, webdriver: navigator.webdriver }
    });
    if (sazumi_active === sazumi_run) sazumi_showResult(sazumi_data);
  } catch (sazumi_error) {
    if (sazumi_active === sazumi_run) sazumi_showMessage(sazumi_error.message);
  }
}

const sazumi_isTimeUp = () => sazumi_run.mode === 'time' && performance.now() - sazumi_run.startedAt >= sazumi_run.duration * 1000;

function sazumi_tick() {
  if (sazumi_isTimeUp()) return sazumi_finish();
  sazumi_updateLive();
}

async function sazumi_restart() {
  sazumi_stop();
  const sazumi_mode = sazumi_find('[name="mode"]:checked').value;
  const sazumi_duration = Number(sazumi_find(`[name="${sazumi_mode}"]:checked`).value);
  const sazumi_active = { mode: sazumi_mode, duration: sazumi_duration, events: [], sent: 0, typed: '', signals: { untrusted: 0, pastes: 0, keydowns: 0, hardwareKeys: 0, keys: [] }, pressed: new Map() };
  sazumi_run = sazumi_active;
  sazumi_input.value = '';
  sazumi_result.hidden = true;
  sazumi_test.hidden = false;
  sazumi_words.replaceChildren();
  sazumi_words.style.transform = '';
  sazumi_updateLive();
  sazumi_showMessage('Loading your passage');
  sazumi_input.focus({ preventScroll: true });
  try {
    const sazumi_session = await sazumi_post('/api/tests', { mode: sazumi_mode, duration: sazumi_duration });
    if (sazumi_active !== sazumi_run) return;
    sazumi_input.value = '';
    Object.assign(sazumi_active, sazumi_session, { state: sazumi_createState(sazumi_session.passage) });
    sazumi_renderPassage();
    sazumi_updateFocus();
  } catch (sazumi_error) {
    if (sazumi_active === sazumi_run) sazumi_showMessage(sazumi_error.message);
  }
}

sazumi_input.addEventListener('input', (sazumi_event) => {
  const sazumi_now = performance.now();
  if (!sazumi_run.state || sazumi_run.done) return;
  if (sazumi_run.startedAt && sazumi_isTimeUp()) return;
  if (!sazumi_event.isTrusted) sazumi_run.signals.untrusted++;
  const sazumi_before = sazumi_run.typed;
  const sazumi_next = sazumi_readTyped(sazumi_input.value, sazumi_run.state.targets);
  if (sazumi_next === sazumi_before) return;

  let sazumi_shared = 0;
  while (sazumi_shared < sazumi_before.length && sazumi_before[sazumi_shared] === sazumi_next[sazumi_shared]) sazumi_shared++;
  const sazumi_isFirst = !sazumi_run.startedAt;
  if (sazumi_isFirst) sazumi_run.startedAt = sazumi_now;
  const sazumi_change = [Math.floor(sazumi_now - sazumi_run.startedAt), sazumi_before.length - sazumi_shared, sazumi_next.slice(sazumi_shared)];
  const sazumi_oldCount = sazumi_run.state.words.length;
  sazumi_run.events.push(sazumi_change);
  sazumi_run.typed = sazumi_next;
  sazumi_applyEvent(sazumi_run.state, sazumi_change);

  const sazumi_firstWord = sazumi_next.slice(0, sazumi_shared).split(' ').length - 1;
  const sazumi_lastWord = Math.max(sazumi_oldCount, sazumi_run.state.words.length);
  for (let sazumi_index = Math.max(0, sazumi_firstWord - 1); sazumi_index < sazumi_lastWord; sazumi_index++) sazumi_renderWord(sazumi_index);
  sazumi_placeCaret();

  if (sazumi_isFirst) {
    document.body.classList.add('is-typing');
    sazumi_run.ticker = setInterval(sazumi_tick, 100);
    sazumi_run.syncer = setInterval(sazumi_sync, 2000);
    sazumi_sync();
  }
  if (sazumi_run.mode === 'words' && sazumi_isComplete(sazumi_run.state)) sazumi_finish();
});

sazumi_input.addEventListener('keydown', (sazumi_event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(sazumi_event.key)) sazumi_event.preventDefault();
  if (sazumi_event.repeat || !sazumi_run.signals) return;
  sazumi_run.signals.keydowns++;
  if (sazumi_event.key.length === 1) sazumi_run.pressed.set(sazumi_event.code, sazumi_event.timeStamp);
  if (sazumi_event.code && sazumi_event.code !== 'Unidentified') sazumi_run.signals.hardwareKeys++;
});

sazumi_input.addEventListener('keyup', (sazumi_event) => {
  const sazumi_start = sazumi_run.pressed?.get(sazumi_event.code);
  if (sazumi_start === undefined) return;
  sazumi_run.pressed.delete(sazumi_event.code);
  if (sazumi_run.startedAt && !sazumi_run.done) {
    sazumi_run.signals.keys.push([sazumi_start, sazumi_event.timeStamp].map((sazumi_time) => Math.round(sazumi_time - sazumi_run.startedAt)));
  }
});

for (const sazumi_name of ['paste', 'drop']) {
  sazumi_input.addEventListener(sazumi_name, (sazumi_event) => {
    sazumi_event.preventDefault();
    if (sazumi_run.signals) sazumi_run.signals.pastes++;
  });
}

sazumi_input.addEventListener('pointerup', () => setTimeout(() => sazumi_input.setSelectionRange(sazumi_input.value.length, sazumi_input.value.length)));
sazumi_input.addEventListener('focus', sazumi_updateFocus);
sazumi_input.addEventListener('blur', sazumi_updateFocus);

document.addEventListener('keydown', (sazumi_event) => {
  if (sazumi_event.key === 'Escape') return sazumi_restart();
  if (sazumi_event.key === ' ' && performance.now() - sazumi_run.finishedAt < 1000) sazumi_event.preventDefault();
});

document.querySelectorAll('[data-restart]').forEach((sazumi_button) => sazumi_button.addEventListener('click', sazumi_restart));

const sazumi_showLengths = () => document.querySelectorAll('[data-lengths]').forEach((sazumi_group) => {
  sazumi_group.hidden = !sazumi_modes.some((sazumi_mode) => sazumi_mode.checked && sazumi_mode.value === sazumi_group.dataset.lengths);
});

sazumi_options.forEach((sazumi_option) => {
  const sazumi_key = `kittype_${sazumi_option.name}`;
  if (localStorage.getItem(sazumi_key) === sazumi_option.value) sazumi_option.checked = true;
  sazumi_option.addEventListener('change', () => {
    localStorage.setItem(sazumi_key, sazumi_option.value);
    sazumi_showLengths();
    sazumi_restart();
  });
});
sazumi_showLengths();

addEventListener('resize', sazumi_placeCaret);
document.fonts.ready.then(sazumi_placeCaret);
sazumi_restart();
