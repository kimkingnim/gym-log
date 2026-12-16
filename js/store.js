import { normalizeTreadmillIds, TREADMILL_ID, segmentMinutes, validSegments, validTimer } from './treadmill.js';
import { ROUTINE_STYLES } from './routines.js';

export const STORAGE_KEY = 'gym_pwa_state_v1';

export function createState() {
  return {
    schemaVersion: 1,
    userSettings: {
      defaultRestSeconds: 60,
      defaultStandardCardioMin: 20,
      defaultShortCardioMin: 10,
      keepWorkoutScreenOn: true,
      routineStyle: 'varied',
      machineSettings: {},
      backup: {
        autoBackupEnabled: false,
        appsScriptUrl: '',
        secretToken: '',
        lastBackupAt: null,
        lastBackupStatus: 'idle',
        pendingSync: false
      }
    },
    activeSession: null,
    workoutHistory: [],
    restDays: [],
    weightLogs: []
  };
}

export function today(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const safeKey = value => typeof value === 'string' && value.trim().length > 0
  && !['__proto__', 'constructor', 'prototype'].includes(value);
const positiveInt = value => Number.isSafeInteger(value) && value > 0;
const nonnegative = value => Number.isFinite(value) && value >= 0;
const modes = ['standard', 'short_combo', 'short_cardio'];
const difficulties = [null, 'light', 'moderate', 'heavy'];

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return typeof value === 'string' && validDate(value.slice(0, 10))
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) && Number.isFinite(Date.parse(value));
}

function validSettings(settings, snapshot) {
  if (!object(settings) || !positiveInt(settings.defaultRestSeconds)
      || !positiveInt(settings.defaultStandardCardioMin) || !positiveInt(settings.defaultShortCardioMin)
      || !object(settings.machineSettings) || !object(settings.backup)) return false;

  if ('keepWorkoutScreenOn' in settings && typeof settings.keepWorkoutScreenOn !== 'boolean') return false;
  if ('treadmillSegments' in settings && !validSegments(settings.treadmillSegments)) return false;
  if ('defaultSets' in settings && (!positiveInt(settings.defaultSets) || settings.defaultSets > 100)) return false;
  if ('defaultReps' in settings && !positiveInt(settings.defaultReps)) return false;
  if ('defaultShortOnlyCardioMin' in settings && !positiveInt(settings.defaultShortOnlyCardioMin)) return false;

  if ('routineStyle' in settings && (typeof settings.routineStyle !== 'string' || !Object.hasOwn(ROUTINE_STYLES, settings.routineStyle))) return false;
  if ('customRoutine' in settings || settings.routineStyle === 'custom') {
    const custom = settings.customRoutine;
    if (!object(custom) || !safeKey(custom.cardio)) return false;
    for (const [mode, limit] of Object.entries({standard: 4, short_combo: 2})) {
      const ids = custom[mode];
      if (!Array.isArray(ids) || ids.length < 1 || ids.length > limit ||
          !ids.every(safeKey) || !unique(ids)) return false;
    }
  }

  for (const [id, fields] of Object.entries(settings.machineSettings)) {
    if (!safeKey(id) || !object(fields)) return false;
    for (const [key, value] of Object.entries(fields)) {
      if (!safeKey(key) || !Number.isSafeInteger(value) || value < 0) return false;
    }
  }

  const backup = settings.backup;
  const credential = key => typeof backup[key] === 'string' || (snapshot && !(key in backup));
  return typeof backup.autoBackupEnabled === 'boolean' && typeof backup.pendingSync === 'boolean'
    && credential('appsScriptUrl') && credential('secretToken')
    && ['idle', 'success', 'pending', 'failed'].includes(backup.lastBackupStatus)
    && (backup.lastBackupAt === null || validTime(backup.lastBackupAt));
}

