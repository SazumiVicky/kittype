import { createHash } from 'node:crypto';
import { sazumi_Report, sazumi_Ticket } from '../database.js';

export const sazumi_reasons = { cheating: 'Cheating', name: 'Offensive name', profile: 'Offensive bio or link', impersonation: 'Pretending to be someone', other: 'Something else' };

const sazumi_latest = { updated_at: -1 };
const sazumi_push = (sazumi_author, sazumi_text) => ({
  messages: { $each: [{ author: sazumi_author, text: sazumi_text, created_at: new Date() }], $slice: -200 }
});

export const sazumi_findOwner = (sazumi_user, sazumi_guest) => (sazumi_user
  ? { user_id: sazumi_user.id }
  : { user_id: null, guest_id: createHash('sha256').update(sazumi_guest).digest('hex') });

export async function sazumi_readChat(sazumi_owner) {
  const sazumi_chat = await sazumi_Ticket.findOneAndUpdate(sazumi_owner, { $set: { unread: 0 } }, { sort: sazumi_latest }).lean();
  return sazumi_chat?.messages ?? [];
}

export const sazumi_sendMessage = (sazumi_owner, sazumi_text) => sazumi_Ticket.updateOne(sazumi_owner, {
  $push: sazumi_push('user', sazumi_text),
  $set: { status: 'open', updated_at: new Date() }
}, { sort: sazumi_latest, upsert: true });

export const sazumi_answerChat = (sazumi_id, sazumi_text) => sazumi_Ticket.updateOne({ _id: sazumi_id }, {
  $push: sazumi_push('admin', sazumi_text),
  $set: { status: 'answered', updated_at: new Date() },
  $inc: { unread: 1 }
});

export const sazumi_messageUser = (sazumi_userId, sazumi_text) => sazumi_Ticket.updateOne({ user_id: sazumi_userId }, {
  $push: sazumi_push('admin', sazumi_text),
  $set: { status: 'answered', updated_at: new Date() },
  $inc: { unread: 1 }
}, { sort: sazumi_latest, upsert: true });

export async function sazumi_createReport(sazumi_report) {
  await sazumi_Report.create(sazumi_report).catch((sazumi_error) => {
    if (sazumi_error.code !== 11000) throw sazumi_error;
  });
}
