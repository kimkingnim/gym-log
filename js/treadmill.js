export const TREADMILL_ID = 'treadmill';
const legacyIds = ['treadmill-m990t', 'treadmill-lt7xl'];
const minuteMs = 60_000;

export function normalizeTreadmillIds(state) {
  const custom = state.userSettings.customRoutine;
  if (custom && legacyIds.includes(custom.cardio)) custom.cardio = TREADMILL_ID;
  const sessions = state.activeSession
    ? [...state.workoutHistory, state.activeSession] : state.workoutHistory;
  for (const session of sessions) {
    for (const item of session.items) {
      if (legacyIds.includes(item.equipmentId)) item.equipmentId = TREADMILL_ID;
      if (legacyIds.includes(item.replacedFromId)) item.replacedFromId = TREADMILL_ID;
    }
  }
  return state;
}

export function segmentMinutes(segments) {
  return segments.reduce((total, segment) => total + segment.minutes, 0);
}

export function validSegments(segments) {
  return Array.isArray(segments) && segments.length > 0 && segments.every(segment =>
    segment && Number.isSafeInteger(segment.minutes) && segment.minutes > 0 &&
    Number.isFinite(segment.speed) && segment.speed > 0 && Number.isFinite(segment.incline) &&
    ['%', '°'].includes(segment.inclineUnit)
  ) && Number.isSafeInteger(segmentMinutes(segments) * minuteMs);
}

export function validTimer(timer, minutes) {
  return timer && Number.isSafeInteger(timer.elapsedMs) && timer.elapsedMs >= 0 &&
    timer.elapsedMs <= minutes * minuteMs &&
    (timer.startedAt === null || (Number.isSafeInteger(timer.startedAt) && timer.startedAt > 0));
}

export function timerPosition(item, now = Date.now()) {
  const timer = item.treadmillTimer;
  const totalMs = item.minutes * minuteMs;
  const elapsedMs = Math.min(totalMs, timer
    ? timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt))
    : 0);
  let stopMs = totalMs;
  let index = 0;
  if (item.treadmillSegments) {
    stopMs = 0;
    for (const segment of item.treadmillSegments) {
      stopMs += segment.minutes * minuteMs;
      if (elapsedMs < stopMs) break;
      index++;
    }
  }
  return {
    elapsedMs, index,
    remainingSeconds: Math.ceil((stopMs - elapsedMs) / 1000),
    status: elapsedMs === totalMs ? 'finished' : !timer ? 'ready'
      : timer.startedAt === null ? 'paused' : 'running'
  };
}
