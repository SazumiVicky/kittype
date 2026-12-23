import { sazumi_classifyDevice } from '../services/device.js';
import { sazumi_lengths, sazumi_finishSession, sazumi_recordEvents, sazumi_startSession } from '../services/typing.js';

const sazumi_identify = (sazumi_req) => ({
  userId: sazumi_req.sazumi_user?.id ?? null,
  device: sazumi_classifyDevice(sazumi_req.headers),
  agent: sazumi_req.get('user-agent') || ''
});

const sazumi_handle = (sazumi_action) => async (sazumi_req, sazumi_res) => {
  try {
    sazumi_res.json(await sazumi_action(sazumi_req));
  } catch (sazumi_error) {
    if (!sazumi_error.expose) throw sazumi_error;
    sazumi_res.status(sazumi_error.status).json({ error: sazumi_error.message });
  }
};

export const sazumi_createTest = async (sazumi_req, sazumi_res) => {
  const { mode: sazumi_mode, duration: sazumi_duration } = Object(sazumi_req.body);
  if (!['time', 'words'].includes(sazumi_mode) || !sazumi_lengths[sazumi_mode].includes(sazumi_duration)) return sazumi_res.status(400).json({ error: 'Pick a valid test length.' });
  sazumi_res.status(201).json(await sazumi_startSession({ ...sazumi_identify(sazumi_req), mode: sazumi_mode, duration: sazumi_duration }));
};

export const sazumi_saveEvents = sazumi_handle(async (sazumi_req) => {
  const { from: sazumi_from, events: sazumi_events } = Object(sazumi_req.body);
  await sazumi_recordEvents(sazumi_req.params.id, { ...sazumi_identify(sazumi_req), from: sazumi_from, events: sazumi_events });
  return { saved: true };
});

export const sazumi_finishTest = sazumi_handle((sazumi_req) => {
  const { from: sazumi_from, events: sazumi_events, signals: sazumi_signals } = Object(sazumi_req.body);
  return sazumi_finishSession(sazumi_req.params.id, { ...sazumi_identify(sazumi_req), from: sazumi_from, events: sazumi_events, signals: sazumi_signals });
});
