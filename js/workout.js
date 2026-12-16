import { TREADMILL_ID, segmentMinutes } from './treadmill.js';
import { handleTreadmill, renderTreadmill, tickTreadmill } from './treadmill-view.js';
import { equipmentArt } from './equipment-art.js';
import { showEquipmentGuide } from './equipment-guide.js';
import { dailyRoutine, routineStyle } from './routines.js';

const DIFFICULTIES = { light: '가벼움', moderate: '적당함', heavy: '무거움' };
const CATEGORIES = { machine: '머신', cardio: '유산소', dumbbell: '덤벨', accessory: '소도구' };
const FOUR_HOURS = 4 * 60 * 60 * 1000;

function equip(ctx, id) {
  return Object.hasOwn(ctx.catalog, id) ? ctx.catalog[id] : { id, name: id, category: '', settingFields: [] };
}

function routineName(ctx, mode) {
  return ctx.modes[mode]?.label || '오늘의 운동';
}

function previousItem(ctx, id) {
  const history = ctx.state.workoutHistory;
  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i].items.findLast(item => item.equipmentId === id &&
      (item.type === 'cardio' ? item.completed : item.sets.some(set => set.completed)));
    if (item) return item;
  }
}

function lastSummary(item) {
  if (!item) return '첫 기록';
  const last = item.type === 'weight' && item.sets.filter(s => s.completed).at(-1);
  const value = last ? `${last.weightKg}kg × ${last.reps}회` : `${item.minutes}분`;
  return value + (DIFFICULTIES[item.perceivedDifficulty] ? ` · ${DIFFICULTIES[item.perceivedDifficulty]}` : '');
}

function cardioDefault(ctx, mode) {
  const settings = ctx.state.userSettings;
  if (mode === 'short_combo') return settings.defaultShortCardioMin;
  if (mode === 'short_cardio') return settings.defaultShortOnlyCardioMin ?? ctx.modes[mode].defaultCardioMinutes;
  return settings.defaultStandardCardioMin;
}

function createItem(ctx, id, mode, replacedFromId = null) {
  const info = equip(ctx, id);
  const previous = previousItem(ctx, id);
  const base = { equipmentId: id, replacedFromId, perceivedDifficulty: null };
  if (info.category === 'cardio') {
    const segments = id === TREADMILL_ID ? ctx.state.userSettings.treadmillSegments : null;
    const minutes = segments ? segmentMinutes(segments) : previous?.minutes ?? cardioDefault(ctx, mode);
    return { ...base, type: 'cardio', minutes, completed: false,
      ...(segments ? {treadmillSegments: structuredClone(segments)} : {}) };
  }
  const saved = previous?.sets?.filter(s => s.completed) ?? [];
  const count = ctx.state.userSettings.defaultSets ?? 3;
  const sets = Array.from({ length: count }, (_, i) => {
    const prior = saved[i] || saved.at(-1);
    return { setNumber: i + 1, weightKg: prior?.weightKg ?? 0, reps: prior?.reps ?? (ctx.state.userSettings.defaultReps ?? 12), completed: false };
  });
  return { ...base, type: 'weight', sets };
}

export function startWorkout(mode, ctx) {
  if (ctx.state.activeSession) {
    if (settleStale(ctx)) return;
    showList(ctx);
    return;
  }
  const date = ctx.today();
  const routine = dailyRoutine(ctx, mode, date);
  if (!routine) return;
  const now = new Date().toISOString();
  const items = [...routine.weightEquipmentIds, routine.cardioEquipmentId].map(id => createItem(ctx, id, mode));
  ctx.state.activeSession = {
    id: `session_${crypto.randomUUID()}`, date, mode, routineStyle: routineStyle(ctx),
    startedAt: now, lastUpdatedAt: now, items
  };
  ctx.save();
  showList(ctx);
}

function showList(ctx) {
  ctx.ui.workoutView = 'list';
  ctx.ui.workoutIndex = null;
  ctx.go('workout');
}

