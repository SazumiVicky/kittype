import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { sazumi_Best, sazumi_Login, sazumi_Notification, sazumi_Report, sazumi_Result, sazumi_Ticket, sazumi_User } from '../database.js';
import { sazumi_getBests } from './leaderboard.js';
import { sazumi_getStats } from './stats.js';

const sazumi_scrypt = promisify(scrypt);
const sazumi_hashToken = (sazumi_token) => createHash('sha256').update(sazumi_token).digest('hex');
const sazumi_historySize = 20;

export const sazumi_loginLifetime = 30 * 86400000;

export const sazumi_socials = {
  instagram: { label: 'Instagram', icon: 'instagram-logo', url: 'https://www.instagram.com/' },
  tiktok: { label: 'TikTok', icon: 'tiktok-logo', url: 'https://www.tiktok.com/@' },
  x: { label: 'X', icon: 'x-logo', url: 'https://x.com/' },
  youtube: { label: 'YouTube', icon: 'youtube-logo', url: 'https://www.youtube.com/@' },
  github: { label: 'GitHub', icon: 'github-logo', url: 'https://github.com/' }
};

const sazumi_editable = ['username', 'display_name', 'bio', 'website', ...Object.keys(sazumi_socials)];
const sazumi_publicFields = ['created_at', 'banned_until', 'ban_reason', ...sazumi_editable].join(' ');
const sazumi_toPerson = (sazumi_user) => sazumi_user && { ...sazumi_user, id: String(sazumi_user._id) };
const sazumi_ignoreDuplicate = (sazumi_error) => {
  if (sazumi_error.code !== 11000) throw sazumi_error;
  return null;
};

export async function sazumi_hashPassword(sazumi_password) {
  const sazumi_salt = randomBytes(16);
  const sazumi_key = await sazumi_scrypt(sazumi_password, sazumi_salt, 64);
  return `${sazumi_salt.toString('hex')}:${sazumi_key.toString('hex')}`;
}

export async function sazumi_createUser(sazumi_username, sazumi_password) {
  const sazumi_user = await sazumi_User.create({
    username: sazumi_username,
    username_key: sazumi_username.toLowerCase(),
    password_hash: await sazumi_hashPassword(sazumi_password)
  }).catch(sazumi_ignoreDuplicate);
  return sazumi_user && String(sazumi_user._id);
}

export async function sazumi_verifyUser(sazumi_username, sazumi_password) {
  const sazumi_user = await sazumi_User.findOne({ username_key: sazumi_username.toLowerCase() }).select('password_hash suspended').lean();
  if (!sazumi_user) return null;
  const [sazumi_salt, sazumi_hash] = sazumi_user.password_hash.split(':').map((sazumi_part) => Buffer.from(sazumi_part, 'hex'));
  const sazumi_key = await sazumi_scrypt(sazumi_password, sazumi_salt, 64);
  return timingSafeEqual(sazumi_key, sazumi_hash) ? { id: String(sazumi_user._id), suspended: Boolean(sazumi_user.suspended) } : null;
}

export async function sazumi_createLogin(sazumi_userId) {
  const sazumi_token = randomBytes(32).toString('hex');
  await sazumi_Login.create({ _id: sazumi_hashToken(sazumi_token), user_id: sazumi_userId, expires_at: Date.now() + sazumi_loginLifetime });
  return sazumi_token;
}

export async function sazumi_findLogin(sazumi_token, sazumi_idOnly) {
  const sazumi_login = await sazumi_Login.findOne({ _id: sazumi_hashToken(sazumi_token), expires_at: { $gt: new Date() } }).lean();
  if (!sazumi_login) return null;
  if (sazumi_idOnly) return { id: String(sazumi_login.user_id) };
  return sazumi_toPerson(await sazumi_User.findById(sazumi_login.user_id).select(sazumi_publicFields).lean());
}

export async function sazumi_deleteLogin(sazumi_token) {
  await sazumi_Login.deleteOne({ _id: sazumi_hashToken(sazumi_token) });
}

export async function sazumi_findPerson(sazumi_username) {
  return sazumi_toPerson(await sazumi_User.findOne({ username_key: sazumi_username.toLowerCase(), suspended: { $ne: true } }).select(sazumi_publicFields).lean());
}

export async function sazumi_updateUser(sazumi_userId, sazumi_values) {
  const sazumi_before = await sazumi_User.findByIdAndUpdate(sazumi_userId, {
    $set: { ...sazumi_values, username_key: sazumi_values.username.toLowerCase() }
  }).lean().catch(sazumi_ignoreDuplicate);
  if (!sazumi_before) return false;
  if (sazumi_before.username !== sazumi_values.username) {
    await sazumi_Best.updateMany({ user_id: sazumi_userId }, { $set: { username: sazumi_values.username } });
  }
  return true;
}

export async function sazumi_changePassword(sazumi_userId, sazumi_password, sazumi_token) {
  await sazumi_User.updateOne({ _id: sazumi_userId }, { $set: { password_hash: await sazumi_hashPassword(sazumi_password) } });
  await sazumi_Login.deleteMany({ user_id: sazumi_userId, _id: { $ne: sazumi_hashToken(sazumi_token) } });
}

export async function sazumi_deleteUser(sazumi_userId) {
  await sazumi_User.deleteOne({ _id: sazumi_userId });
  await sazumi_Report.deleteMany({ $or: [{ target_id: sazumi_userId }, { reporter_id: sazumi_userId }] });
  await Promise.all([sazumi_Login, sazumi_Result, sazumi_Best, sazumi_Ticket, sazumi_Notification].map((sazumi_item) => sazumi_item.deleteMany({ user_id: sazumi_userId })));
}

export async function sazumi_getProfile(sazumi_userId, sazumi_page) {
  const [sazumi_total, sazumi_bests, sazumi_stats] = await Promise.all([
    sazumi_Result.countDocuments({ user_id: sazumi_userId }),
    sazumi_getBests(sazumi_userId),
    sazumi_getStats(sazumi_userId)
  ]);
  const sazumi_pages = Math.max(1, Math.ceil(sazumi_total / sazumi_historySize));
  const sazumi_current = Math.min(sazumi_page, sazumi_pages);
  const sazumi_history = await sazumi_Result.find({ user_id: sazumi_userId })
    .select('wpm cpm accuracy consistency mistakes mode duration device status created_at')
    .sort({ created_at: -1 }).skip((sazumi_current - 1) * sazumi_historySize).limit(sazumi_historySize).lean();
  return { bests: sazumi_bests, stats: sazumi_stats, history: sazumi_history, total: sazumi_total, page: sazumi_current, pages: sazumi_pages };
}
