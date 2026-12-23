const sazumi_limits = {
  desktop: { review: 220, reject: 350 },
  mobile: { review: 150, reject: 250 }
};

function sazumi_getIntervals(sazumi_events, sazumi_insideWords = false) {
  const sazumi_intervals = [];
  for (let sazumi_index = 1; sazumi_index < sazumi_events.length; sazumi_index++) {
    const [sazumi_time, sazumi_deleted, sazumi_inserted] = sazumi_events[sazumi_index];
    const [sazumi_before, , sazumi_previous, sazumi_endedWord] = sazumi_events[sazumi_index - 1];
    if (sazumi_insideWords && (sazumi_inserted === ' ' || sazumi_previous === ' ' || sazumi_endedWord)) continue;
    const sazumi_gap = sazumi_time - sazumi_before;
    if (!sazumi_deleted && sazumi_inserted.length === 1 && sazumi_gap <= 2000) sazumi_intervals.push(sazumi_gap);
  }
  return sazumi_intervals;
}

function sazumi_measure(sazumi_values) {
  const sazumi_sorted = [...sazumi_values].sort((sazumi_a, sazumi_b) => sazumi_a - sazumi_b);
  const sazumi_at = (sazumi_share) => sazumi_sorted[Math.floor(sazumi_sorted.length * sazumi_share)];
  const sazumi_median = sazumi_at(0.5);
  return { median: sazumi_median, spread: sazumi_median ? (sazumi_at(0.75) - sazumi_at(0.25)) / sazumi_median : 0 };
}

function sazumi_matchShare(sazumi_events, sazumi_keys) {
  const sazumi_typed = sazumi_events.filter(([, , sazumi_inserted]) => sazumi_inserted.length === 1);
  let sazumi_cursor = 0;
  const sazumi_matched = sazumi_typed.filter(([sazumi_time]) => {
    while (sazumi_cursor < sazumi_keys.length && sazumi_keys[sazumi_cursor][0] < sazumi_time - 250) sazumi_cursor++;
    return sazumi_cursor < sazumi_keys.length && sazumi_keys[sazumi_cursor][0] <= sazumi_time + 30;
  });
  return sazumi_typed.length ? sazumi_matched.length / sazumi_typed.length : 1;
}

function sazumi_overlapShare(sazumi_keys) {
  const sazumi_overlaps = sazumi_keys.filter(([, sazumi_up], sazumi_index) => sazumi_keys[sazumi_index + 1]?.[0] < sazumi_up);
  return sazumi_keys.length ? sazumi_overlaps.length / sazumi_keys.length : 0;
}

function sazumi_getKurtosis(sazumi_values) {
  const sazumi_mean = sazumi_values.reduce((sazumi_a, sazumi_b) => sazumi_a + sazumi_b, 0) / sazumi_values.length;
  const sazumi_moment = (sazumi_power) => sazumi_values.reduce((sazumi_sum, sazumi_value) => sazumi_sum + (sazumi_value - sazumi_mean) ** sazumi_power, 0) / sazumi_values.length;
  return sazumi_moment(2) ? sazumi_moment(4) / sazumi_moment(2) ** 2 : 0;
}

function sazumi_repeatShare(sazumi_intervals) {
  let sazumi_highest = 0;
  for (let sazumi_lag = 1; sazumi_lag <= 20 && sazumi_lag <= sazumi_intervals.length / 3; sazumi_lag++) {
    let sazumi_matches = 0;
    for (let sazumi_index = sazumi_lag; sazumi_index < sazumi_intervals.length; sazumi_index++) {
      if (Math.abs(sazumi_intervals[sazumi_index] - sazumi_intervals[sazumi_index - sazumi_lag]) <= 2) sazumi_matches++;
    }
    sazumi_highest = Math.max(sazumi_highest, sazumi_matches / (sazumi_intervals.length - sazumi_lag));
  }
  return sazumi_highest;
}

function sazumi_splitAutoSpace([sazumi_time, sazumi_deleted, sazumi_inserted]) {
  const sazumi_endsWord = /^\S $/.test(sazumi_inserted);
  return [sazumi_time, sazumi_deleted, sazumi_endsWord ? sazumi_inserted[0] : sazumi_inserted, sazumi_endsWord];
}

