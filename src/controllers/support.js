import { randomBytes } from 'node:crypto';
import { sazumi_findPerson } from '../services/accounts.js';
import { sazumi_createReport, sazumi_findOwner, sazumi_readChat, sazumi_reasons, sazumi_sendMessage } from '../services/support.js';

const sazumi_cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 30 * 86400000 };

export const sazumi_readMessage = (sazumi_value, sazumi_limit = 1000) => String(sazumi_value ?? '').replace(/\r\n/g, '\n').trim().slice(0, sazumi_limit);
const sazumi_readGuest = (sazumi_req) => /(?:^|; )kittype_guest=([a-f0-9]{64})/.exec(sazumi_req.headers.cookie || '')?.[1];

async function sazumi_loadMessages(sazumi_req) {
  const sazumi_guest = sazumi_readGuest(sazumi_req);
  return sazumi_req.sazumi_user || sazumi_guest ? sazumi_readChat(sazumi_findOwner(sazumi_req.sazumi_user, sazumi_guest)) : [];
}

export const sazumi_showSupport = async (sazumi_req, sazumi_res) => sazumi_res.set('Cache-Control', 'no-store')
  .render('pages/support', { sazumi_title: 'Support', sazumi_messages: await sazumi_loadMessages(sazumi_req) });

export const sazumi_showMessages = async (sazumi_req, sazumi_res) => sazumi_res.set('Cache-Control', 'no-store')
  .render('partials/messages', { sazumi_messages: await sazumi_loadMessages(sazumi_req), sazumi_side: 'user', sazumi_other: 'Support' });

export async function sazumi_sendSupport(sazumi_req, sazumi_res) {
  const sazumi_message = sazumi_readMessage(sazumi_req.body?.message);
  if (sazumi_message) {
    const sazumi_guest = sazumi_readGuest(sazumi_req) ?? randomBytes(32).toString('hex');
    if (!sazumi_req.sazumi_user) sazumi_res.cookie('kittype_guest', sazumi_guest, sazumi_cookie);
    await sazumi_sendMessage(sazumi_findOwner(sazumi_req.sazumi_user, sazumi_guest), sazumi_message);
  }
  sazumi_res.redirect('/support');
}

export async function sazumi_sendReport(sazumi_req, sazumi_res, sazumi_next) {
  const sazumi_target = await sazumi_findPerson(sazumi_req.params.username);
  const sazumi_reason = sazumi_req.body?.reason;
  if (!sazumi_target || sazumi_target.id === sazumi_req.sazumi_user.id || !Object.hasOwn(sazumi_reasons, sazumi_reason)) return sazumi_next();
  await sazumi_createReport({
    target_id: sazumi_target.id,
    reporter_id: sazumi_req.sazumi_user.id,
    reason: sazumi_reason,
    details: sazumi_readMessage(sazumi_req.body.details, 500)
  });
  sazumi_res.redirect(`/u/${sazumi_target.username}?reported=1`);
}