function touch(ctx) {
  ctx.state.activeSession.lastUpdatedAt = new Date().toISOString();
  ctx.save();
  ctx.render();
}

function completedItems(items) {
  return items.flatMap(item => {
    if (item.type === 'cardio') {
      if (!item.completed) return [];
      const { treadmillTimer, ...record } = item;
      return [record];
    }
    const sets = item.sets.filter(set => set.completed);
    return sets.length ? [{ ...item, sets }] : [];
  });
}

function countEntries(items) {
  return items.reduce((count, item) => count + (item.type === 'weight' ? item.sets.filter(s => s.completed).length : Number(item.completed)), 0);
}

function isDone(item) {
  return item.type === 'weight' ? item.sets.every(s => s.completed) : item.completed;
}

function progressLabel(item) {
  if (isDone(item)) return '완료';
  const count = item.type === 'weight' ? item.sets.filter(s => s.completed).length : 0;
  return count ? `${count}/${item.sets.length}세트` : '미시작';
}

function isStale(ctx) {
  const session = ctx.state.activeSession;
  return session && (session.date !== ctx.today() || Date.now() - Date.parse(session.lastUpdatedAt) >= FOUR_HOURS);
}

export function settleStale(ctx) {
  if (!isStale(ctx)) return false;
  if (document.querySelector('dialog[open] [data-action="wk-stale-finish"]')) return true;
  const hasData = countEntries(ctx.state.activeSession.items) > 0;
  ctx.modal('지난 운동을 마감할까요?', `
    <p class="wk-dialog-note">날짜가 바뀌었거나 마지막 기록 후 4시간이 지났어요. ${hasData ? '완료한 세트와 유산소를 운동한 날짜에 저장해요.' : '완료한 세트와 유산소가 없어 세션을 비울 수 있어요.'}</p>
    <button class="button primary wk-full" data-action="wk-stale-finish">${hasData ? '완료한 기록 저장하고 닫기' : '미완료 기록 비우기'}</button>`, { locked: true });
  return true;
}

function finish(ctx, stale = false) {
  const session = ctx.state.activeSession;
  if (!session) return;
  const items = completedItems(session.items);
  if (items.length) {
    const entry = {
      id: session.id, date: session.date, mode: session.mode, startedAt: session.startedAt,
      finishedAt: stale ? session.lastUpdatedAt : new Date().toISOString(), status: 'completed', items
    };
    if (session.routineStyle) entry.routineStyle = session.routineStyle;
    ctx.state.workoutHistory.push(entry);
    ctx.state.restDays = ctx.state.restDays.filter(date => date !== session.date);
    ctx.ui.summaryId = entry.id;
  }
  ctx.state.activeSession = null;
  ctx.save();
  ctx.closeModal();
  ctx.ui.workoutView = items.length && !stale ? 'summary' : 'list';
  ctx.go(items.length && !stale ? 'workout' : 'today');
  if (items.length) {
    if (stale) ctx.toast('완료한 운동을 저장했어요.');
    ctx.autoBackup();
  } else {
    ctx.toast('진행 중인 운동을 비웠어요.');
  }
}

function backButton(ctx, action, title) {
  return `<button class="wk-back" data-action="${action}">${ctx.icon('arrow-left', 16)} ${title}</button>`;
}

function remainingTime(session) {
  return Math.max(0, Math.ceil((session.restEndsAt - Date.now()) / 1000));
}

function renderTimer(ctx) {
  const session = ctx.state.activeSession;
  if (!session.restEndsAt) return '';
  return `<aside class="wk-timer" aria-label="쉬는 시간">
    <div class="wk-timer-label">${ctx.icon('timer', 19)} 쉬는 시간 <strong><span data-wk-seconds>${remainingTime(session)}</span>초</strong></div>
    <div class="wk-timer-controls">
      <button data-action="wk-timer" data-delta="-15" aria-label="쉬는 시간 15초 줄이기">−15초</button>
      <button data-action="wk-timer" data-delta="15" aria-label="쉬는 시간 15초 늘리기">+15초</button>
      <button data-action="wk-skip">건너뛰기</button>
    </div></aside>`;
}

