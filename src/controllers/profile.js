import { sazumi_changePassword, sazumi_findPerson, sazumi_socials, sazumi_updateUser, sazumi_verifyUser } from '../services/accounts.js';
import { sazumi_getBests } from '../services/leaderboard.js';
import { sazumi_getStats } from '../services/stats.js';
import { sazumi_reasons } from '../services/support.js';

const sazumi_cleanText = (sazumi_value) => String(sazumi_value ?? '').replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Bidi_Control}]/gu, '').trim();

const sazumi_cleanHandle = (sazumi_value) => sazumi_cleanText(sazumi_value)
  .replace(/^(https?:\/\/)?([\w-]+\.)+[a-z]+\//i, '')
  .replace(/^@/, '')
  .replace(/[?#].*$/, '')
  .replace(/\/$/, '');

function sazumi_cleanWebsite(sazumi_value) {
  const sazumi_text = sazumi_cleanText(sazumi_value);
  if (!sazumi_text) return '';
  const sazumi_url = URL.parse(/^[a-z][a-z\d+.-]*:/i.test(sazumi_text) ? sazumi_text : `https://${sazumi_text}`);
  const sazumi_isValid = sazumi_url && /^https?:$/.test(sazumi_url.protocol) && sazumi_url.hostname.includes('.')
    && !sazumi_url.username && !sazumi_url.password && sazumi_url.href.length <= 200;
  return sazumi_isValid ? sazumi_url.href : null;
}

function sazumi_findError(sazumi_values) {
  if (!/^\w{3,16}$/.test(sazumi_values.username)) return 'Use 3 to 16 letters, numbers, or underscores for your username.';
  if (sazumi_values.display_name.length > 30) return 'Keep your name under 30 characters.';
  if (sazumi_values.bio.length > 160) return 'Keep your bio under 160 characters.';
  if (sazumi_values.website === null) return 'That website address does not look right.';
  const sazumi_wrong = Object.keys(sazumi_socials).find((sazumi_name) => !/^[\w.-]{0,39}$/.test(sazumi_values[sazumi_name]));
  return sazumi_wrong ? `That ${sazumi_socials[sazumi_wrong].label} username does not look right.` : '';
}

const sazumi_showForm = (sazumi_res, sazumi_values, sazumi_error = '', sazumi_passwordError = '') => sazumi_res
  .status(sazumi_error || sazumi_passwordError ? 422 : 200)
  .render('pages/edit', { sazumi_title: 'Edit profile', sazumi_values, sazumi_socials, sazumi_error, sazumi_passwordError });

export const sazumi_showEdit = (sazumi_req, sazumi_res) => sazumi_showForm(sazumi_res, sazumi_req.sazumi_user);

export function sazumi_readProfile(sazumi_input) {
  const sazumi_body = Object(sazumi_input);
  const sazumi_values = {
    username: sazumi_cleanText(sazumi_body.username),
    display_name: sazumi_cleanText(sazumi_body.display_name),
    bio: sazumi_cleanText(sazumi_body.bio),
    website: sazumi_cleanWebsite(sazumi_body.website)
  };
  for (const sazumi_name of Object.keys(sazumi_socials)) sazumi_values[sazumi_name] = sazumi_cleanHandle(sazumi_body[sazumi_name]);
  const sazumi_error = sazumi_findError(sazumi_values);
  return { values: { ...sazumi_values, website: sazumi_values.website ?? sazumi_cleanText(sazumi_body.website) }, error: sazumi_error };
}

export async function sazumi_saveProfile(sazumi_req, sazumi_res) {
  const { values: sazumi_values, error: sazumi_problem } = sazumi_readProfile(sazumi_req.body);
  const sazumi_error = sazumi_problem
    || (await sazumi_updateUser(sazumi_req.sazumi_user.id, sazumi_values) ? '' : 'That username is taken.');
  if (!sazumi_error) return sazumi_res.redirect('/profile');
  sazumi_showForm(sazumi_res, sazumi_values, sazumi_error);
}

export async function sazumi_savePassword(sazumi_req, sazumi_res) {
  const { sazumi_user, sazumi_token } = sazumi_req;
  const sazumi_password = String(sazumi_req.body?.password ?? '');
  if (sazumi_password.length < 8 || sazumi_password.length > 128) {
    return sazumi_showForm(sazumi_res, sazumi_user, '', 'Use a password with at least 8 characters.');
  }
  if (!await sazumi_verifyUser(sazumi_user.username, String(sazumi_req.body?.current ?? ''))) {
    return sazumi_showForm(sazumi_res, sazumi_user, '', 'Your current password is wrong.');
  }
  await sazumi_changePassword(sazumi_user.id, sazumi_password, sazumi_token);
  sazumi_res.redirect('/profile');
}

export async function sazumi_showPerson(sazumi_req, sazumi_res, sazumi_next) {
  const sazumi_person = await sazumi_findPerson(sazumi_req.params.username);
  if (!sazumi_person) return sazumi_next();
  const [sazumi_bests, sazumi_stats] = await Promise.all([sazumi_getBests(sazumi_person.id), sazumi_getStats(sazumi_person.id)]);
  sazumi_res.render('pages/person', {
    sazumi_title: sazumi_person.display_name || sazumi_person.username,
    sazumi_person,
    sazumi_reasons,
    sazumi_reported: sazumi_req.query.reported === '1',
    sazumi_socials,
    sazumi_bests,
    sazumi_stats
  });
}
