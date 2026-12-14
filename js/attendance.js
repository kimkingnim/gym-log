export function restStatusForDays(state, today) {
  const workoutDays = new Set(state.workoutHistory.map(session => session.date));
  const manualRestDays = new Set(state.restDays);
  const recordedDays = [...workoutDays, ...manualRestDays, ...state.weightLogs.map(log => log.date)];
  const firstRecordedDay = recordedDays.reduce((first, day) => day < first ? day : first, today);

  return date => {
    if (workoutDays.has(date) || state.activeSession?.date === date) return null;
    if (manualRestDays.has(date)) return 'manual';
    return date >= firstRecordedDay && date < today ? 'automatic' : null;
  };
}
