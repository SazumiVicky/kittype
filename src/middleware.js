import { rateLimit } from 'express-rate-limit';
import { sazumi_getAnnouncement } from './services/announcement.js';
import { sazumi_findLogin } from './services/accounts.js';

export function sazumi_securityHeaders(sazumi_req, sazumi_res, sazumi_next) {
  sazumi_res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin'
  });
  sazumi_next();
}

export function sazumi_sameOrigin(sazumi_req, sazumi_res, sazumi_next) {
  const { origin: sazumi_origin, host: sazumi_host } = sazumi_req.headers;
  if (sazumi_req.method !== 'POST' || !sazumi_origin || URL.parse(sazumi_origin)?.host === sazumi_host) return sazumi_next();
  sazumi_next(Object.assign(new Error('Cross origin request'), { status: 403 }));
}

export async function sazumi_loadUser(sazumi_req, sazumi_res, sazumi_next) {
  sazumi_req.sazumi_token = /(?:^|; )kittype_login=([a-f0-9]{64})/.exec(sazumi_req.headers.cookie || '')?.[1];
  sazumi_req.sazumi_user = sazumi_req.sazumi_token ? await sazumi_findLogin(sazumi_req.sazumi_token, sazumi_req.path.startsWith('/api/')) : null;
  sazumi_res.locals.sazumi_user = sazumi_req.sazumi_user;
  sazumi_res.locals.sazumi_path = sazumi_req.path;
  sazumi_res.locals.sazumi_announcement = sazumi_getAnnouncement();
  sazumi_next();
}

export function sazumi_requireUser(sazumi_req, sazumi_res, sazumi_next) {
  if (sazumi_req.sazumi_user) return sazumi_next();
  sazumi_res.redirect('/login');
}

const sazumi_message = { error: 'Too many requests. Wait a moment and try again.' };

export const sazumi_testLimit = rateLimit({ windowMs: 60000, limit: 40, standardHeaders: true, legacyHeaders: false, message: sazumi_message });
export const sazumi_eventLimit = rateLimit({ windowMs: 60000, limit: 600, standardHeaders: true, legacyHeaders: false, message: sazumi_message });
const sazumi_pageLimit = (sazumi_limit) => rateLimit({
  windowMs: 900000,
  limit: sazumi_limit,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (sazumi_req, sazumi_res) => sazumi_res.status(429).render('pages/error', {
    sazumi_title: 'Slow down',
    sazumi_message: 'Too many attempts. Try again in a few minutes.'
  })
});

export const sazumi_authLimit = sazumi_pageLimit(20);
export const sazumi_adminLimit = sazumi_pageLimit(10);
export const sazumi_formLimit = sazumi_pageLimit(10);
export const sazumi_chatLimit = sazumi_pageLimit(60);
