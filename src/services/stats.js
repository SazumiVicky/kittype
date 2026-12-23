import mongoose from 'mongoose';
import { sazumi_Best, sazumi_Result } from '../database.js';

const sazumi_day = 86400000;
const sazumi_zone = 'Asia/Jakarta';
const sazumi_dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: sazumi_zone });
const sazumi_labelFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: sazumi_zone });
const sazumi_groupDay = { $dateToString: { date: '$created_at', format: '%Y-%m-%d', timezone: sazumi_zone } };

const sazumi_achievements = [
  { icon: 'flag-checkered', name: 'First steps', text: 'Finish a test', reached: (sazumi_stats) => sazumi_stats.tests >= 1 },
  { icon: 'keyboard', name: 'Regular', text: 'Finish 50 tests', reached: (sazumi_stats) => sazumi_stats.tests >= 50 },
  { icon: 'medal', name: 'Veteran', text: 'Finish 500 tests', reached: (sazumi_stats) => sazumi_stats.tests >= 500 },
  { icon: 'lightning', name: 'Quick paws', text: 'Reach 60 WPM', reached: (sazumi_stats) => sazumi_stats.top >= 60 },
  { icon: 'rocket-launch', name: 'Zoomies', text: 'Reach 90 WPM', reached: (sazumi_stats) => sazumi_stats.top >= 90 },
  { icon: 'trophy', name: 'Apex cat', text: 'Reach 120 WPM', reached: (sazumi_stats) => sazumi_stats.top >= 120 },
  { icon: 'target', name: 'Clean run', text: 'Finish with 100% accuracy', reached: (sazumi_stats) => sazumi_stats.accuracy >= 100 },
  { icon: 'fire', name: 'Warming up', text: 'Type 3 days in a row', reached: (sazumi_stats) => sazumi_stats.longest >= 3 },
  { icon: 'calendar-check', name: 'Full week', text: 'Type 7 days in a row', reached: (sazumi_stats) => sazumi_stats.longest >= 7 },
  { icon: 'devices', name: 'Both worlds', text: 'Score on desktop and mobile', reached: (sazumi_stats) => sazumi_stats.devices >= 2 }
];

function sazumi_findStreaks(sazumi_days) {
  const sazumi_numbers = sazumi_days.map((sazumi_date) => Date.parse(sazumi_date) / sazumi_day);
  const sazumi_today = Date.parse(sazumi_dayFormat.format(Date.now())) / sazumi_day;
  let sazumi_length = 0;
  let sazumi_longest = 0;
  sazumi_numbers.forEach((sazumi_number, sazumi_index) => {
    sazumi_length = sazumi_number - sazumi_numbers[sazumi_index - 1] === 1 ? sazumi_length + 1 : 1;
    sazumi_longest = Math.max(sazumi_longest, sazumi_length);
  });
  return { streak: sazumi_today - sazumi_numbers.at(-1) <= 1 ? sazumi_length : 0, longest: sazumi_longest };
}

export async function sazumi_getStats(sazumi_userId) {
  const sazumi_counted = { user_id: new mongoose.Types.ObjectId(String(sazumi_userId)), status: 'legitimate' };
  const [sazumi_days, sazumi_bests, sazumi_runs] = await Promise.all([
    sazumi_Result.aggregate([
      { $match: sazumi_counted },
      { $group: { _id: sazumi_groupDay, tests: { $sum: 1 }, accuracy: { $max: { $cond: [{ $gt: ['$wpm', 0] }, '$accuracy', 0] } } } },
      { $sort: { _id: 1 } }
    ]),
    sazumi_Best.find({ user_id: sazumi_userId }).select('device wpm').lean(),
    sazumi_Result.find(sazumi_counted).select('wpm created_at').sort({ created_at: -1 }).limit(50).lean()
  ]);
  const sazumi_latest = sazumi_runs.slice(0, 10);
  const sazumi_stats = {
    ...sazumi_findStreaks(sazumi_days.map((sazumi_item) => sazumi_item._id)),
    tests: sazumi_days.reduce((sazumi_sum, sazumi_item) => sazumi_sum + sazumi_item.tests, 0),
    accuracy: Math.max(0, ...sazumi_days.map((sazumi_item) => sazumi_item.accuracy)),
    top: Math.max(0, ...sazumi_bests.map((sazumi_best) => sazumi_best.wpm)),
    devices: new Set(sazumi_bests.map((sazumi_best) => sazumi_best.device)).size,
    average: sazumi_latest.length ? Math.round(sazumi_latest.reduce((sazumi_sum, sazumi_run) => sazumi_sum + sazumi_run.wpm, 0) / sazumi_latest.length) : 0
  };
  return {
    ...sazumi_stats,
    points: sazumi_runs.reverse().map((sazumi_run) => [sazumi_labelFormat.format(sazumi_run.created_at), sazumi_run.wpm]),
    achievements: sazumi_achievements.map((sazumi_item) => ({ ...sazumi_item, earned: sazumi_item.reached(sazumi_stats) }))
  };
}

export async function sazumi_getActivity() {
  const sazumi_dates = Array.from({ length: 14 }, (sazumi_empty, sazumi_index) => new Date(Date.now() - (13 - sazumi_index) * sazumi_day));
  const sazumi_rows = await sazumi_Result.aggregate([
    { $match: { status: { $in: ['legitimate', 'suspicious', 'rejected'] }, created_at: { $gt: new Date(Date.now() - 14 * sazumi_day) } } },
    { $group: { _id: sazumi_groupDay, runs: { $sum: 1 } } }
  ]);
  const sazumi_runs = new Map(sazumi_rows.map((sazumi_row) => [sazumi_row._id, sazumi_row.runs]));
  return sazumi_dates.map((sazumi_date) => [sazumi_labelFormat.format(sazumi_date), sazumi_runs.get(sazumi_dayFormat.format(sazumi_date)) ?? 0]);
}
