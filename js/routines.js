const DAY_MS = 86_400_000;
export const ROUTINE_STYLES = {
  varied: {label: '다양하게', description: '같은 부위도 여러 기구로 번갈아 운동해요.'},
  familiar: {label: '익숙한 기구 위주', description: '자주 기록한 기구를 우선하고, 네 번째 운동마다 한 종목에 변화를 줘요.'},
  custom: {label: '직접 선택', description: '기본·짧은 루틴에 넣을 기구를 직접 고르고 저장해요.'}
};

export function routineStyle(ctx) {
  return ctx.state.userSettings.routineStyle ?? 'varied';
}

export function customEquipment(ctx, cardio) {
  return Object.values(ctx.catalog).filter(item => cardio
    ? item.category === 'cardio' && item.inventoryGroup
    : item.usesEquipmentId || (item.category === 'machine' && item.inventoryGroup && item.inventoryGroup !== '복합 기구'));
}

export function validCustomEquipment(ctx, selections) {
  if (!selections) return false;
  const strengthIds = new Set(customEquipment(ctx, false).map(item => item.id));
  return Object.entries({standard: 4, short_combo: 2}).every(([mode, limit]) => {
    const ids = selections[mode];
    return ids.length > 0 && ids.length <= limit && new Set(ids).size === ids.length &&
      ids.every(id => strengthIds.has(id));
  }) &&
    customEquipment(ctx, true).some(item => item.id === selections.cardio);
}

const familiarGroups = [
  ['lat-pulldown', 'seated-row', 'dumbbell-one-arm-row'],
  ['leg-press', 'leg-extension', 'leg-press-45'],
  ['chest-press', 'plate-chest-press-a', 'plate-chest-press-b', 'pec-deck']
];

function familiarRoutine(ctx, mode, date, base, rotation, day) {
  const previous = ctx.state.workoutHistory.filter(session => session.date < date);
  const frequency = new Map();
  for (const session of previous) {
    for (const id of new Set(session.items.map(item => item.equipmentId))) {
      frequency.set(id, (frequency.get(id) ?? 0) + 1);
    }
  }
  const uses = id => frequency.get(id) ?? 0;
  const cardioPool = [...new Set([base.cardioEquipmentId, ...rotation.map(plan => plan.cardio)])];
  const candidates = base.weightEquipmentIds.map(id => {
    const group = familiarGroups.find(group => group.includes(id)) ?? [];
    return [id, ...group.filter(candidate => candidate !== id && ctx.catalog[candidate])];
  });
  candidates.push(cardioPool);

  const selected = [];
  for (const pool of candidates) {
    let best = null;
    for (const id of pool) {
      if (!selected.includes(id) && (best === null || uses(id) > uses(best))) best = id;
    }
    selected.push(best);
  }

  const completedDays = new Set(previous.filter(session =>
    session.mode === mode && session.routineStyle === 'familiar').map(session => session.date)).size;
  if (completedDays % 4 === 3) {
    const start = Math.floor(completedDays / 4) % selected.length;
    for (let offset = 0; offset < selected.length; offset++) {
      const index = (start + offset) % selected.length;
      const options = candidates[index].filter(id => !selected.includes(id) && (ctx.catalog[id].inventoryGroup || ctx.catalog[id].usesEquipmentId));
      if (!options.length) continue;
      options.sort((a, b) => uses(a) - uses(b));
      const leastUsed = options.filter(id => uses(id) === uses(options[0]));
      selected[index] = leastUsed[((day % leastUsed.length) + leastUsed.length) % leastUsed.length];
      break;
    }
  }

  return { ...base, weightEquipmentIds: selected.slice(0, -1), cardioEquipmentId: selected.at(-1) };
}

export function dailyRoutine(ctx, mode, date = ctx.today()) {
  const base = ctx.modes[mode];
  if (!base) return;

  const style = routineStyle(ctx);
  if (style === 'custom') {
    const selections = ctx.state.userSettings.customRoutine;
    if (!validCustomEquipment(ctx, selections)) return;
    return { ...base, weightEquipmentIds: selections[mode] ?? [], cardioEquipmentId: selections.cardio };
  }

  const rotation = ctx.dailyRotation;
  if (!rotation?.length) return base;

  // Use the local calendar date as a day number so daylight saving changes do not skip a routine.
  const day = Date.parse(date + 'T00:00:00Z') / DAY_MS;
  if (style === 'familiar') return familiarRoutine(ctx, mode, date, base, rotation, day);
  const index = ((day % rotation.length) + rotation.length) % rotation.length;
  const plan = rotation[index];

  return {
    ...base,
    weightEquipmentIds: plan[mode] ?? base.weightEquipmentIds,
    cardioEquipmentId: plan.cardio
  };
}
