import mongoose from 'mongoose';

const { Schema: sazumi_Schema, model: sazumi_model } = mongoose;
const sazumi_options = { versionKey: false };
const sazumi_owner = { type: sazumi_Schema.Types.ObjectId, required: true };
const sazumi_text = { type: String, default: '' };
const sazumi_board = {
  device: { type: String, enum: ['desktop', 'mobile'], required: true },
  mode: { type: String, enum: ['time', 'words'], required: true },
  duration: { type: Number, required: true }
};

const sazumi_userSchema = new sazumi_Schema({
  username: { type: String, required: true },
  username_key: { type: String, required: true, unique: true },
  password_hash: { type: String, required: true },
  display_name: sazumi_text,
  bio: sazumi_text,
  website: sazumi_text,
  instagram: sazumi_text,
  tiktok: sazumi_text,
  x: sazumi_text,
  youtube: sazumi_text,
  github: sazumi_text,
  banned_until: { type: Date, default: () => new Date(0) },
  ban_reason: sazumi_text,
  unbanned_at: { type: Date, default: () => new Date(0) },
  suspended: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now, index: -1 }
}, sazumi_options);

const sazumi_loginSchema = new sazumi_Schema({
  _id: String,
  user_id: { ...sazumi_owner, index: true },
  expires_at: { type: Date, required: true, expires: 0 }
}, sazumi_options);

const sazumi_sessionSchema = new sazumi_Schema({
  _id: String,
  user_id: { type: sazumi_Schema.Types.ObjectId, default: null },
  ...sazumi_board,
  agent: String,
  passage: { type: String, required: true },
  chunks: [String],
  event_count: { type: Number, default: 0 },
  last_time: { type: Number, default: 0 },
  started_at: Date,
  created_at: { type: Date, default: Date.now, expires: 6 * 3600 }
}, sazumi_options);

const sazumi_resultSchema = new sazumi_Schema({
  _id: String,
  user_id: sazumi_owner,
  ...sazumi_board,
  wpm: Number,
  cpm: Number,
  accuracy: Number,
  consistency: Number,
  mistakes: Number,
  status: { type: String, enum: ['legitimate', 'suspicious', 'rejected'], required: true },
  suspicion: Number,
  reasons: [String],
  created_at: { type: Date, default: Date.now }
}, sazumi_options);
sazumi_resultSchema.index({ user_id: 1, created_at: -1 });
sazumi_resultSchema.index({ status: 1, created_at: -1 });

const sazumi_bestSchema = new sazumi_Schema({
  _id: String,
  user_id: { ...sazumi_owner, index: true },
  username: { type: String, required: true },
  banned_until: { type: Date, required: true },
  ...sazumi_board,
  wpm: { type: Number, required: true },
  accuracy: { type: Number, required: true },
  runs: { type: Number, default: 0 },
  achieved_at: { type: Date, required: true }
}, sazumi_options);
sazumi_bestSchema.index({ device: 1, mode: 1, duration: 1, wpm: -1, accuracy: -1, achieved_at: 1, banned_until: 1 });

const sazumi_sentenceSchema = new sazumi_Schema({
  _id: String,
  created_at: { type: Date, default: Date.now }
}, sazumi_options);

const sazumi_adminLoginSchema = new sazumi_Schema({
  _id: String,
  expires_at: { type: Date, required: true, expires: 0 }
}, sazumi_options);

const sazumi_reportSchema = new sazumi_Schema({
  target_id: { ...sazumi_owner, index: true },
  reporter_id: sazumi_owner,
  reason: { type: String, required: true },
  details: sazumi_text,
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
  created_at: { type: Date, default: Date.now }
}, sazumi_options);
sazumi_reportSchema.index({ status: 1, created_at: -1 });
sazumi_reportSchema.index({ reporter_id: 1, target_id: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });

const sazumi_ticketSchema = new sazumi_Schema({
  user_id: { type: sazumi_Schema.Types.ObjectId, default: null },
  guest_id: { type: String, default: null },
  messages: [{
    _id: false,
    author: { type: String, enum: ['user', 'admin'], required: true },
    text: { type: String, required: true },
    created_at: { type: Date, default: Date.now }
  }],
  status: { type: String, enum: ['open', 'answered', 'closed'], default: 'open' },
  unread: { type: Number, default: 0 },
  updated_at: { type: Date, default: Date.now }
}, sazumi_options);
sazumi_ticketSchema.index({ status: 1, updated_at: -1 });
sazumi_ticketSchema.index({ user_id: 1, guest_id: 1, updated_at: -1 });

const sazumi_noticeSchema = new sazumi_Schema({ _id: String, text: sazumi_text }, sazumi_options);

const sazumi_notificationSchema = new sazumi_Schema({
  user_id: sazumi_owner,
  text: { type: String, required: true },
  link: { type: String, required: true },
  read: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now, expires: 90 * 86400 }
}, sazumi_options);
sazumi_notificationSchema.index({ user_id: 1, created_at: -1 });

const sazumi_logSchema = new sazumi_Schema({
  action: { type: String, required: true },
  target: sazumi_text,
  created_at: { type: Date, default: Date.now, expires: 90 * 86400 }
}, sazumi_options);

export const sazumi_User = sazumi_model('User', sazumi_userSchema, 'users');
export const sazumi_Login = sazumi_model('Login', sazumi_loginSchema, 'logins');
export const sazumi_Session = sazumi_model('Session', sazumi_sessionSchema, 'typing_sessions');
export const sazumi_Result = sazumi_model('Result', sazumi_resultSchema, 'results');
export const sazumi_Best = sazumi_model('Best', sazumi_bestSchema, 'bests');
export const sazumi_Sentence = sazumi_model('Sentence', sazumi_sentenceSchema, 'sentences');

export const sazumi_AdminLogin = sazumi_model('AdminLogin', sazumi_adminLoginSchema, 'admin_logins');
export const sazumi_Report = sazumi_model('Report', sazumi_reportSchema, 'reports');
export const sazumi_Ticket = sazumi_model('Ticket', sazumi_ticketSchema, 'tickets');
export const sazumi_Notice = sazumi_model('Notice', sazumi_noticeSchema, 'notices');
export const sazumi_Notification = sazumi_model('Notification', sazumi_notificationSchema, 'notifications');
export const sazumi_Log = sazumi_model('Log', sazumi_logSchema, 'admin_log');

export async function sazumi_connect() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing from .env');
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: 'kittype',
    maxPoolSize: 10,
    maxIdleTimeMS: 60000,
    serverSelectionTimeoutMS: 30000
  });
  await Promise.all(Object.values(mongoose.models).map((sazumi_item) => sazumi_item.init()));
}