export function sazumi_evaluate({ events: sazumi_rawEvents, device: sazumi_device, agent: sazumi_agent, seconds: sazumi_seconds, clockLimit: sazumi_clockLimit, completion: sazumi_completion, score: sazumi_score, signals: sazumi_signals, batches: sazumi_batches, elapsed: sazumi_elapsed, overlapping: sazumi_overlapping, history: sazumi_history }) {
  const sazumi_events = sazumi_rawEvents.map(sazumi_splitAutoSpace);
  const sazumi_reasons = [];
  let sazumi_suspicion = 0;
  const sazumi_flag = (sazumi_condition, sazumi_reason, sazumi_weight) => {
    if (!sazumi_condition) return;
    sazumi_reasons.push(sazumi_reason);
    sazumi_suspicion = Math.min(100, sazumi_suspicion + sazumi_weight);
  };

  const sazumi_isMobile = sazumi_device === 'mobile';
  const sazumi_limit = sazumi_limits[sazumi_device];
  const sazumi_inserts = sazumi_events.map(([, , sazumi_inserted]) => sazumi_inserted).filter(Boolean);
  const sazumi_chars = sazumi_inserts.join('').length || 1;
  const sazumi_bulk = sazumi_inserts.filter((sazumi_text) => (sazumi_isMobile ? sazumi_text.trim().includes(' ') : sazumi_text.length > 1));

  sazumi_flag(sazumi_score.wpm > sazumi_limit.reject, 'impossible_speed', 100);
  sazumi_flag(sazumi_score.wpm > sazumi_limit.review, 'extreme_speed', 45);
  sazumi_flag(sazumi_inserts.some((sazumi_text) => sazumi_text.length > 25), 'large_insert', 100);
  sazumi_flag(sazumi_bulk.join('').length / sazumi_chars > 0.05, 'bulk_input', 50);

  sazumi_flag(sazumi_elapsed > sazumi_seconds * 1000 + sazumi_clockLimit, 'slow_clock', 45);
  sazumi_flag(sazumi_overlapping, 'overlapping_test', 100);
  sazumi_flag(sazumi_batches < sazumi_seconds * 0.15, 'missing_progress', 45);
  sazumi_flag(sazumi_completion < 0.75, 'skipped_words', 45);

  const sazumi_intervals = sazumi_getIntervals(sazumi_events);
  if (sazumi_intervals.length >= 20) {
    const { median: sazumi_median, spread: sazumi_spread } = sazumi_measure(sazumi_intervals);
    const sazumi_instant = sazumi_intervals.filter((sazumi_gap) => sazumi_gap < 15).length / sazumi_intervals.length;
    const sazumi_steady = sazumi_getIntervals(sazumi_events, true).filter((sazumi_gap) => sazumi_gap <= sazumi_median * 2.5);

    sazumi_flag(sazumi_spread < 0.15, 'uniform_intervals', 80);
    sazumi_flag(sazumi_spread >= 0.15 && sazumi_spread < 0.27, 'low_variation', 40);
    sazumi_flag(sazumi_steady.length >= 50 && sazumi_getKurtosis(sazumi_steady) < 2.1, 'synthetic_distribution', 40);
    sazumi_flag(sazumi_instant > 0.25, 'instant_keys', 50);
    sazumi_flag(sazumi_repeatShare(sazumi_intervals) > 0.5, 'repeated_rhythm', 45);
  }

  sazumi_flag(sazumi_score.consistency > 95 && sazumi_score.wpm > 40, 'flat_pace', 25);
  sazumi_flag(sazumi_score.accuracy === 100 && sazumi_score.wpm > 160, 'perfect_at_speed', 15);
  sazumi_flag(sazumi_history.runs >= 5 && sazumi_score.wpm > 100 && sazumi_score.wpm > sazumi_history.best * 1.5, 'sudden_jump', 20);

  sazumi_flag(sazumi_signals.untrusted > 0, 'scripted_input', 60);
  sazumi_flag(sazumi_signals.webdriver, 'automated_browser', 60);
  sazumi_flag(sazumi_signals.pastes > 0, 'paste_attempt', 15);
  if (sazumi_isMobile) {
    const sazumi_isAndroid = /Android/i.test(sazumi_agent);
    sazumi_flag(sazumi_signals.touchPoints < 1 || /^(Win|Mac|Linux (x86|i\d86))/i.test(sazumi_signals.platform), 'device_mismatch', 50);
    sazumi_flag(sazumi_isAndroid && sazumi_signals.hardwareKeys > sazumi_inserts.length * 0.5, 'hardware_keyboard', 50);
  } else {
    sazumi_flag(sazumi_signals.keydowns < sazumi_inserts.length * 0.5, 'missing_keys', 45);
    const sazumi_keys = sazumi_signals.keys;
    const sazumi_holds = sazumi_keys.map(([sazumi_down, sazumi_up]) => sazumi_up - sazumi_down);
    const sazumi_isTouchMac = /Macintosh/.test(sazumi_agent) && sazumi_signals.touchPoints > 1;
    if (sazumi_inserts.length >= 20 && !sazumi_isTouchMac) {
      const sazumi_hold = sazumi_measure(sazumi_holds);
      sazumi_flag(sazumi_matchShare(sazumi_events, sazumi_keys) < 0.7, 'mismatched_keys', 45);
      sazumi_flag(sazumi_keys.length >= 80 && sazumi_score.wpm > 70 && sazumi_overlapShare(sazumi_keys) < 0.01, 'no_overlap', 40);
      sazumi_flag(sazumi_holds.length >= 20 && sazumi_hold.median < 15, 'instant_release', 50);
      sazumi_flag(sazumi_holds.length >= 20 && sazumi_hold.median >= 15 && sazumi_hold.spread < 0.1, 'uniform_release', 40);
    }
  }

  const sazumi_status = sazumi_suspicion >= 80 ? 'rejected' : sazumi_suspicion >= 40 ? 'suspicious' : 'legitimate';
  return { status: sazumi_status, suspicion: sazumi_suspicion, reasons: sazumi_reasons };
}
