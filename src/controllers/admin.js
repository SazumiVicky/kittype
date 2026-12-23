import { Router } from 'express';
import { sazumi_adminLimit } from '../middleware.js';
import { sazumi_socials, sazumi_updateUser } from '../services/accounts.js';
import {
  sazumi_adminCheck, sazumi_adminEnabled, sazumi_adminLifetime, sazumi_adminSignIn, sazumi_adminSignOut, sazumi_closeReport,
  sazumi_findName, sazumi_getOverview, sazumi_getQueues, sazumi_getUser, sazumi_listLog, sazumi_listReports, sazumi_listResults, sazumi_listTickets, sazumi_listUsers,
  sazumi_readTicket, sazumi_removeTicket, sazumi_resetPassword, sazumi_reviewResult, sazumi_setTicket, sazumi_userActions, sazumi_writeLog
} from '../services/admin.js';
import { sazumi_getAnnouncement, sazumi_saveAnnouncement } from '../services/announcement.js';
import { sazumi_notify } from '../services/notifications.js';
import { sazumi_answerChat, sazumi_messageUser, sazumi_reasons } from '../services/support.js';
import { sazumi_readProfile } from './profile.js';
import { sazumi_readMessage } from './support.js';

const sazumi_cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/admin' };
const sazumi_notices = {
  saved: 'Profile saved.', ban: 'User banned.', unban: 'Ban lifted.', suspend: 'Account suspended.',
  restore: 'Account restored.', logout: 'Logged out everywhere.', clear: 'All scores removed.', delete: 'Account deleted.',
  approve: 'Run approved.', reject: 'Run rejected.', removed: 'Deleted.', report: 'Report closed.',
  ticket: 'Chat updated.', message: 'Message sent.', announcement: 'Announcement saved.'
};

const sazumi_logNames = {
  ban: 'Banned', unban: 'Lifted the ban on', suspend: 'Suspended', restore: 'Restored', logout: 'Logged out', clear: 'Cleared the scores of',
  delete: 'Deleted'
};
const sazumi_userTexts = {
  ban: 'You are banned from the leaderboard.', unban: 'Your ban is lifted. You are back on the leaderboard.',
  restore: 'Your account is active again.', clear: 'An admin cleared your scores.'
};
const sazumi_reviewNames = { approve: 'Approved a run by', reject: 'Rejected a run by', delete: 'Deleted a run by' };

const sazumi_readPage = (sazumi_req) => Math.max(1, Math.min(100000, Number.parseInt(sazumi_req.query.page, 10) || 1));
const sazumi_pick = (sazumi_value, sazumi_options) => (sazumi_options.includes(sazumi_value) ? sazumi_value : sazumi_options[0]);
const sazumi_linker = (sazumi_path, sazumi_query) => (sazumi_changes) => `${sazumi_path}?${new URLSearchParams({ ...sazumi_query, ...sazumi_changes })}`;

async function sazumi_render(sazumi_req, sazumi_res, sazumi_section, sazumi_data, sazumi_status = 200) {
  const sazumi_queues = await sazumi_getQueues();
  sazumi_res.status(sazumi_status).render('pages/admin', {
    sazumi_title: 'Admin', sazumi_section, sazumi_queues, sazumi_reasons, sazumi_socials,
    sazumi_notice: Object.hasOwn(sazumi_notices, sazumi_req.query.done) ? sazumi_notices[sazumi_req.query.done] : '',
    ...sazumi_data
  });
}

async function sazumi_showUser(sazumi_req, sazumi_res, sazumi_next, sazumi_extra = {}, sazumi_status = 200) {
  const sazumi_found = await sazumi_getUser(sazumi_req.params.id);
  if (!sazumi_found) return sazumi_next();
  await sazumi_render(sazumi_req, sazumi_res, 'user', {
    sazumi_found, sazumi_values: sazumi_found.person, sazumi_error: '', sazumi_temporary: '', ...sazumi_extra
  }, sazumi_status);
}

