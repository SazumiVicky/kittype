import { randomUUID } from 'node:crypto';
import { sazumi_Best, sazumi_Result, sazumi_Session, sazumi_User } from '../database.js';
import { sazumi_notify } from './notifications.js';
import { sazumi_createState, sazumi_applyEvent, sazumi_isComplete, sazumi_scoreState, sazumi_scoreConsistency } from '../shared/scoring.js';
import { sazumi_createPassage } from './passages.js';
import { sazumi_evaluate } from './anticheat.js';
import { sazumi_getBest, sazumi_getPosition, sazumi_minimumAccuracy, sazumi_saveBest } from './leaderboard.js';

export const sazumi_lengths = { time: [15, 30, 60, 120], words: [10, 25, 50, 100] };

const sazumi_day = 86400000;
const sazumi_clockTolerance = 2500;
const sazumi_submitWindow = 30000;
const sazumi_slowestWord = 12;
const sazumi_banAfter = 5;
const sazumi_banLength = 7 * sazumi_day;

const sazumi_maxTime = ({ mode: sazumi_mode, duration: sazumi_duration }) => sazumi_duration * 1000 * (sazumi_mode === 'words' ? sazumi_slowestWord : 1);

const sazumi_fail = (sazumi_status, sazumi_message, sazumi_close = false) => {
  throw Object.assign(new Error(sazumi_message), { status: sazumi_status, expose: true, sazumi_close });
};

export async function sazumi_startSession({ userId: sazumi_userId, mode: sazumi_mode, duration: sazumi_duration, device: sazumi_device, agent: sazumi_agent }) {
  const sazumi_session = await sazumi_Session.create({
    _id: randomUUID(),
    user_id: sazumi_userId,
    mode: sazumi_mode,
    duration: sazumi_duration,
    device: sazumi_device,
    agent: sazumi_agent,
    passage: sazumi_createPassage(sazumi_mode, sazumi_duration)
  });
  return { id: sazumi_session._id, passage: sazumi_session.passage };
}

function sazumi_isValidEvent(sazumi_event) {
  if (!Array.isArray(sazumi_event) || sazumi_event.length !== 3) return false;
  const [sazumi_time, sazumi_deleted, sazumi_inserted] = sazumi_event;
  return Number.isInteger(sazumi_time) && sazumi_time >= 0
    && Number.isInteger(sazumi_deleted) && sazumi_deleted >= 0 && sazumi_deleted <= 5000
    && typeof sazumi_inserted === 'string' && sazumi_inserted.length <= 5000
    && (sazumi_deleted > 0 || sazumi_inserted.length > 0);
}

function sazumi_checkEvents(sazumi_session, sazumi_request, sazumi_now) {
  const { device: sazumi_device, agent: sazumi_agent, from: sazumi_from, events: sazumi_events } = sazumi_request;
  if (!sazumi_session) sazumi_fail(404, 'This test is no longer open. Start a new one.');
  if (sazumi_session.device !== sazumi_device || sazumi_session.agent !== sazumi_agent) {
    sazumi_fail(422, 'Your device changed during the test. Start a new one.', true);
  }
  if (!Number.isInteger(sazumi_from) || sazumi_from < 0 || sazumi_from > sazumi_session.event_count
    || !Array.isArray(sazumi_events) || !sazumi_events.every(sazumi_isValidEvent)) {
    sazumi_fail(400, 'That typing data did not look right. Start a new test.');
  }

  const sazumi_started = sazumi_session.started_at ?? new Date(sazumi_now);
  const sazumi_elapsed = sazumi_now - sazumi_started;
  const sazumi_limit = sazumi_maxTime(sazumi_session);
  if (sazumi_elapsed > sazumi_limit + sazumi_submitWindow) sazumi_fail(422, 'This test expired. Start a new one.', true);

  const sazumi_fresh = sazumi_events.slice(sazumi_session.event_count - sazumi_from);
  let sazumi_lastTime = sazumi_session.last_time;
  for (const [sazumi_time] of sazumi_fresh) {
    if (sazumi_time < sazumi_lastTime || sazumi_time > sazumi_elapsed + sazumi_clockTolerance || sazumi_time > sazumi_limit) {
      sazumi_fail(422, 'We could not verify this test. Start a new one.', true);
    }
    sazumi_lastTime = sazumi_time;
  }
  if (!sazumi_session.event_count && !sazumi_fresh.length) sazumi_fail(400, 'Nothing was typed yet.');
  return { fresh: sazumi_fresh, lastTime: sazumi_lastTime, started: sazumi_started, elapsed: sazumi_elapsed };
}

