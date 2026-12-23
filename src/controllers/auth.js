import { sazumi_createLogin, sazumi_createUser, sazumi_deleteLogin, sazumi_deleteUser, sazumi_loginLifetime, sazumi_verifyUser } from '../services/accounts.js';

const sazumi_cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };

const sazumi_forms = {
  login: { sazumi_title: 'Log in', sazumi_action: '/login' },
  register: { sazumi_title: 'Create account', sazumi_action: '/register' }
};

const sazumi_showForm = (sazumi_res, sazumi_name, sazumi_error = '', sazumi_username = '') => sazumi_res
  .status(sazumi_error ? 422 : 200)
  .render('pages/auth', { ...sazumi_forms[sazumi_name], sazumi_error, sazumi_username });

const sazumi_readForm = (sazumi_req) => ({
  sazumi_username: String(sazumi_req.body?.username ?? '').trim(),
  sazumi_password: String(sazumi_req.body?.password ?? '')
});

const sazumi_signIn = async (sazumi_res, sazumi_userId) => sazumi_res
  .cookie('kittype_login', await sazumi_createLogin(sazumi_userId), { ...sazumi_cookie, maxAge: sazumi_loginLifetime })
  .redirect('/');

export const sazumi_showLogin = (sazumi_req, sazumi_res) => (sazumi_req.sazumi_user ? sazumi_res.redirect('/profile') : sazumi_showForm(sazumi_res, 'login'));
export const sazumi_showRegister = (sazumi_req, sazumi_res) => (sazumi_req.sazumi_user ? sazumi_res.redirect('/profile') : sazumi_showForm(sazumi_res, 'register'));

export async function sazumi_login(sazumi_req, sazumi_res) {
  const { sazumi_username, sazumi_password } = sazumi_readForm(sazumi_req);
  const sazumi_user = await sazumi_verifyUser(sazumi_username, sazumi_password);
  if (!sazumi_user) return sazumi_showForm(sazumi_res, 'login', 'Wrong username or password.', sazumi_username);
  if (sazumi_user.suspended) return sazumi_showForm(sazumi_res, 'login', 'This account is suspended. Contact support if you think that is a mistake.', sazumi_username);
  await sazumi_signIn(sazumi_res, sazumi_user.id);
}

export async function sazumi_register(sazumi_req, sazumi_res) {
  const { sazumi_username, sazumi_password } = sazumi_readForm(sazumi_req);
  if (!/^\w{3,16}$/.test(sazumi_username)) {
    return sazumi_showForm(sazumi_res, 'register', 'Use 3 to 16 letters, numbers, or underscores for your username.', sazumi_username);
  }
  if (sazumi_password.length < 8 || sazumi_password.length > 128) {
    return sazumi_showForm(sazumi_res, 'register', 'Use a password with at least 8 characters.', sazumi_username);
  }
  const sazumi_userId = await sazumi_createUser(sazumi_username, sazumi_password);
  if (!sazumi_userId) return sazumi_showForm(sazumi_res, 'register', 'That username is taken.', sazumi_username);
  await sazumi_signIn(sazumi_res, sazumi_userId);
}

export async function sazumi_logout(sazumi_req, sazumi_res) {
  if (sazumi_req.sazumi_token) await sazumi_deleteLogin(sazumi_req.sazumi_token);
  sazumi_res.clearCookie('kittype_login', sazumi_cookie).redirect('/');
}

export async function sazumi_removeAccount(sazumi_req, sazumi_res) {
  await sazumi_deleteUser(sazumi_req.sazumi_user.id);
  sazumi_res.clearCookie('kittype_login', sazumi_cookie).redirect('/');
}