export function tickWorkout(ctx) {
  const session = ctx.state.activeSession;
  if (!session) return;
  if (ctx.ui.workoutView === 'detail') tickTreadmill(ctx, session.items[ctx.ui.workoutIndex]);
  if (!session.restEndsAt) return;
  const remaining = remainingTime(session);
  if (!remaining) {
    delete session.restEndsAt;
    ctx.save();
    document.querySelector('.wk-timer')?.remove();
    navigator.vibrate?.(180);
    ctx.toast('쉬는 시간이 끝났어요.');
    return;
  }
  const target = document.querySelector('[data-wk-seconds]');
  if (target) target.textContent = String(remaining);
}

function renderList(ctx) {
  const session = ctx.state.activeSession;
  const total = session.items.length;
  const done = session.items.filter(isDone).length;
  const hasData = countEntries(session.items) > 0;
  return `<div class="wk-page">
    ${backButton(ctx, 'wk-home', '오늘로 돌아가기')}
    <header class="wk-head"><div class="eyebrow">${ctx.esc(routineName(ctx, session.mode))}</div><h1 class="page-heading">오늘의 운동</h1><p class="muted">비어 있는 기구부터 시작하세요.</p><p class="wk-screen-status" data-screen-wake-status hidden></p></header>
    <section class="panel wk-progress"><div><strong>운동 진행도</strong><b>${done}<small> / ${total}개</small></b></div>
      <progress value="${done}" max="${total}" aria-label="완료한 운동"></progress></section>
    ${renderTimer(ctx)}
    <div class="wk-items">${session.items.map((item, index) => {
      const info = equip(ctx, item.equipmentId);
      const prior = previousItem(ctx, item.equipmentId);
      const hasProgress = item.type === 'weight' && item.sets.some(s => s.completed);
      return `<button class="wk-item panel" data-action="wk-open" data-index="${index}">
        <span class="equipment-thumb">${equipmentArt(info.id) || ctx.icon('dumbbell',22)}</span>
        <span class="wk-item-copy"><strong>${ctx.esc(info.name)}</strong><small>${prior ? '지난번 ' + lastSummary(prior) : item.type === 'weight' ? `웨이트 · ${item.sets.length}세트` : `유산소 · ${item.minutes}분`}</small></span>
        <span class="wk-status ${isDone(item) ? 'is-done' : hasProgress ? 'is-started' : ''}">${progressLabel(item)}</span>${ctx.icon('chevron-right', 16)}
      </button>`;
    }).join('')}</div>
    <div class="wk-foot"><button class="button ${hasData ? 'primary' : 'secondary'} wk-full" data-action="wk-finish">${hasData ? '지금까지 한 것만 저장하고 마치기' : '운동 취소'}</button></div>
  </div>`;
}

function stepper(ctx, value, options) {
  const { action, label, field, index, unit = '', min = 0, step = 1, display } = options;
  const attributes = `data-action="${action}" data-field="${ctx.esc(field)}"${index == null ? '' : ` data-set="${index}"`}`;
  return `<span class="wk-stepper">
    <button ${attributes} data-direction="-1" aria-label="${ctx.esc(label)} 줄이기" ${value <= min ? 'disabled' : ''}>${ctx.icon('minus', 15)}</button>
    <span>${display ?? value}<small>${unit}</small></span>
    <button ${attributes} data-direction="1" aria-label="${ctx.esc(label)} ${step !== 1 ? `${step}${unit} ` : ''}늘리기">${ctx.icon('plus', 15)}</button>
  </span>`;
}