export async function sazumi_recordEvents(sazumi_id, sazumi_request) {
  const sazumi_now = Date.now();
  const sazumi_session = await sazumi_Session.findOne({ _id: sazumi_id, user_id: sazumi_request.userId }).select('-passage -chunks').lean();
  try {
    const { fresh: sazumi_fresh, lastTime: sazumi_lastTime, started: sazumi_started } = sazumi_checkEvents(sazumi_session, sazumi_request, sazumi_now);
    const { matchedCount: sazumi_matched } = await sazumi_Session.updateOne(
      { _id: sazumi_id, event_count: sazumi_session.event_count },
      {
        $set: { last_time: sazumi_lastTime, started_at: sazumi_started },
        $inc: { event_count: sazumi_fresh.length },
        $push: { chunks: JSON.stringify(sazumi_fresh) }
      }
    );
    if (!sazumi_matched) sazumi_fail(409, 'This test is no longer open. Start a new one.');
  } catch (sazumi_error) {
    if (sazumi_error.sazumi_close) await sazumi_Session.deleteOne({ _id: sazumi_id });
    throw sazumi_error;
  }
}

async function sazumi_releaseHeld(sazumi_board, sazumi_user) {
  const sazumi_runs = await sazumi_Result.find({ ...sazumi_board, status: { $ne: 'rejected' } })
    .select('user_id device mode duration wpm accuracy status created_at').lean();
  for (const sazumi_held of sazumi_runs.filter((sazumi_run) => sazumi_run.status === 'suspicious')) {
    const sazumi_clean = sazumi_runs.filter((sazumi_run) => sazumi_run.status === 'legitimate'
      && sazumi_run.created_at > sazumi_held.created_at && sazumi_run.wpm >= sazumi_held.wpm * 0.9);
    if (sazumi_clean.length < 2) continue;
    await sazumi_Result.updateOne({ _id: sazumi_held._id }, { $set: { status: 'legitimate' } });
    await sazumi_saveBest(sazumi_held, sazumi_user);
  }
}

async function sazumi_banRepeated(sazumi_userId) {
  const { unbanned_at: sazumi_unbanned } = await sazumi_User.findById(sazumi_userId).select('unbanned_at').lean();
  const sazumi_rejected = await sazumi_Result.countDocuments({
    user_id: sazumi_userId, status: 'rejected', created_at: { $gt: new Date(Math.max(Date.now() - sazumi_day, sazumi_unbanned ?? 0)) }
  });
  if (sazumi_rejected < sazumi_banAfter) return;
  const sazumi_until = new Date(Date.now() + sazumi_banLength);
  await Promise.all([
    sazumi_User.updateOne({ _id: sazumi_userId, banned_until: { $lt: sazumi_until } }, {
      $set: { banned_until: sazumi_until, ban_reason: 'Too many of your runs could not be verified.' }
    }),
    sazumi_Best.updateMany({ user_id: sazumi_userId }, { $max: { banned_until: sazumi_until } }),
    sazumi_notify(sazumi_userId, 'You are banned from the leaderboard. Too many of your runs could not be verified.', '/profile')
  ]);
}