function validItem(item, archived) {
  if (!object(item) || !safeKey(item.equipmentId)
      || !(item.replacedFromId === null || safeKey(item.replacedFromId))
      || !difficulties.includes(item.perceivedDifficulty)) return false;

  if (item.type === 'cardio') {
    if ('treadmillSegments' in item && (item.equipmentId !== TREADMILL_ID ||
        !validSegments(item.treadmillSegments) || segmentMinutes(item.treadmillSegments) !== item.minutes)) return false;
    if ('treadmillTimer' in item && (archived || item.completed || item.equipmentId !== TREADMILL_ID ||
        !validTimer(item.treadmillTimer, item.minutes))) return false;
    return positiveInt(item.minutes) && typeof item.completed === 'boolean' && (!archived || item.completed);
  }
  if (item.type !== 'weight' || !Array.isArray(item.sets) || item.sets.length === 0) return false;
  const numbers = new Set();
  for (const set of item.sets) {
    if (!object(set) || !positiveInt(set.setNumber) || numbers.has(set.setNumber)
        || !nonnegative(set.weightKg) || !positiveInt(set.reps)
        || typeof set.completed !== 'boolean' || (archived && !set.completed)) return false;
    numbers.add(set.setNumber);
  }
  return true;
}

function validSession(session, archived) {
  if (!object(session) || !safeKey(session.id) || !validDate(session.date)
      || !modes.includes(session.mode) || !validTime(session.startedAt)
      || !Array.isArray(session.items) || !session.items.every(item => validItem(item, archived))) return false;
  if ('routineStyle' in session && (typeof session.routineStyle !== 'string' || !Object.hasOwn(ROUTINE_STYLES, session.routineStyle))) return false;
  if ('restEndsAt' in session && !positiveInt(session.restEndsAt)) return false;
  if (archived) return session.status === 'completed' && validTime(session.finishedAt);
  return session.items.length > 0 && validTime(session.lastUpdatedAt);
}

function unique(values) {
  return new Set(values).size === values.length;
}

function validRoot(state, snapshot) {
  if (!object(state) || state.schemaVersion !== 1 || !validSettings(state.userSettings, snapshot)
      || !Array.isArray(state.workoutHistory) || !Array.isArray(state.restDays)
      || !Array.isArray(state.weightLogs)) return false;
  if (state.activeSession !== null && !validSession(state.activeSession, false)) return false;
  if (!state.workoutHistory.every(session => validSession(session, true))
      || !state.restDays.every(validDate) || !unique(state.restDays)) return false;
  const sessionIds = state.workoutHistory.map(session => session.id);
  if (state.activeSession) sessionIds.push(state.activeSession.id);
  if (!unique(sessionIds)) return false;
  return state.weightLogs.every(entry => object(entry) && validDate(entry.date)
    && Number.isFinite(entry.weightKg) && entry.weightKg > 0
    && Number.isSafeInteger(Math.round(entry.weightKg * 10))
    && Math.round(entry.weightKg * 10) / 10 === entry.weightKg && validTime(entry.updatedAt))
    && unique(state.weightLogs.map(entry => entry.date));
}

export function validateState(state) {
  return validRoot(state, false);
}

export function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return createState();
  let state;
  try {
    state = JSON.parse(raw);
  } catch {
    throw new Error('저장된 데이터를 읽을 수 없습니다. 백업 파일을 확인해 주세요.');
  }
  if (!validateState(state)) throw new Error('저장된 데이터 형식을 확인해 주세요.');
  return normalizeTreadmillIds(state);
}

export function saveState(state) {
  if (!validateState(state)) throw new Error('저장할 기록의 형식을 확인해 주세요.');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportSnapshot(state) {
  if (!validateState(state)) throw new Error('백업할 기록의 형식을 확인해 주세요.');
  const snapshot = JSON.parse(JSON.stringify(state));
  delete snapshot.userSettings.backup.appsScriptUrl;
  delete snapshot.userSettings.backup.secretToken;
  snapshot.exportedAt = new Date().toISOString();
  return snapshot;
}

export function normalizeImport(snapshot, currentState = createState()) {
  if (!validRoot(snapshot, true)) throw new Error('v1 백업 파일의 필수 항목이나 기록 형식이 올바르지 않습니다.');
  const state = normalizeTreadmillIds(JSON.parse(JSON.stringify(snapshot)));
  delete state.exportedAt;
  const local = currentState.userSettings.backup;
  state.userSettings.backup = {
    ...createState().userSettings.backup,
    autoBackupEnabled: Boolean(local.autoBackupEnabled && local.appsScriptUrl && local.secretToken),
    appsScriptUrl: local.appsScriptUrl,
    secretToken: local.secretToken
  };
  return state;
}
