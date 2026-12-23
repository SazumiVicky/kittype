import { setTimeout as sazumi_wait } from 'node:timers/promises';
import { sazumi_Sentence } from '../database.js';
import { sazumi_library } from './passages.js';

const sazumi_source = `https://simple.wikipedia.org/w/api.php?${new URLSearchParams({
  action: 'query', generator: 'random', grnnamespace: 0, grnlimit: 20, prop: 'extracts',
  exintro: 1, explaintext: 1, exlimit: 20, format: 'json', formatversion: 2, maxlag: 5
})}`;
const sazumi_minimum = 1000;
const sazumi_maximum = 5000;
const sazumi_batchDelay = 10000;
const sazumi_refreshBatches = 10;
const sazumi_refreshDelay = 6 * 3600000;
const sazumi_retryDelay = 5 * 60000;
const sazumi_blocked = /\b(kill|murder|rap(e|ed|ing|ist)\b|sex|porn|genocid|terroris|extremis|suicid|abus|tortur|massacr|execut|assassin|nazi|holocaust|slave|drug|cocaine|heroin|weapon|bomb|corpse|hebephil|pedophil|paedophil|genital|penis|vagina|prostitut|incest|molest|racis|lynch|died|death|dead|dies|deadly|cancer|war\b|wars\b|list|page|article|wikipedia|refer to)/i;

function sazumi_isTypable(sazumi_sentence) {
  const sazumi_words = sazumi_sentence.split(' ');
  return /^[A-Z][A-Za-z', -]*[a-z]\.$/.test(sazumi_sentence)
    && !/,(?! )|--| -|- /.test(sazumi_sentence)
    && sazumi_words.length >= 6 && sazumi_words.length <= 20
    && sazumi_words.every((sazumi_word) => /^[A-Za-z]/.test(sazumi_word) && sazumi_word.length <= 16)
    && sazumi_words.slice(1).filter((sazumi_word) => /^[A-Z]/.test(sazumi_word)).length <= 2
    && /^[a-z]/.test(sazumi_words.at(-1))
    && !sazumi_blocked.test(sazumi_sentence);
}

async function sazumi_fetchBatch() {
  const sazumi_response = await fetch(sazumi_source, {
    headers: { 'User-Agent': 'Kittype/1.0' },
    signal: AbortSignal.timeout(15000)
  });
  if (!sazumi_response.ok) {
    const sazumi_pause = Number(sazumi_response.headers.get('retry-after')) * 1000 || 0;
    throw Object.assign(new Error(`Wikipedia answered with ${sazumi_response.status}`), { sazumi_pause });
  }
  const sazumi_data = await sazumi_response.json();
  if (sazumi_data.error) throw new Error(sazumi_data.error.info);
  const sazumi_known = new Set(sazumi_library);
  const sazumi_found = new Set((sazumi_data.query?.pages ?? [])
    .flatMap((sazumi_page) => (sazumi_page.extract ?? '').split(/(?<=[.!?])\s+/))
    .filter((sazumi_sentence) => sazumi_isTypable(sazumi_sentence) && !sazumi_known.has(sazumi_sentence)));
  if (!sazumi_found.size) return;
  await sazumi_Sentence.bulkWrite([...sazumi_found].map((sazumi_sentence) => ({
    updateOne: { filter: { _id: sazumi_sentence }, update: { $setOnInsert: { created_at: new Date() } }, upsert: true }
  })), { ordered: false });
  sazumi_library.push(...sazumi_found);
}

async function sazumi_loadLibrary() {
  const sazumi_saved = await sazumi_Sentence.find().sort({ created_at: 1 }).lean();
  sazumi_library.push(...sazumi_saved.map((sazumi_sentence) => sazumi_sentence._id));
}

async function sazumi_trimLibrary() {
  const sazumi_old = sazumi_library.splice(0, Math.max(0, sazumi_library.length - sazumi_maximum));
  if (sazumi_old.length) await sazumi_Sentence.deleteMany({ _id: { $in: sazumi_old } });
}

export async function sazumi_startScraper() {
  await sazumi_loadLibrary();
  while (true) {
    let sazumi_delay = sazumi_refreshDelay;
    try {
      for (let sazumi_batch = 0; sazumi_batch < sazumi_refreshBatches || sazumi_library.length < sazumi_minimum; sazumi_batch++) {
        await sazumi_fetchBatch();
        await sazumi_wait(sazumi_batchDelay, undefined, { ref: false });
      }
      await sazumi_trimLibrary();
      console.log(`Text library ready with ${sazumi_library.length} sentences`);
    } catch (sazumi_error) {
      console.warn(`Text update failed. ${sazumi_error.message}`);
      sazumi_delay = Math.min(sazumi_refreshDelay, Math.max(sazumi_retryDelay, sazumi_error.sazumi_pause ?? 0));
    }
    await sazumi_wait(sazumi_delay, undefined, { ref: false });
  }
}
