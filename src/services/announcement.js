import { sazumi_Notice } from '../database.js';

let sazumi_text = '';

export const sazumi_getAnnouncement = () => sazumi_text;

export async function sazumi_loadAnnouncement() {
  sazumi_text = (await sazumi_Notice.findById('announcement').lean())?.text ?? '';
}

export async function sazumi_saveAnnouncement(sazumi_value) {
  await sazumi_Notice.updateOne({ _id: 'announcement' }, { $set: { text: sazumi_value } }, { upsert: true });
  sazumi_text = sazumi_value;
}