function renderGuide(ctx, info) {
  const lines = info.summary3Lines || {};
  return `<section class="panel wk-guide">
    <button class="wk-guide-open" data-action="wk-posture">
      <span class="equipment-thumb">${equipmentArt(info.id)}</span>
      <span><strong>${ctx.esc(lines.target || '기구 안내')}</strong><small>그림과 사용법 보기 ${ctx.icon('chevron-right', 15)}</small></span>
    </button>
    <dl class="wk-guide-lines">${[['세팅', 'setup'], ['자세', 'form']].map(([label, key]) => `<div><dt>${label}</dt><dd>${ctx.esc(lines[key] || '확인 필요')}</dd></div>`).join('')}</dl>
  </section>`;
}

function renderMachineSettings(ctx, info) {
  const fields = info.settingFields || [];
  if (!fields.length) return '';
  const values = ctx.state.userSettings.machineSettings[info.id] || {};
  return `<section class="panel wk-settings"><h2 class="section-title">내 세팅 번호</h2>
    ${fields.map(({key, label}) => `<div class="wk-setting-row"><span>${ctx.esc(label)}</span>${stepper(ctx, values[key] ?? 0, {action: 'wk-setting', field: key, label, display: values[key] ?? '–'})}</div>`).join('')}
  </section>`;
}

function weightStep(ctx, info) {
  if (info.category === 'dumbbell') return info.weightStepKg || 1;
  return ctx.ui.workoutFine ? info.fineWeightStepKg || 2.5 : info.weightStepKg || 5;
}

function renderSets(ctx, item, info) {
  const name = '세트 기록';
  const step = weightStep(ctx, info);
  return `<section class="panel wk-sets">
    <div class="wk-section-top"><h2 class="section-title">${name}</h2>
    ${info.category === 'machine' ? `<div class="wk-segment" aria-label="무게 증감 단위">${[false, true].map(fine => {
      const selected = Boolean(ctx.ui.workoutFine) === fine;
      const unit = fine ? info.fineWeightStepKg || 2.5 : info.weightStepKg || 5;
      return `<button data-action="wk-step" data-fine="${fine}" aria-pressed="${selected}">${unit}kg</button>`;
    }).join('')}</div>` : ''}</div>
    <div class="wk-set-head wk-set-grid" aria-hidden="true"><span>세트</span><span>무게</span><span>횟수</span><span>완료</span></div>
    ${item.sets.map((set, i) => `<div class="wk-set wk-set-grid ${set.completed ? 'is-complete' : ''}">
      <button class="wk-set-number" data-action="wk-edit-set" data-set="${i}" aria-label="${set.setNumber}세트 수정">${set.setNumber}</button>
      ${stepper(ctx, set.weightKg, {action:'wk-value', field:'weightKg', index:i, label:`${set.setNumber}세트 무게`, unit:'kg', step})}
      ${stepper(ctx, set.reps, {action:'wk-value', field:'reps', index:i, label:`${set.setNumber}세트 횟수`, unit:'회', min:1})}
      <button class="wk-check" data-action="wk-complete" data-set="${i}" aria-label="${set.setNumber}세트 완료" aria-pressed="${set.completed}">${ctx.icon('check', 17)}</button>
    </div>`).join('')}
    <button class="wk-add" data-action="wk-add">${ctx.icon('plus', 16)} 세트 추가</button></section>`;
}

function renderCardio(ctx, item) {
  const timeControls = (timerActive = false) => `<div class="wk-cardio-time">
    <button class="button secondary" data-action="wk-minutes" data-direction="-1" ${timerActive || item.minutes <= 1 ? 'disabled' : ''}>−5분</button>
    <strong>${item.minutes}<small>분</small></strong>
    <button class="button secondary" data-action="wk-minutes" data-direction="1" ${timerActive ? 'disabled' : ''}>+5분</button>
  </div>`;
  const done = `<button class="button ${item.completed ? 'secondary' : 'primary'} wk-full" data-action="wk-cardio-done" aria-pressed="${item.completed}">${ctx.icon('check', 17)} ${item.completed ? '유산소 완료됨' : '유산소 완료'}</button>`;
  if (item.equipmentId === TREADMILL_ID) return renderTreadmill(ctx, item, timeControls, done);
  return `<section class="panel wk-cardio"><h2 class="section-title">유산소 시간</h2>${timeControls()}${done}</section>`;
}

