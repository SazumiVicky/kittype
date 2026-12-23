import './src/env.js';
import express from 'express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sazumi_loadUser, sazumi_securityHeaders, sazumi_sameOrigin } from './src/middleware.js';
import { sazumi_connect } from './src/database.js';
import { sazumi_loadAnnouncement } from './src/services/announcement.js';
import { sazumi_startScraper } from './src/services/scraper.js';
import sazumi_routes from './src/routes.js';

const sazumi_root = import.meta.dirname;
const sazumi_modules = join(sazumi_root, 'node_modules');
const sazumi_port = Number(process.env.PORT) || 3000;
const sazumi_icons = new Map();
const sazumi_app = express();

sazumi_app.locals.sazumi_icon = (sazumi_name) => {
  if (!sazumi_icons.has(sazumi_name)) {
    const sazumi_svg = readFileSync(join(sazumi_modules, '@phosphor-icons/core/assets/regular', `${sazumi_name}.svg`), 'utf8');
    sazumi_icons.set(sazumi_name, sazumi_svg.replace('<svg', '<svg class="size-5 shrink-0" aria-hidden="true"'));
  }
  return sazumi_icons.get(sazumi_name);
};

const sazumi_dates = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
sazumi_app.locals.sazumi_date = (sazumi_value) => sazumi_dates.format(sazumi_value);

Object.assign(sazumi_app.locals, { sazumi_user: null, sazumi_path: '', sazumi_announcement: '' });

sazumi_app.disable('x-powered-by');
sazumi_app.set('view engine', 'ejs');
sazumi_app.set('views', join(sazumi_root, 'views'));
sazumi_app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

sazumi_app.use(sazumi_securityHeaders);
sazumi_app.use(express.static(join(sazumi_root, 'public')));
sazumi_app.use('/shared', express.static(join(sazumi_root, 'src/shared')));
sazumi_app.use('/fonts', express.static(join(sazumi_modules, '@fontsource-variable/familjen-grotesk/files'), { maxAge: '365d' }));
sazumi_app.use('/fonts', express.static(join(sazumi_modules, '@fontsource-variable/sometype-mono/files'), { maxAge: '365d' }));
sazumi_app.use(sazumi_sameOrigin);
sazumi_app.use(express.json({ limit: '64kb' }));
sazumi_app.use(express.urlencoded({ extended: false, limit: '8kb' }));
sazumi_app.use(sazumi_loadUser);
sazumi_app.use(sazumi_routes);

sazumi_app.use((sazumi_req, sazumi_res) => {
  if (sazumi_req.path.startsWith('/api/')) return sazumi_res.status(404).json({ error: 'Not found.' });
  sazumi_res.status(404).render('pages/error', {
    sazumi_title: 'Page not found',
    sazumi_message: 'This page wandered off.'
  });
});

sazumi_app.use((sazumi_error, sazumi_req, sazumi_res, sazumi_next) => {
  const sazumi_status = sazumi_error.status || 500;
  if (sazumi_status === 500) console.error(sazumi_error);
  if (sazumi_res.headersSent) return sazumi_next(sazumi_error);
  const sazumi_message = sazumi_status === 500 ? 'Something broke on our side. Try again in a moment.' : 'That request did not work.';
  if (sazumi_req.path.startsWith('/api/')) return sazumi_res.status(sazumi_status).json({ error: sazumi_message });
  sazumi_res.status(sazumi_status).render('pages/error', { sazumi_title: 'Something went wrong', sazumi_message });
});

await sazumi_connect();
await sazumi_loadAnnouncement();
sazumi_startScraper().catch((sazumi_error) => console.error(sazumi_error));
sazumi_app.listen(sazumi_port, () => console.log(`Kittype is running on http://localhost:${sazumi_port}`));
