import { sazumi_getProfile, sazumi_socials } from '../services/accounts.js';
import { sazumi_classifyDevice } from '../services/device.js';
import { sazumi_getBoard, sazumi_getPosition } from '../services/leaderboard.js';
import { sazumi_lengths } from '../services/typing.js';

const sazumi_readPage = (sazumi_req) => Math.max(1, Math.min(100000, Number.parseInt(sazumi_req.query.page, 10) || 1));

async function sazumi_readBoard(sazumi_req) {
  const { device: sazumi_askedDevice, mode: sazumi_askedMode, duration: sazumi_askedDuration, search: sazumi_askedSearch } = sazumi_req.query;
  const sazumi_device = ['desktop', 'mobile'].includes(sazumi_askedDevice) ? sazumi_askedDevice : sazumi_classifyDevice(sazumi_req.headers);
  const sazumi_mode = sazumi_askedMode === 'words' ? 'words' : 'time';
  const sazumi_duration = sazumi_lengths[sazumi_mode].includes(Number(sazumi_askedDuration)) ? Number(sazumi_askedDuration) : sazumi_lengths[sazumi_mode][1];
  const sazumi_search = typeof sazumi_askedSearch === 'string' ? sazumi_askedSearch.trim().slice(0, 16) : '';
  const sazumi_link = (sazumi_changes) => {
    const sazumi_query = { device: sazumi_device, mode: sazumi_mode, duration: sazumi_duration, search: sazumi_search, page: 1, ...sazumi_changes };
    if (!sazumi_query.search) delete sazumi_query.search;
    if (sazumi_query.page === 1) delete sazumi_query.page;
    return `/leaderboard?${new URLSearchParams(sazumi_query)}`;
  };
  const sazumi_run = { device: sazumi_device, mode: sazumi_mode, duration: sazumi_duration };
  const [sazumi_board, sazumi_position] = await Promise.all([
    sazumi_getBoard({ ...sazumi_run, search: sazumi_search, page: sazumi_readPage(sazumi_req) }),
    sazumi_req.sazumi_user && sazumi_getPosition({ ...sazumi_run, user_id: sazumi_req.sazumi_user.id })
  ]);
  return {
    sazumi_device,
    sazumi_mode,
    sazumi_duration,
    sazumi_lengths,
    sazumi_search,
    sazumi_link,
    sazumi_board,
    sazumi_position
  };
}

export const sazumi_showHome = (sazumi_req, sazumi_res) => sazumi_res.render('pages/home', { sazumi_title: '', sazumi_lengths });
export const sazumi_showRules = (sazumi_req, sazumi_res) => sazumi_res.render('pages/rules', { sazumi_title: 'Fair play' });
export const sazumi_showBoard = async (sazumi_req, sazumi_res) => sazumi_res.render('pages/leaderboard', { sazumi_title: 'Leaderboard', ...await sazumi_readBoard(sazumi_req) });
export const sazumi_showBoardContent = async (sazumi_req, sazumi_res) => sazumi_res.set('Cache-Control', 'no-store').render('partials/leaderboard', await sazumi_readBoard(sazumi_req));

export const sazumi_showProfile = async (sazumi_req, sazumi_res) => sazumi_res.render('pages/profile', {
  sazumi_title: 'Profile',
  sazumi_person: sazumi_req.sazumi_user,
  sazumi_socials,
  sazumi_profile: await sazumi_getProfile(sazumi_req.sazumi_user.id, sazumi_readPage(sazumi_req))
});
