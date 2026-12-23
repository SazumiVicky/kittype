import { sazumi_Best, sazumi_Result, sazumi_User } from '../database.js';

export const sazumi_minimumAccuracy = 75;
const sazumi_pageSize = 25;
const sazumi_order = { wpm: -1, accuracy: -1, achieved_at: 1 };

const sazumi_bestId = (sazumi_run) => [sazumi_run.user_id, sazumi_run.device, sazumi_run.mode, sazumi_run.duration].join(':');

const sazumi_boardFilter = (sazumi_run) => ({
  device: sazumi_run.device,
  mode: sazumi_run.mode,
  duration: sazumi_run.duration,
  banned_until: { $lte: new Date() }
});

export const sazumi_getBest = (sazumi_run) => sazumi_Best.findById(sazumi_bestId(sazumi_run)).lean();

export const sazumi_getBests = (sazumi_userId) => sazumi_Best.find({ user_id: sazumi_userId })
  .select('device mode duration wpm accuracy').sort({ device: 1, mode: 1, duration: 1 }).lean();

export async function sazumi_saveBest(sazumi_result, sazumi_user) {
  if (sazumi_result.accuracy < sazumi_minimumAccuracy || sazumi_result.wpm <= 0) return;
  const sazumi_id = sazumi_bestId(sazumi_result);
  const sazumi_score = { wpm: sazumi_result.wpm, accuracy: sazumi_result.accuracy, achieved_at: sazumi_result.created_at };
  await sazumi_Best.updateOne({ _id: sazumi_id }, {
    $inc: { runs: 1 },
    $setOnInsert: {
      ...sazumi_score,
      user_id: sazumi_result.user_id,
      device: sazumi_result.device,
      mode: sazumi_result.mode,
      duration: sazumi_result.duration,
      username: sazumi_user.username,
      banned_until: sazumi_user.banned_until
    }
  }, { upsert: true });
  await sazumi_Best.updateOne({
    _id: sazumi_id,
    $or: [{ wpm: { $lt: sazumi_score.wpm } }, { wpm: sazumi_score.wpm, accuracy: { $lt: sazumi_score.accuracy } }]
  }, { $set: sazumi_score });
}

const sazumi_hiddenUntil = (sazumi_user) => (sazumi_user.suspended ? new Date('9999-01-01') : sazumi_user.banned_until);

export async function sazumi_syncBans(sazumi_userId) {
  const sazumi_user = await sazumi_User.findById(sazumi_userId).select('suspended banned_until').lean();
  if (sazumi_user) await sazumi_Best.updateMany({ user_id: sazumi_userId }, { $set: { banned_until: sazumi_hiddenUntil(sazumi_user) } });
}

export async function sazumi_rebuildBest(sazumi_result) {
  const sazumi_board = {
    user_id: sazumi_result.user_id, device: sazumi_result.device, mode: sazumi_result.mode, duration: sazumi_result.duration
  };
  const sazumi_filter = { ...sazumi_board, status: 'legitimate', accuracy: { $gte: sazumi_minimumAccuracy }, wpm: { $gt: 0 } };
  const [sazumi_user, sazumi_top, sazumi_runs] = await Promise.all([
    sazumi_User.findById(sazumi_result.user_id).select('username suspended banned_until').lean(),
    sazumi_Result.findOne(sazumi_filter).sort({ wpm: -1, accuracy: -1, created_at: 1 }).lean(),
    sazumi_Result.countDocuments(sazumi_filter)
  ]);
  const sazumi_id = sazumi_bestId(sazumi_board);
  if (!sazumi_user || !sazumi_top) return sazumi_Best.deleteOne({ _id: sazumi_id });
  await sazumi_Best.updateOne({ _id: sazumi_id }, {
    $set: {
      ...sazumi_board,
      username: sazumi_user.username,
      banned_until: sazumi_hiddenUntil(sazumi_user),
      wpm: sazumi_top.wpm,
      accuracy: sazumi_top.accuracy,
      achieved_at: sazumi_top.created_at,
      runs: sazumi_runs
    }
  }, { upsert: true });
}

export async function sazumi_getPosition(sazumi_run) {
  const sazumi_best = await sazumi_getBest(sazumi_run);
  if (!sazumi_best || sazumi_best.banned_until > new Date()) return null;
  const sazumi_ahead = await sazumi_Best.countDocuments({
    ...sazumi_boardFilter(sazumi_run),
    $or: [
      { wpm: { $gt: sazumi_best.wpm } },
      { wpm: sazumi_best.wpm, accuracy: { $gt: sazumi_best.accuracy } },
      { wpm: sazumi_best.wpm, accuracy: sazumi_best.accuracy, achieved_at: { $lt: sazumi_best.achieved_at } }
    ]
  });
  return { user_id: String(sazumi_best.user_id), wpm: sazumi_best.wpm, position: sazumi_ahead + 1 };
}

const sazumi_searchBoard = (sazumi_filter, sazumi_search) => sazumi_Best.aggregate([
  { $match: sazumi_filter },
  { $setWindowFields: { sortBy: sazumi_order, output: { position: { $sum: 1, window: { documents: ['unbounded', 'current'] } } } } },
  { $match: { username: { $regex: sazumi_search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } } },
  { $sort: { position: 1 } }
]);

export async function sazumi_getBoard({ search: sazumi_search, page: sazumi_page, ...sazumi_run }) {
  const sazumi_filter = sazumi_boardFilter(sazumi_run);
  const sazumi_found = sazumi_search ? await sazumi_searchBoard(sazumi_filter, sazumi_search) : null;
  const sazumi_total = sazumi_found ? sazumi_found.length : await sazumi_Best.countDocuments(sazumi_filter);
  const sazumi_pages = Math.max(1, Math.ceil(sazumi_total / sazumi_pageSize));
  const sazumi_current = Math.min(sazumi_page, sazumi_pages);
  const sazumi_skip = (sazumi_current - 1) * sazumi_pageSize;
  const sazumi_rows = sazumi_found
    ? sazumi_found.slice(sazumi_skip, sazumi_skip + sazumi_pageSize)
    : await sazumi_Best.find(sazumi_filter).sort(sazumi_order).skip(sazumi_skip).limit(sazumi_pageSize).lean();
  const sazumi_tops = sazumi_rows.length ? await sazumi_Best.aggregate([
    { $match: { user_id: { $in: sazumi_rows.map((sazumi_row) => sazumi_row.user_id) }, device: sazumi_run.device, mode: sazumi_run.mode } },
    { $group: { _id: '$user_id', best: { $max: '$wpm' } } }
  ]) : [];
  const sazumi_topByUser = new Map(sazumi_tops.map((sazumi_top) => [String(sazumi_top._id), sazumi_top.best]));
  return {
    rows: sazumi_rows.map((sazumi_row, sazumi_index) => ({
      ...sazumi_row,
      user_id: String(sazumi_row.user_id),
      position: sazumi_row.position ?? sazumi_skip + sazumi_index + 1,
      best: sazumi_topByUser.get(String(sazumi_row.user_id))
    })),
    total: sazumi_total,
    page: sazumi_current,
    pages: sazumi_pages
  };
}
