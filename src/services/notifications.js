import { sazumi_Notification, sazumi_Ticket } from '../database.js';

export const sazumi_notify = (sazumi_userId, sazumi_text, sazumi_link) => sazumi_Notification.create({ user_id: sazumi_userId, text: sazumi_text, link: sazumi_link });

export async function sazumi_checkNotifications(sazumi_userId) {
  const [sazumi_notices, sazumi_newest, sazumi_chat] = await Promise.all([
    sazumi_Notification.countDocuments({ user_id: sazumi_userId, read: false }),
    sazumi_Notification.findOne({ user_id: sazumi_userId, read: false }).sort({ created_at: -1 }).lean(),
    sazumi_Ticket.findOne({ user_id: sazumi_userId }).select('unread updated_at').sort({ updated_at: -1 }).lean()
  ]);
  const sazumi_unread = sazumi_chat?.unread ?? 0;
  const sazumi_latest = [
    sazumi_newest && { text: sazumi_newest.text, link: sazumi_newest.link, at: sazumi_newest.created_at.getTime() },
    sazumi_unread && { text: 'New message from support', link: '/support', at: sazumi_chat.updated_at.getTime() }
  ].filter(Boolean).sort((sazumi_first, sazumi_second) => sazumi_second.at - sazumi_first.at);
  return { chat: sazumi_unread, notices: sazumi_notices, latest: sazumi_latest };
}

export async function sazumi_openNotifications(sazumi_userId) {
  const sazumi_items = await sazumi_Notification.find({ user_id: sazumi_userId }).sort({ created_at: -1 }).limit(50).lean();
  await sazumi_Notification.updateMany({ user_id: sazumi_userId, read: false, created_at: { $lte: sazumi_items[0]?.created_at ?? new Date(0) } }, { $set: { read: true } });
  return sazumi_items;
}