const sazumi_showLogin = (sazumi_res, sazumi_error = '') => sazumi_res.status(sazumi_error ? 422 : 200)
  .render('pages/admin-login', { sazumi_title: 'Admin', sazumi_error });

const sazumi_router = Router();

sazumi_router.use((sazumi_req, sazumi_res, sazumi_next) => {
  if (!sazumi_adminEnabled) return sazumi_next('router');
  sazumi_res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  sazumi_next();
});

sazumi_router.param('id', (sazumi_req, sazumi_res, sazumi_next, sazumi_id) => sazumi_next(/^[a-f0-9]{24}$/.test(sazumi_id) ? undefined : 'router'));

sazumi_router.get('/login', (sazumi_req, sazumi_res) => sazumi_showLogin(sazumi_res));
sazumi_router.post('/login', sazumi_adminLimit, async (sazumi_req, sazumi_res) => {
  const sazumi_token = await sazumi_adminSignIn(String(sazumi_req.body?.username ?? ''), String(sazumi_req.body?.password ?? ''));
  if (!sazumi_token) return sazumi_showLogin(sazumi_res, 'Wrong username or password.');
  await sazumi_writeLog('Logged in');
  sazumi_res.cookie('kittype_admin', sazumi_token, { ...sazumi_cookie, maxAge: sazumi_adminLifetime }).redirect('/admin');
});

sazumi_router.use(async (sazumi_req, sazumi_res, sazumi_next) => {
  sazumi_req.sazumi_admin = /(?:^|; )kittype_admin=([a-f0-9]{64})/.exec(sazumi_req.headers.cookie || '')?.[1];
  if (sazumi_req.sazumi_admin && await sazumi_adminCheck(sazumi_req.sazumi_admin)) return sazumi_next();
  sazumi_res.redirect('/admin/login');
});

sazumi_router.post('/logout', async (sazumi_req, sazumi_res) => {
  await sazumi_adminSignOut(sazumi_req.sazumi_admin);
  sazumi_res.clearCookie('kittype_admin', sazumi_cookie).redirect('/admin/login');
});

sazumi_router.get('/', async (sazumi_req, sazumi_res) => {
  await sazumi_render(sazumi_req, sazumi_res, 'overview', { sazumi_overview: await sazumi_getOverview() });
});

sazumi_router.post('/announcement', async (sazumi_req, sazumi_res) => {
  const sazumi_text = sazumi_readMessage(sazumi_req.body?.text, 160).replace(/\s+/g, ' ');
  await sazumi_saveAnnouncement(sazumi_text);
  await sazumi_writeLog(sazumi_text ? 'Changed the announcement' : 'Removed the announcement');
  sazumi_res.redirect('/admin?done=announcement');
});

sazumi_router.get('/log', async (sazumi_req, sazumi_res) => {
  await sazumi_render(sazumi_req, sazumi_res, 'log', { sazumi_list: await sazumi_listLog(sazumi_readPage(sazumi_req)), sazumi_link: sazumi_linker('/admin/log', {}) });
});

sazumi_router.get('/users', async (sazumi_req, sazumi_res) => {
  const sazumi_search = typeof sazumi_req.query.search === 'string' ? sazumi_req.query.search.trim().slice(0, 16) : '';
  const sazumi_filter = sazumi_pick(sazumi_req.query.filter, ['all', 'banned', 'suspended']);
  await sazumi_render(sazumi_req, sazumi_res, 'users', {
    sazumi_search, sazumi_filter,
    sazumi_list: await sazumi_listUsers({ search: sazumi_search, filter: sazumi_filter, page: sazumi_readPage(sazumi_req) }),
    sazumi_link: sazumi_linker('/admin/users', { search: sazumi_search, filter: sazumi_filter })
  });
});

sazumi_router.get('/users/:id', (sazumi_req, sazumi_res, sazumi_next) => sazumi_showUser(sazumi_req, sazumi_res, sazumi_next));

