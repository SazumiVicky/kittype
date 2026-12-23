import { Router } from 'express';
import { sazumi_authLimit, sazumi_chatLimit, sazumi_eventLimit, sazumi_formLimit, sazumi_requireUser, sazumi_testLimit } from './middleware.js';
import { sazumi_showBoard, sazumi_showBoardContent, sazumi_showHome, sazumi_showProfile, sazumi_showRules } from './controllers/pages.js';
import { sazumi_login, sazumi_logout, sazumi_register, sazumi_removeAccount, sazumi_showLogin, sazumi_showRegister } from './controllers/auth.js';
import { sazumi_savePassword, sazumi_saveProfile, sazumi_showEdit, sazumi_showPerson } from './controllers/profile.js';
import { sazumi_sendReport, sazumi_sendSupport, sazumi_showMessages, sazumi_showSupport } from './controllers/support.js';
import { sazumi_showInbox, sazumi_showNotifications } from './controllers/notifications.js';
import sazumi_admin from './controllers/admin.js';
import { sazumi_createTest, sazumi_finishTest, sazumi_saveEvents } from './controllers/tests.js';

const sazumi_router = Router();

sazumi_router.get('/', sazumi_showHome);
sazumi_router.get('/leaderboard', sazumi_showBoard);
sazumi_router.get('/leaderboard/content', sazumi_showBoardContent);
sazumi_router.get('/fair-play', sazumi_showRules);
sazumi_router.get('/profile', sazumi_requireUser, sazumi_showProfile);
sazumi_router.get('/profile/edit', sazumi_requireUser, sazumi_showEdit);
sazumi_router.post('/profile/edit', sazumi_requireUser, sazumi_authLimit, sazumi_saveProfile);
sazumi_router.post('/profile/password', sazumi_requireUser, sazumi_authLimit, sazumi_savePassword);
sazumi_router.get('/u/:username', sazumi_showPerson);
sazumi_router.post('/u/:username/report', sazumi_requireUser, sazumi_formLimit, sazumi_sendReport);

sazumi_router.get('/support', sazumi_showSupport);
sazumi_router.post('/support', sazumi_chatLimit, sazumi_sendSupport);
sazumi_router.get('/api/support', sazumi_showMessages);
sazumi_router.get('/notifications', sazumi_requireUser, sazumi_showInbox);
sazumi_router.get('/api/notifications', sazumi_showNotifications);
sazumi_router.use('/admin', sazumi_admin);

sazumi_router.get('/login', sazumi_showLogin);
sazumi_router.post('/login', sazumi_authLimit, sazumi_login);
sazumi_router.get('/register', sazumi_showRegister);
sazumi_router.post('/register', sazumi_authLimit, sazumi_register);
sazumi_router.post('/logout', sazumi_logout);
sazumi_router.post('/profile/delete', sazumi_requireUser, sazumi_removeAccount);

sazumi_router.post('/api/tests', sazumi_testLimit, sazumi_createTest);
sazumi_router.post('/api/tests/:id/events', sazumi_eventLimit, sazumi_saveEvents);
sazumi_router.post('/api/tests/:id/finish', sazumi_eventLimit, sazumi_finishTest);

export default sazumi_router;
