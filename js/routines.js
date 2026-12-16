const DAY_MS = 86_400_000;

export function dailyRoutine(ctx, mode, date = ctx.today()) {
  const base = ctx.modes[mode];
  const rotation = ctx.dailyRotation;
  if (!base || !rotation?.length) return base;

  // Use the local calendar date as a day number so daylight saving changes do not skip a routine.
  const day = Date.parse(date + 'T00:00:00Z') / DAY_MS;
  const index = ((day % rotation.length) + rotation.length) % rotation.length;
  const plan = rotation[index];

  return {
    ...base,
    weightEquipmentIds: plan[mode] ?? base.weightEquipmentIds,
    cardioEquipmentId: plan.cardio
  };
}