sazumi_router.post('/users/:id', async (sazumi_req, sazumi_res, sazumi_next) => {
  const { values: sazumi_values, error: sazumi_error } = sazumi_readProfile(sazumi_req.body);
  const sazumi_problem = sazumi_error || (await sazumi_updateUser(sazumi_req.params.id, sazumi_values) ? '' : 'That username is taken.');
  if (sazumi_problem) return sazumi_showUser(sazumi_req, sazumi_res, sazumi_next, { sazumi_values, sazumi_error: sazumi_problem }, 422);
  await sazumi_writeLog('Edited the profile of', sazumi_values.username);
  sazumi_res.redirect(`/admin/users/${sazumi_req.params.id}?done=saved`);
});

sazumi_router.post('/users/:id/password', async (sazumi_req, sazumi_res, sazumi_next) => {
  const sazumi_username = await sazumi_findName(sazumi_req.params.id);
  if (!sazumi_username) return sazumi_next();
  const sazumi_temporary = await sazumi_resetPassword(sazumi_req.params.id);
  await sazumi_writeLog('Reset the password of', sazumi_username);
  await sazumi_notify(sazumi_req.params.id, 'An admin reset your password. Pick a new one.', '/profile/edit');
  await sazumi_showUser(sazumi_req, sazumi_res, sazumi_next, { sazumi_temporary });
});

sazumi_router.post('/users/:id/message', async (sazumi_req, sazumi_res, sazumi_next) => {
  const sazumi_message = sazumi_readMessage(sazumi_req.body?.message);
  const sazumi_username = await sazumi_findName(sazumi_req.params.id);
  if (!sazumi_username || !sazumi_message) return sazumi_next();
  await sazumi_messageUser(sazumi_req.params.id, sazumi_message);
  await sazumi_writeLog('Sent a message to', sazumi_username);
  sazumi_res.redirect(`/admin/users/${sazumi_req.params.id}?done=message`);
});

sazumi_router.post('/users/:id/action', async (sazumi_req, sazumi_res, sazumi_next) => {
  const { action: sazumi_action, days: sazumi_days, reason: sazumi_reason, back: sazumi_back } = Object(sazumi_req.body);
  const sazumi_username = await sazumi_findName(sazumi_req.params.id);
  if (!sazumi_username || !Object.hasOwn(sazumi_userActions, sazumi_action)) return sazumi_next();
  await sazumi_userActions[sazumi_action](sazumi_req.params.id, [7, 30, 365].includes(Number(sazumi_days)) ? Number(sazumi_days) : 7, sazumi_readMessage(sazumi_reason, 160));
  await sazumi_writeLog(sazumi_logNames[sazumi_action], sazumi_username);
  if (sazumi_userTexts[sazumi_action]) {
    const sazumi_detail = sazumi_action === 'ban' ? sazumi_readMessage(sazumi_reason, 160) : '';
    await sazumi_notify(sazumi_req.params.id, `${sazumi_userTexts[sazumi_action]} ${sazumi_detail}`.trim(), '/profile');
  }
  const sazumi_target = ['banned', 'suspended', 'all'].includes(sazumi_back) ? `?filter=${sazumi_back}&` : sazumi_action === 'delete' ? '?' : `/${sazumi_req.params.id}?`;
  sazumi_res.redirect(`/admin/users${sazumi_target}done=${sazumi_action}`);
});

sazumi_router.get('/results', async (sazumi_req, sazumi_res) => {
  const sazumi_status = sazumi_pick(sazumi_req.query.status, ['suspicious', 'rejected', 'legitimate']);
  await sazumi_render(sazumi_req, sazumi_res, 'results', {
    sazumi_status, sazumi_list: await sazumi_listResults(sazumi_status, sazumi_readPage(sazumi_req)),
    sazumi_link: sazumi_linker('/admin/results', { status: sazumi_status })
  });
});

