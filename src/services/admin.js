import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { sazumi_AdminLogin, sazumi_Best, sazumi_Log, sazumi_Login, sazumi_Report, sazumi_Result, sazumi_Ticket, sazumi_User } from '../database.js';
import { sazumi_deleteUser, sazumi_hashPassword } from './accounts.js';
import { sazumi_rebuildBest, sazumi_syncBans } from './leaderboard.js';
import { sazumi_paginate } from './paginate.js';
import { sazumi_getActivity } from './stats.js';

const { ADMIN_USERNAME: sazumi_name, ADMIN_PASSWORD: sazumi_password } = process.env;
const sazumi_day = 86400000;
const sazumi_preview = { messages: { $slice: -1 } };
const sazumi_hash = (sazumi_text) => createHash('sha256').update(sazumi_text).digest();
const sazumi_tokenId = (sazumi_token) => sazumi_hash(`${sazumi_token}:${sazumi_name}:${sazumi_password}`).toString('hex');

export const sazumi_adminEnabled = Boolean(sazumi_name && sazumi_password);
export const sazumi_adminLifetime = 12 * 3600000;

export async function sazumi_adminSignIn(sazumi_givenName, sazumi_givenPassword) {
  const sazumi_nameMatches = timingSafeEqual(sazumi_hash(sazumi_givenName), sazumi_hash(sazumi_name));
  const sazumi_passwordMatches = timingSafeEqual(sazumi_hash(sazumi_givenPassword), sazumi_hash(sazumi_password));
  if (!sazumi_nameMatches || !sazumi_passwordMatches) return null;
  const sazumi_token = randomBytes(32).toString('hex');
  await sazumi_AdminLogin.create({ _id: sazumi_tokenId(sazumi_token), expires_at: Date.now() + sazumi_adminLifetime });
  return sazumi_token;
}

export const sazumi_adminCheck = (sazumi_token) => sazumi_AdminLogin.exists({ _id: sazumi_tokenId(sazumi_token), expires_at: { $gt: new Date() } });
export const sazumi_adminSignOut = (sazumi_token) => sazumi_AdminLogin.deleteOne({ _id: sazumi_tokenId(sazumi_token) });

async function sazumi_addNames(sazumi_rows, ...sazumi_fields) {
  const sazumi_ids = sazumi_rows.flatMap((sazumi_row) => sazumi_fields.map((sazumi_field) => sazumi_row[sazumi_field])).filter(Boolean);
  const sazumi_users = await sazumi_User.find({ _id: { $in: sazumi_ids } }).select('username').lean();
  const sazumi_names = Object.fromEntries(sazumi_users.map((sazumi_user) => [sazumi_user._id, sazumi_user.username]));
  return sazumi_rows.map((sazumi_row) => ({ ...sazumi_row, names: Object.fromEntries(sazumi_fields.map((sazumi_field) => [sazumi_field, sazumi_names[sazumi_row[sazumi_field]]])) }));
}

const sazumi_withNames = async (sazumi_list, ...sazumi_fields) => ({ ...sazumi_list, rows: await sazumi_addNames(sazumi_list.rows, ...sazumi_fields) });

export async function sazumi_getQueues() {
  const [sazumi_results, sazumi_reports, sazumi_support] = await Promise.all([
    sazumi_Result.countDocuments({ status: 'suspicious' }),
    sazumi_Report.countDocuments({ status: 'open' }),
    sazumi_Ticket.countDocuments({ status: 'open' })
  ]);
  return { results: sazumi_results, reports: sazumi_reports, support: sazumi_support };
}

export async function sazumi_getOverview() {
  const sazumi_since = (sazumi_days) => ({ $gt: new Date(Date.now() - sazumi_days * sazumi_day) });
  const sazumi_statuses = { $in: ['legitimate', 'suspicious', 'rejected'] };
  const [sazumi_users, sazumi_newUsers, sazumi_runs, sazumi_rejected, sazumi_suspended, sazumi_banned, sazumi_recent, sazumi_activity] = await Promise.all([
    sazumi_User.estimatedDocumentCount(),
    sazumi_User.countDocuments({ created_at: sazumi_since(7) }),
    sazumi_Result.countDocuments({ status: sazumi_statuses, created_at: sazumi_since(1) }),
    sazumi_Result.countDocuments({ status: 'rejected', created_at: sazumi_since(1) }),
    sazumi_User.countDocuments({ suspended: true }),
    sazumi_User.countDocuments({ banned_until: { $gt: new Date() } }),
    sazumi_User.find().select('username created_at').sort({ created_at: -1 }).limit(8).lean(),
    sazumi_getActivity()
  ]);
  return {
    numbers: [
      ['Users', sazumi_users], ['New this week', sazumi_newUsers], ['Runs today', sazumi_runs],
      ['Rejected today', sazumi_rejected], ['Banned', sazumi_banned], ['Suspended', sazumi_suspended]
    ],
    recent: sazumi_recent,
    activity: sazumi_activity
  };
}