export async function sazumi_finishSession(sazumi_id, sazumi_request) {
  const sazumi_now = Date.now();
  const sazumi_session = await sazumi_Session.findOneAndDelete({ _id: sazumi_id, user_id: sazumi_request.userId }).lean();
  const { fresh: sazumi_fresh, elapsed: sazumi_elapsed } = sazumi_checkEvents(sazumi_session, sazumi_request, sazumi_now);
  const { user_id: sazumi_userId, mode: sazumi_mode, duration: sazumi_duration, device: sazumi_device } = sazumi_session;
  const sazumi_events = sazumi_session.chunks.flatMap((sazumi_chunk) => JSON.parse(sazumi_chunk)).concat(sazumi_fresh);
  const sazumi_isWords = sazumi_mode === 'words';
  const sazumi_state = sazumi_createState(sazumi_session.passage);
  sazumi_events.forEach((sazumi_event) => sazumi_applyEvent(sazumi_state, sazumi_event));
  if (sazumi_isWords ? !sazumi_isComplete(sazumi_state) : sazumi_elapsed < sazumi_duration * 1000 - sazumi_clockTolerance) {
    sazumi_fail(422, 'This test ended too early to count.');
  }

  const sazumi_seconds = sazumi_isWords ? Math.max(sazumi_events.at(-1)[0], 1) / 1000 : sazumi_duration;
  const sazumi_score = {
    ...sazumi_scoreState(sazumi_state, sazumi_seconds),
    consistency: sazumi_scoreConsistency(sazumi_events, sazumi_seconds)
  };
  const sazumi_run = { user_id: sazumi_userId, device: sazumi_device, mode: sazumi_mode, duration: sazumi_duration };

  const [sazumi_user, sazumi_before, sazumi_last] = sazumi_userId ? await Promise.all([
    sazumi_User.findById(sazumi_userId).select('username banned_until').lean(),
    sazumi_getBest(sazumi_run),
    sazumi_Result.findOne({ user_id: sazumi_userId }).select('created_at').sort({ created_at: -1 }).lean()
  ]) : [];
  const sazumi_history = { runs: sazumi_before?.runs ?? 0, best: sazumi_before?.wpm ?? 0 };

  const sazumi_sent = Object(sazumi_request.signals);
  const sazumi_signals = {
    untrusted: Number(sazumi_sent.untrusted) || 0,
    pastes: Number(sazumi_sent.pastes) || 0,
    keydowns: Number(sazumi_sent.keydowns) || 0,
    hardwareKeys: Number(sazumi_sent.hardwareKeys) || 0,
    touchPoints: Number(sazumi_sent.touchPoints) || 0,
    keys: (Array.isArray(sazumi_sent.keys) ? sazumi_sent.keys.slice(0, 5000) : [])
      .filter((sazumi_key) => Array.isArray(sazumi_key) && sazumi_key.every(Number.isFinite) && sazumi_key[1] >= sazumi_key[0])
      .sort((sazumi_a, sazumi_b) => sazumi_a[0] - sazumi_b[0]),
    platform: String(sazumi_sent.platform || ''),
    webdriver: sazumi_sent.webdriver === true
  };

  const sazumi_verdict = sazumi_evaluate({
    events: sazumi_events, device: sazumi_device, agent: sazumi_session.agent, seconds: sazumi_seconds,
    clockLimit: sazumi_isWords ? Math.min(4000, Math.max(1500, sazumi_seconds * 250)) : 4000,
    completion: sazumi_isWords ? sazumi_state.targets.filter((sazumi_target, sazumi_index) => sazumi_target === sazumi_state.words[sazumi_index]).length / sazumi_duration : 1,
    score: sazumi_score, signals: sazumi_signals, batches: sazumi_session.chunks.length + 1, elapsed: sazumi_elapsed,
    overlapping: sazumi_now - sazumi_elapsed < (sazumi_last?.created_at ?? 0) - 1000, history: sazumi_history
  });

  const sazumi_result = {
    ...sazumi_score, mode: sazumi_mode, duration: sazumi_duration, device: sazumi_device,
    status: sazumi_verdict.status, ranked: sazumi_score.accuracy >= sazumi_minimumAccuracy, saved: false, personalBest: false, best: null, position: null
  };
  if (!sazumi_user) return sazumi_result;

  const { errors: sazumi_mistakes, ...sazumi_numbers } = sazumi_score;
  const sazumi_saved = await sazumi_Result.create({ _id: sazumi_id, ...sazumi_run, ...sazumi_numbers, mistakes: sazumi_mistakes, ...sazumi_verdict });
  const sazumi_isLegitimate = sazumi_verdict.status === 'legitimate';
  if (sazumi_verdict.status === 'rejected') await sazumi_banRepeated(sazumi_userId);
  if (sazumi_isLegitimate) {
    await sazumi_saveBest(sazumi_saved, sazumi_user);
    await sazumi_releaseHeld(sazumi_run, sazumi_user);
  }
  const sazumi_position = await sazumi_getPosition(sazumi_run);
  return {
    ...sazumi_result, saved: true,
    personalBest: sazumi_isLegitimate && sazumi_result.ranked && sazumi_score.wpm > sazumi_history.best,
    best: sazumi_position?.wpm ?? null,
    position: sazumi_position?.position ?? null
  };
}