sazumi_router.post('/results/:result', async (sazumi_req, sazumi_res, sazumi_next) => {
  const sazumi_action = sazumi_req.body?.action;
  if (!['approve', 'reject', 'delete'].includes(sazumi_action)) return sazumi_next();
  const sazumi_result = await sazumi_reviewResult(sazumi_req.params.result, sazumi_action);
  if (!sazumi_result) return sazumi_next();
  await sazumi_writeLog(sazumi_reviewNames[sazumi_action], await sazumi_findName(sazumi_result.user_id));
  if (sazumi_action !== 'delete') {
    await sazumi_notify(sazumi_result.user_id, `Your ${sazumi_result.wpm} WPM run was ${sazumi_action === 'approve' ? 'approved' : 'rejected'}.`, '/profile');
  }
  const sazumi_back = sazumi_req.body.back === 'user' ? `/admin/users/${sazumi_result.user_id}?` : `/admin/results?status=${sazumi_result.status}&`;
  sazumi_res.redirect(`${sazumi_back}done=${sazumi_action === 'delete' ? 'removed' : sazumi_action}`);
});

sazumi_router.get('/reports', async (sazumi_req, sazumi_res) => {
  const sazumi_status = sazumi_pick(sazumi_req.query.status, ['open', 'resolved', 'dismissed']);
  await sazumi_render(sazumi_req, sazumi_res, 'reports', {
    sazumi_status, sazumi_list: await sazumi_listReports(sazumi_status, sazumi_readPage(sazumi_req)),
    sazumi_link: sazumi_linker('/admin/reports', { status: sazumi_status })
  });
});

sazumi_router.post('/reports/:id', async (sazumi_req, sazumi_res) => {
  const sazumi_report = await sazumi_closeReport(sazumi_req.params.id, sazumi_pick(sazumi_req.body?.status, ['resolved', 'dismissed']));
  if (sazumi_report) await sazumi_notify(sazumi_report.reporter_id, 'We reviewed your report. Thanks for the help.', '/notifications');
  sazumi_res.redirect('/admin/reports?done=report');
});

sazumi_router.get('/support', async (sazumi_req, sazumi_res) => {
  const sazumi_status = sazumi_pick(sazumi_req.query.status, ['open', 'answered', 'closed']);
  await sazumi_render(sazumi_req, sazumi_res, 'support', {
    sazumi_status, sazumi_list: await sazumi_listTickets(sazumi_status, sazumi_readPage(sazumi_req)),
    sazumi_link: sazumi_linker('/admin/support', { status: sazumi_status })
  });
});

sazumi_router.get('/support/:id', async (sazumi_req, sazumi_res, sazumi_next) => {
  const sazumi_ticket = await sazumi_readTicket(sazumi_req.params.id);
  if (!sazumi_ticket) return sazumi_next();
  await sazumi_render(sazumi_req, sazumi_res, 'ticket', { sazumi_ticket });
});

sazumi_router.get('/support/:id/messages', async (sazumi_req, sazumi_res) => {
  const sazumi_ticket = await sazumi_readTicket(sazumi_req.params.id);
  sazumi_res.render('partials/messages', { sazumi_messages: sazumi_ticket?.messages ?? [], sazumi_side: 'admin', sazumi_other: sazumi_ticket?.names.user_id || 'Guest' });
});

sazumi_router.post('/support/:id/reply', async (sazumi_req, sazumi_res) => {
  const sazumi_message = sazumi_readMessage(sazumi_req.body?.message);
  if (sazumi_message) await sazumi_answerChat(sazumi_req.params.id, sazumi_message);
  sazumi_res.redirect(`/admin/support/${sazumi_req.params.id}`);
});

sazumi_router.post('/support/:id/status', async (sazumi_req, sazumi_res) => {
  if (sazumi_req.body?.status === 'delete') {
    await sazumi_removeTicket(sazumi_req.params.id);
    return sazumi_res.redirect('/admin/support?done=removed');
  }
  await sazumi_setTicket(sazumi_req.params.id, sazumi_pick(sazumi_req.body?.status, ['closed', 'open']));
  sazumi_res.redirect(`/admin/support/${sazumi_req.params.id}?done=ticket`);
});

export default sazumi_router;