function renderDetail(ctx) {
  const session = ctx.state.activeSession;
  const item = session.items[ctx.ui.workoutIndex];
  if (!item) return renderList(ctx);
  const info = equip(ctx, item.equipmentId);
  const previous = previousItem(ctx, info.id);
  return `<div class="wk-page">
    ${backButton(ctx, 'wk-list', '운동 목록')}
    <header class="wk-head">
      <div class="wk-detail-meta"><span>${CATEGORIES[info.category] || '장비'}</span> ${info.id === TREADMILL_ID ? '' : ctx.esc(info.manufacturer || '제조사 확인 필요')}</div>
      <h1 class="page-heading">${ctx.esc(info.name)}</h1>
      <p class="wk-screen-status" data-screen-wake-status hidden></p>
      ${previous ? `<p class="muted">지난번 · ${lastSummary(previous)}</p>` : ''}
      ${session.routineStyle !== 'custom' && info.alternativeIds?.length ? `<button class="wk-link" data-action="wk-replace">${ctx.icon('repeat', 15)} 다른 ${item.type === 'cardio' ? '유산소' : '기구'}로 바꾸기</button>` : ''}
    </header>
    ${renderGuide(ctx, info)}${renderMachineSettings(ctx, info)}
    ${item.type === 'weight' ? `<details class="wk-beginner panel"><summary>첫 무게 찾기 가이드</summary><p>${ctx.esc(info.beginnerWeightGuide || '이 기구의 시작 방법은 현장 안내를 확인하세요.')}</p></details>` : ''}
    ${item.type === 'weight' ? renderSets(ctx, item, info) : renderCardio(ctx, item)}
    ${item.type === 'weight' ? renderTimer(ctx) : ''}
    <section class="panel wk-difficulty"><h2 class="section-title">체감 난이도</h2>
    <div>${Object.entries(DIFFICULTIES).map(([value, label]) => `<button class="button secondary" data-action="wk-difficulty" data-value="${value}" aria-pressed="${item.perceivedDifficulty === value}" ${countEntries([item]) === 0 ? 'disabled' : ''}>${label}</button>`).join('')}</div></section>
  </div>`;
}

function renderSummary(ctx) {
  const entry = ctx.state.workoutHistory.find(s => s.id === ctx.ui.summaryId);
  if (!entry) return '';
  const weights = entry.items.filter(i => i.type === 'weight');
  const setCount = weights.reduce((total, i) => total + i.sets.length, 0);
  const minutes = entry.items.reduce((total, i) => total + (i.minutes || 0), 0);
  const backup = ctx.state.userSettings.backup;
  const label = backup.lastBackupStatus === 'pending' ? '백업 중' : backup.pendingSync || backup.lastBackupStatus === 'failed' ? '백업 실패' : !backup.autoBackupEnabled ? '자동 백업 꺼짐' : backup.lastBackupStatus === 'success' ? '백업 완료' : '백업 대기';
  return `<div class="wk-page wk-summary">
    <span class="wk-success-icon">${ctx.icon('check', 32)}</span>
    <header class="wk-head"><div class="eyebrow">${ctx.esc(routineName(ctx, entry.mode))}</div><h1 class="page-heading">운동을 기록했어요</h1><p class="muted">${ctx.esc(entry.date.replaceAll('-', '. '))}</p></header>
    <section class="panel wk-stats">${[['웨이트 기구', weights.length, '개'], ['완료 세트', setCount, '세트'], ['유산소', minutes, '분']].map(([label, value, unit]) => `<div><span>${label}</span><strong>${value}<small>${unit}</small></strong></div>`).join('')}</section>
    <div class="panel wk-review">${entry.items.map(item => `<div><strong>${ctx.esc(equip(ctx, item.equipmentId).name)}</strong><span>${item.type === 'cardio' ? item.minutes + '분' : item.sets.length + '세트'}${item.perceivedDifficulty ? ' · ' + DIFFICULTIES[item.perceivedDifficulty] : ''}</span></div>`).join('')}</div>
    <div class="panel wk-backup"><div><strong>Google Drive</strong><p class="muted">${label}</p></div>${backup.pendingSync && backup.lastBackupStatus !== 'pending' ? '<button class="button secondary" data-action="backup-retry">다시 보내기</button>' : ''}</div>
    <div class="wk-summary-actions"><button class="button secondary" data-action="wk-records">기록 보기</button><button class="button primary" data-action="wk-home">오늘로 돌아가기</button></div>
    </div>`;
}