export function sazumi_listUsers({ search: sazumi_search, filter: sazumi_filter, page: sazumi_page }) {
  const sazumi_query = {};
  if (sazumi_search) sazumi_query.username_key = { $regex: sazumi_search.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') };
  if (sazumi_filter === 'suspended') sazumi_query.suspended = true;
  if (sazumi_filter === 'banned') sazumi_query.banned_until = { $gt: new Date() };
  return sazumi_paginate(sazumi_User, sazumi_query, { sort: { created_at: -1 }, page: sazumi_page, select: 'username display_name suspended banned_until created_at' });
}

export async function sazumi_getUser(sazumi_id) {
  const sazumi_person = await sazumi_User.findById(sazumi_id).select('-password_hash').lean();
  if (!sazumi_person) return null;
  const [sazumi_results, sazumi_reports, sazumi_tickets, sazumi_logins] = await Promise.all([
    sazumi_Result.find({ user_id: sazumi_id }).sort({ created_at: -1 }).limit(20).lean(),
    sazumi_Report.find({ target_id: sazumi_id }).sort({ created_at: -1 }).limit(20).lean(),
    sazumi_Ticket.find({ user_id: sazumi_id }).select(sazumi_preview).sort({ updated_at: -1 }).limit(20).lean(),
    sazumi_Login.countDocuments({ user_id: sazumi_id })
  ]);
  return { person: sazumi_person, results: sazumi_results, reports: sazumi_reports, tickets: sazumi_tickets, logins: sazumi_logins };
}

async function sazumi_setAccess(sazumi_id, sazumi_values) {
  await sazumi_User.updateOne({ _id: sazumi_id }, { $set: sazumi_values });
  await sazumi_syncBans(sazumi_id);
}

export const sazumi_userActions = {
  ban: (sazumi_id, sazumi_days, sazumi_reason) => sazumi_setAccess(sazumi_id, {
    banned_until: new Date(Date.now() + sazumi_days * sazumi_day), ban_reason: sazumi_reason
  }),
  unban: (sazumi_id) => sazumi_setAccess(sazumi_id, { banned_until: new Date(0), ban_reason: '', unbanned_at: new Date() }),
  restore: (sazumi_id) => sazumi_setAccess(sazumi_id, { suspended: false }),
  logout: (sazumi_id) => sazumi_Login.deleteMany({ user_id: sazumi_id }),
  delete: (sazumi_id) => sazumi_deleteUser(sazumi_id),
  suspend: async (sazumi_id) => {
    await sazumi_setAccess(sazumi_id, { suspended: true });
    await sazumi_Login.deleteMany({ user_id: sazumi_id });
  },
  clear: async (sazumi_id) => {
    await sazumi_Result.deleteMany({ user_id: sazumi_id });
    await sazumi_Best.deleteMany({ user_id: sazumi_id });
  }
};

export async function sazumi_resetPassword(sazumi_id) {
  const sazumi_temporary = randomBytes(9).toString('base64url');
  await sazumi_User.updateOne({ _id: sazumi_id }, { $set: { password_hash: await sazumi_hashPassword(sazumi_temporary) } });
  await sazumi_Login.deleteMany({ user_id: sazumi_id });
  return sazumi_temporary;
}

export const sazumi_writeLog = (sazumi_action, sazumi_target = '') => sazumi_Log.create({ action: sazumi_action, target: sazumi_target });
export const sazumi_listLog = (sazumi_page) => sazumi_paginate(sazumi_Log, {}, { sort: { created_at: -1 }, page: sazumi_page });
export const sazumi_findName = async (sazumi_id) => (await sazumi_User.findById(sazumi_id).select('username').lean())?.username;

export async function sazumi_listResults(sazumi_status, sazumi_page) {
  const sazumi_list = await sazumi_paginate(sazumi_Result, { status: sazumi_status }, { sort: { created_at: -1 }, page: sazumi_page });
  return sazumi_withNames(sazumi_list, 'user_id');
}

export async function sazumi_reviewResult(sazumi_id, sazumi_action) {
  const sazumi_result = sazumi_action === 'delete'
    ? await sazumi_Result.findByIdAndDelete(sazumi_id).lean()
    : await sazumi_Result.findByIdAndUpdate(sazumi_id, { $set: { status: sazumi_action === 'approve' ? 'legitimate' : 'rejected' } }).lean();
  if (sazumi_result) await sazumi_rebuildBest(sazumi_result);
  return sazumi_result;
}

export async function sazumi_listReports(sazumi_status, sazumi_page) {
  const sazumi_list = await sazumi_paginate(sazumi_Report, { status: sazumi_status }, { sort: { created_at: -1 }, page: sazumi_page });
  return sazumi_withNames(sazumi_list, 'target_id', 'reporter_id');
}

export const sazumi_closeReport = (sazumi_id, sazumi_status) => sazumi_Report.findOneAndUpdate({ _id: sazumi_id, status: 'open' }, { $set: { status: sazumi_status } }).lean();

export async function sazumi_listTickets(sazumi_status, sazumi_page) {
  const sazumi_list = await sazumi_paginate(sazumi_Ticket, { status: sazumi_status }, { sort: { updated_at: -1 }, page: sazumi_page, select: sazumi_preview });
  return sazumi_withNames(sazumi_list, 'user_id');
}

export async function sazumi_readTicket(sazumi_id) {
  const sazumi_ticket = await sazumi_Ticket.findById(sazumi_id).lean();
  return sazumi_ticket && (await sazumi_addNames([sazumi_ticket], 'user_id'))[0];
}

export const sazumi_setTicket = (sazumi_id, sazumi_status) => sazumi_Ticket.updateOne({ _id: sazumi_id }, { $set: { status: sazumi_status, updated_at: new Date() } });
export const sazumi_removeTicket = (sazumi_id) => sazumi_Ticket.deleteOne({ _id: sazumi_id });
