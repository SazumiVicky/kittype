import { sazumi_checkNotifications, sazumi_openNotifications } from '../services/notifications.js';

export const sazumi_showNotifications = async (sazumi_req, sazumi_res) => sazumi_res.set('Cache-Control', 'no-store')
  .json(sazumi_req.sazumi_user ? await sazumi_checkNotifications(sazumi_req.sazumi_user.id) : { chat: 0, notices: 0, latest: [] });

export async function sazumi_showInbox(sazumi_req, sazumi_res) {
  const { chat: sazumi_chat } = await sazumi_checkNotifications(sazumi_req.sazumi_user.id);
  sazumi_res.set('Cache-Control', 'no-store').render('pages/notifications', {
    sazumi_title: 'Notifications', sazumi_chat, sazumi_items: await sazumi_openNotifications(sazumi_req.sazumi_user.id)
  });
}
