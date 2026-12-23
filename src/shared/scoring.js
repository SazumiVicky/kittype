const sazumi_round = (sazumi_value) => Math.round(sazumi_value * 10) / 10;

export function sazumi_createState(sazumi_passage) {
  return { targets: sazumi_passage.split(' '), words: [''], correct: 0, errors: 0 };
}

export function sazumi_applyEvent(sazumi_state, [, sazumi_deleted, sazumi_inserted]) {
  const { targets: sazumi_targets, words: sazumi_words } = sazumi_state;
  for (let sazumi_step = 0; sazumi_step < sazumi_deleted; sazumi_step++) {
    const sazumi_last = sazumi_words.length - 1;
    if (sazumi_words[sazumi_last]) sazumi_words[sazumi_last] = sazumi_words[sazumi_last].slice(0, -1);
    else if (sazumi_last > 0) sazumi_words.pop();
  }
  for (const sazumi_char of sazumi_inserted) {
    const sazumi_index = sazumi_words.length - 1;
    const sazumi_target = sazumi_targets[sazumi_index] ?? '';
    const sazumi_length = sazumi_words[sazumi_index].length;
    const sazumi_isSpace = sazumi_char === ' ';
    const sazumi_isCorrect = sazumi_isSpace ? sazumi_length === sazumi_target.length : sazumi_target[sazumi_length] === sazumi_char;
    sazumi_state[sazumi_isCorrect ? 'correct' : 'errors']++;
    if (sazumi_isSpace) sazumi_words.push('');
    else sazumi_words[sazumi_index] += sazumi_char;
  }
}

export function sazumi_isComplete({ targets: sazumi_targets, words: sazumi_words }) {
  return sazumi_words.length > sazumi_targets.length
    || (sazumi_words.length === sazumi_targets.length && sazumi_words.at(-1) === sazumi_targets.at(-1));
}

export function sazumi_scoreState(sazumi_state, sazumi_seconds) {
  const sazumi_last = sazumi_state.words.length - 1;
  const sazumi_chars = sazumi_state.words.reduce((sazumi_sum, sazumi_word, sazumi_index) => {
    const sazumi_target = sazumi_state.targets[sazumi_index] ?? '';
    if (sazumi_index < sazumi_last) return sazumi_sum + (sazumi_word === sazumi_target ? sazumi_word.length + 1 : 0);
    return sazumi_sum + (sazumi_target.startsWith(sazumi_word) ? sazumi_word.length : 0);
  }, 0);
  const sazumi_minutes = sazumi_seconds / 60;
  const sazumi_total = sazumi_state.correct + sazumi_state.errors;
  return {
    wpm: sazumi_round(sazumi_chars / 5 / sazumi_minutes),
    cpm: Math.round(sazumi_chars / sazumi_minutes),
    accuracy: sazumi_total ? sazumi_round((sazumi_state.correct / sazumi_total) * 100) : 0,
    errors: sazumi_state.errors
  };
}

export function sazumi_scoreConsistency(sazumi_events, sazumi_seconds) {
  const sazumi_count = Math.max(1, Math.round(sazumi_seconds));
  const sazumi_buckets = Array(sazumi_count).fill(0);
  for (const [sazumi_time, , sazumi_inserted] of sazumi_events) {
    sazumi_buckets[Math.min(Math.floor((sazumi_time / 1000 / sazumi_seconds) * sazumi_count), sazumi_count - 1)] += sazumi_inserted.length;
  }
  const sazumi_mean = sazumi_buckets.reduce((sazumi_a, sazumi_b) => sazumi_a + sazumi_b, 0) / sazumi_count;
  if (!sazumi_mean) return 0;
  const sazumi_variance = sazumi_buckets.reduce((sazumi_sum, sazumi_chars) => sazumi_sum + (sazumi_chars - sazumi_mean) ** 2, 0) / sazumi_count;
  return sazumi_round(Math.max(0, 100 * (1 - Math.sqrt(sazumi_variance) / sazumi_mean)));
}