export function renderWorkout(ctx) {
  if (ctx.ui.workoutView === 'summary' && !ctx.state.activeSession) return renderSummary(ctx);
  if (!ctx.state.activeSession) return '<button class="button primary" data-action="wk-home">오늘로 돌아가기</button>';
  return ctx.ui.workoutView === 'detail' ? renderDetail(ctx) : renderList(ctx);
}

function replaceItem(ctx, index, nextId) {
  const session = ctx.state.activeSession;
  const current = session.items[index];
  const info = equip(ctx, current.equipmentId);
  if (!info.alternativeIds?.includes(nextId) || !Object.hasOwn(ctx.catalog, nextId)) return;
  const next = createItem(ctx, nextId, session.mode, current.equipmentId);
  const saved = completedItems([current]);
  session.items.splice(index, 1, ...saved, next);
  ctx.ui.workoutIndex = index + saved.length;
  ctx.ui.workoutFine = false;
  ctx.closeModal();
  touch(ctx);
}

function handleSessionAction(action, el, ctx) {
  const session = ctx.state.activeSession;
  if (action === 'wk-list') { showList(ctx); return; }
  if (action === 'wk-finish') {
    if (countEntries(session.items)) { finish(ctx); return; }
    ctx.modal('운동을 취소할까요?', '<p class="wk-dialog-note">아직 완료한 세트나 유산소가 없어요. 운동을 취소하면 오늘의 운동 목록이 닫혀요.</p><button class="button danger wk-full" data-action="wk-discard">운동 취소하기</button>');
    return;
  }
  if (action === 'wk-discard') { finish(ctx); return; }
  if (action === 'wk-open') {
    ctx.ui.workoutIndex = Number(el.dataset.index);
    ctx.ui.workoutView = 'detail';
    ctx.ui.workoutFine = false;
    ctx.go('workout');
    return;
  }
  if (action === 'wk-skip' || action === 'wk-timer') {
    if (action === 'wk-skip') delete session.restEndsAt;
    else session.restEndsAt = Math.max(Date.now(), session.restEndsAt + Number(el.dataset.delta) * 1000);
    touch(ctx);
    tickWorkout(ctx);
    return;
  }
  const index = ctx.ui.workoutIndex;
  const item = session.items[index];
  if (!item) return;
  const info = equip(ctx, item.equipmentId);
  if (item.equipmentId === TREADMILL_ID && action.startsWith('wk-tm-')) {
    if (handleTreadmill(action, el, ctx, item)) touch(ctx);
    return;
  }
  const set = item.sets?.[Number(el.dataset.set)];
  const field = el.dataset.field;
  const direction = Number(el.dataset.direction);
  switch (action) {
    case 'wk-posture': showEquipmentGuide(ctx, info); return;
    case 'wk-replace':
      if (session.routineStyle === 'custom') return;
      ctx.modal(`다른 ${item.type === 'cardio' ? '유산소' : '기구'}로 바꾸기`, `
        ${countEntries([item]) ? '<p class="wk-dialog-note">이미 완료한 기록은 목록에 보관해요.</p>' : ''}
        <div class="wk-replacements">${info.alternativeIds.filter(id => Object.hasOwn(ctx.catalog, id)).map(id => `<button class="button secondary" data-action="wk-use" data-id="${ctx.esc(id)}"><span class="equipment-thumb">${equipmentArt(id)}</span>${ctx.esc(equip(ctx, id).name)} ${ctx.icon('chevron-right', 16)}</button>`).join('')}</div>`);
      return;
    case 'wk-use':
      if (session.routineStyle !== 'custom') replaceItem(ctx, index, el.dataset.id);
      return;
    case 'wk-setting': {
      if (!info.settingFields.some(f => f.key === field)) return;
      const settings = ctx.state.userSettings.machineSettings;
      const values = settings[info.id] ||= {};
      values[field] = Math.max(0, (values[field] ?? 0) + direction);
      break;
    }
    case 'wk-step': ctx.ui.workoutFine = el.dataset.fine === 'true'; ctx.render(); return;
    case 'wk-add': {
      const last = item.sets.at(-1);
      item.sets.push({ setNumber: Math.max(...item.sets.map(set => set.setNumber)) + 1, weightKg: last?.weightKg ?? 0, reps: last?.reps ?? 12, completed: false });
      break;
    }
    case 'wk-value':
      if (!set) return;
      if (field === 'weightKg') set.weightKg = Math.max(0, Math.round((set.weightKg + direction * weightStep(ctx, info)) * 100) / 100);
      else if (field === 'reps') set.reps = Math.max(1, set.reps + direction);
      break;
    case 'wk-edit-set':
      if (!set) return;
      ctx.modal(`${set.setNumber}세트 수정`, `<form id="wk-edit-form" class="wk-edit-form"><label>무게 (kg)<input name="weightKg" type="number" min="0" step="any" value="${set.weightKg}" required></label><label>횟수<input name="reps" type="number" min="1" step="1" value="${set.reps}" required></label><button type="button" class="button primary" data-action="wk-save-set" data-set="${el.dataset.set}">수정 저장</button></form>`);
      document.querySelector('#wk-edit-form')?.addEventListener('submit', e => { e.preventDefault(); e.target.querySelector('[data-action="wk-save-set"]').click(); }, {once:true});
      return;
    case 'wk-save-set': {
      const form = document.querySelector('#wk-edit-form');
      if (!set || !form?.reportValidity()) return;
      set.weightKg = form.elements.weightKg.valueAsNumber;
      set.reps = form.elements.reps.valueAsNumber;
      ctx.closeModal();
      break;
    }
    case 'wk-complete':
      if (!set) return;
      set.completed = !set.completed;
      if (set.completed && ctx.state.userSettings.defaultRestSeconds > 0) {
        session.restEndsAt = Date.now() + ctx.state.userSettings.defaultRestSeconds * 1000;
      }
      break;
    case 'wk-minutes':
      item.minutes = Math.max(1, item.minutes + direction * 5);
      delete item.treadmillTimer;
      break;
    case 'wk-cardio-done':
      item.completed = !item.completed;
      delete item.treadmillTimer;
      break;
    case 'wk-difficulty':
      if (!Object.hasOwn(DIFFICULTIES, el.dataset.value) || !countEntries([item])) return;
      item.perceivedDifficulty = el.dataset.value;
      ctx.ui.workoutView = 'list';
      ctx.ui.workoutIndex = null;
      session.lastUpdatedAt = new Date().toISOString();
      ctx.save();
      ctx.go('workout');
      return;
    default: return;
  }
  touch(ctx);
}

export function handleWorkout(action, el, ctx) {
  if (!action.startsWith('wk-')) return false;
  if (action === 'wk-stale-finish') { if (isStale(ctx)) finish(ctx, true); return true; }
  if (settleStale(ctx)) return true;
  if (action === 'wk-home') ctx.go('today');
  else if (action === 'wk-records') ctx.go('records');
  else if (ctx.state.activeSession) handleSessionAction(action, el, ctx);
  return true;
}
