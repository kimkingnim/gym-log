import { TREADMILL_ID, segmentMinutes } from './treadmill.js';
import { equipmentArt } from './equipment-art.js';
import { showEquipmentGuide } from './equipment-guide.js';
import { dailyRoutine, routineStyle } from './routines.js';
import { renderRoutineStyle, editCustomRoutine, changeRoutineArea, updateRoutineThumbnail, handleRoutineSettings } from './routine-settings.js';
import { restStatusForDays } from './attendance.js';
import { syncWorkoutScreen } from './workout-screen.js';
import { loadState, saveState, esc, today, STORAGE_KEY } from './store.js';
import { icon } from './icons.js';
import { renderWorkout, handleWorkout, tickWorkout, startWorkout, settleStale } from './workout.js';
import { renderRecords, handleRecords } from './records.js';
import { renderSettings, handleSettings, handleImport, autoBackup, retryBackup } from './settings.js';

const main = document.getElementById('main');
const sheet = document.getElementById('sheet');
const tabs = [['today','home','오늘'], ['records','records','기록'], ['settings','settings','설정']];
const ctx = { ui: { page: 'today' }, icon, esc, today, modal, closeModal, toast, render, go,
  autoBackup: () => autoBackup(ctx), retryBackup: () => retryBackup(ctx) };
let locked = false;
let persisted = null;
let toastTimer;
let currentDay = today();

function modal(title, html, options = {}) {
  locked = Boolean(options.locked);
  document.getElementById('sheet-title').textContent = title;
  document.getElementById('sheet-content').innerHTML = html;
  document.getElementById('sheet-close').hidden = locked;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function closeModal() {
  sheet.querySelector('.guide-overlay[open]')?.close();
  if (sheet.open) sheet.close();
  locked = false;
}
function toast(message) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('visible'), 3500);
}
function go(page) {
  closeModal();
  ctx.ui.page = page;
  render();
  window.scrollTo(0,0);
}
function brand() { return `<div class="brand"><span class="brand-symbol"><img src="./assets/icon-192.png" alt="" width="40" height="40"></span><span>운동일지</span></div>`; }
function navButtons(selected) { return tabs.map(([id,ic,label]) => `<button type="button" data-action="nav" data-page="${id}" ${id === selected ? 'aria-current="page"' : ''}>${icon(ic,21)}<span>${label}</span></button>`).join(''); }
function renderShell() {
  const selected = ctx.ui.page === 'workout' ? 'today' : ctx.ui.page;
  document.getElementById('rail').innerHTML = `${brand()}<nav class="side-nav" aria-label="주요 메뉴">${navButtons(selected)}</nav><div class="rail-foot"><span class="rail-device">${icon('phone',19)}</span><div><strong>내 기기 저장소</strong><span class="local-status"><i></i>로컬 기록 사용 중</span></div></div>`;
  document.getElementById('mobile-mast').innerHTML = `${brand()}<span class="mobile-local"><i></i>로컬 저장</span>`;
  document.getElementById('tabbar').innerHTML = navButtons(selected);
  document.title = `${ctx.ui.page === 'workout' ? '운동 진행' : tabs.find(t=>t[0]===selected)?.[2] || '오늘'} · 운동일지`;
}
const localDate = date => new Date(date + 'T12:00:00');
const dateText = (date,options) => localDate(date).toLocaleDateString('ko-KR',options);
function savedTreadmillSegments(routine) {
  return routine?.cardioEquipmentId === TREADMILL_ID ? ctx.state.userSettings.treadmillSegments : undefined;
}
function cardioTarget(mode, routine) {
  const settings = ctx.state.userSettings;
  const segments = savedTreadmillSegments(routine);
  if (segments) return segmentMinutes(segments);
  if (mode === 'short_cardio') return settings.defaultShortOnlyCardioMin ?? 20;
  if (mode === 'short_combo') return settings.defaultShortCardioMin;
  return settings.defaultStandardCardioMin;
}
function previewMode(mode) {
  const date = ctx.today();
  const routine = dailyRoutine(ctx, mode, date);
  if (!routine) { editCustomRoutine(ctx); return; }
  const savedSegments = savedTreadmillSegments(routine);
  const cardioNote = savedSegments
    ? `런닝머신 ${savedSegments.length}구간 · 총 ${segmentMinutes(savedSegments)}분`
    : `유산소 기본 목표 ${cardioTarget(mode, routine)}분 · 지난 기록이 있으면 자동 채움`;
  const items = [...routine.weightEquipmentIds, routine.cardioEquipmentId];
  const list = items.map(id => `<li><button type="button" class="preview-equipment" data-action="equipment-view" data-id="${esc(id)}"><span class="equipment-thumb">${equipmentArt(id)}</span><strong>${esc(ctx.catalog[id]?.name || id)}</strong><small>${id === routine.cardioEquipmentId ? '유산소' : '웨이트'}</small>${icon('chevron-right',15)}</button></li>`).join('');
  const description = mode === 'short_cardio' ? '유산소만 진행하는 루틴이에요.' : '헬스장에서 비어 있는 기구부터 시작하세요.';
  modal(routine.label, `<p class="modal-lead">${description}</p><p class="preview-hint">기구를 누르면 그림과 사용법을 볼 수 있어요.</p><ul class="preview-list">${list}</ul><p class="preview-note">${icon('clock',16)} ${cardioNote}</p><button class="button primary full" data-action="start" data-mode="${mode}" data-routine-date="${date}">${icon('dumbbell',19)}운동 시작</button>`);
}
function selectShort() {
  const shortCombo = dailyRoutine(ctx, 'short_combo');
  const shortCardio = dailyRoutine(ctx, 'short_cardio');
  if (!shortCombo || !shortCardio) { editCustomRoutine(ctx); return; }
  const weights = shortCombo.weightEquipmentIds.map(id => esc(ctx.catalog[id].name)).join(' · ');
  const cardio = esc(ctx.catalog[shortCardio.cardioEquipmentId].name);
  modal('짧게 20분', `<p class="modal-lead">오늘 할 운동 구성을 선택하세요.</p><div class="short-choices"><button data-action="preview" data-mode="short_combo"><span class="choice-icon">${icon('dumbbell',23)}</span><span><strong>기구 ${shortCombo.weightEquipmentIds.length}개 + 짧은 유산소</strong><small>${weights}</small></span>${icon('chevron-right',17)}</button><button data-action="preview" data-mode="short_cardio"><span class="choice-icon">${icon('shoe',24)}</span><span><strong>유산소만 ${cardioTarget('short_cardio', shortCardio)}분</strong><small>${cardio}</small></span>${icon('chevron-right',17)}</button></div>`);
}
function weekCard() {
  const now = localDate(today());
  const mon = new Date(now);
  mon.setDate(mon.getDate() - (mon.getDay()+6)%7);
  const days = Array.from({length:7},(_,i)=>{const d = new Date(mon); d.setDate(mon.getDate()+i);return today(d)});
  const workouts = ctx.state.workoutHistory.filter(s=>days.includes(s.date));
  const standard = workouts.filter(s=>s.mode === 'standard').length;
  const short = workouts.length - standard;
  const restStatus = restStatusForDays(ctx.state, today());
  const rest = days.filter(date => restStatus(date)).length;
  const strip = days.map((date,i) => {
    const entries = workouts.filter(s=>s.date === date);
    const state = entries.length ? (entries.some(s=>s.mode === 'standard') ? 'standard' : 'short') : restStatus(date) ? 'rest' : '';
    const label = state ? {standard:'기본 운동', short:'짧은 운동', rest:'휴식'}[state] : '기록 없음';
    return `<div class="week-day ${state} ${date === today() ? 'current' : ''}" aria-label="${date}, ${label}"><span>${'월화수목금토일'[i]}</span><b>${state && state!=='rest' ? icon('check',16) : +date.slice(-2)}</b></div>`;
  }).join('');
  return `<article class="panel activity-panel"><div class="metric-head"><span class="metric-icon">${icon('calendar',20)}</span><h3>이번 주 출석</h3><span class="week-range">${+days[0].slice(5,7)}.${+days[0].slice(-2)} – ${+days[6].slice(5,7)}.${+days[6].slice(-2)}</span></div><div class="week-strip">${strip}</div><div class="legend"><span><i class="dot-standard"></i>기본 <b>${standard}</b>회</span><span><i class="dot-short"></i>짧게 <b>${short}</b>회</span><span><i class="dot-rest"></i>휴식 <b>${rest}</b>일</span></div></article>`;
}
function weightSummary() {
  const weights = [...ctx.state.weightLogs].sort((a,b)=>b.date.localeCompare(a.date));
  const recent = weights[0];
  const delta = recent && weights[1] ? Math.round((recent.weightKg - weights[1].weightKg)*10)/10 : null;
  return {recent, delta};
}
function weightCard() {
  const {recent, delta} = weightSummary();
  const info = delta !== null ? `직전 대비 ${delta>0?'+':''}${delta.toFixed(1)} kg` : recent ? '첫 번째 체중 기록' : '첫 체중을 기록해 보세요.';
  return `<article class="panel activity-panel weight-panel"><div class="metric-head"><span class="metric-icon scale-icon">${icon('scale',20)}</span><h3>최근 체중</h3>${recent?`<span class="week-range">${dateText(recent.date,{month:'short',day:'numeric'})}</span>`:''}</div><div class="weight-body"><div><div class="weight-value">${recent ? recent.weightKg.toFixed(1) : '—'} <small>kg</small></div><p>${info}</p></div><button class="weight-link" data-action="nav" data-page="records">${icon('plus',16)}체중 기록</button></div></article>`;
}
function homePage() {
  const rest = ctx.state.restDays.includes(today());
  const standard = dailyRoutine(ctx, 'standard');
  const shortCombo = dailyRoutine(ctx, 'short_combo');
  const shortCardio = dailyRoutine(ctx, 'short_cardio');
  const normalMinutes = cardioTarget('standard', standard);
  const shortMinutes = cardioTarget('short_combo', shortCombo);
  const ongoing = Boolean(ctx.state.activeSession);
  const standardCountLabel = standard?.weightEquipmentIds.length ?? 4;
  const shortCountLabel = shortCombo?.weightEquipmentIds.length ?? 2;
  const primaryLabel = routineStyle(ctx) === 'custom' ? '내 기구로 운동' : '오늘의 전신 루틴';
  const {recent, delta} = weightSummary();
  const monday = localDate(today());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const weekStart = today(monday);
  const sessions = ctx.state.workoutHistory.filter(entry => entry.date >= weekStart && entry.date <= today());
  const standardCount = sessions.filter(entry => entry.mode === 'standard').length;
  const summary = [
    recent ? `최근 ${recent.weightKg.toFixed(1)} kg${delta === null ? '' : ` (직전 대비 ${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg)`}` : '',
    sessions.length ? `이번 주 기본 ${standardCount}회 · 짧게 ${sessions.length - standardCount}회` : ''
  ].filter(Boolean).join(' · ') || '오늘의 컨디션에 맞는 운동을 골라보세요.';

  return `<div class="home"><header class="dashboard-header"><div><div class="date-line">${icon('calendar',15)} ${dateText(today(),{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</div><h1>오늘의 운동</h1><p>${summary}</p></div><div class="header-calendar" aria-hidden="true"><span>${localDate(today()).toLocaleDateString('en-US',{month:'short'}).toUpperCase()}</span><b>${+today().slice(-2)}</b></div></header>
    ${ongoing ? `<button class="resume-banner" data-action="resume">${icon('activity')}진행 중인 운동으로 돌아가기 ${icon('arrow-right',18)}</button>` : ''}
    ${ctx.state.userSettings.backup.pendingSync ? `<button class="resume-banner sync-banner" data-action="sync-pending">${icon('cloud')}백업 다시 보내기 ${icon('arrow-right',18)}</button>` : ''}
    <section aria-labelledby="mode-heading"><div class="section-heading"><h2 id="mode-heading">운동 모드 선택</h2>${renderRoutineStyle(ctx)}</div><div class="mode-grid">
    <article class="hero-card"><img class="routine-sticker" src="./assets/hero.webp" alt="" width="341" height="282"><div class="hero-content"><span class="hero-label">${icon('dumbbell',15)} ${primaryLabel}</span><h3>기본 1시간</h3><div class="hero-stats"><span>${icon('layers',16)}웨이트 ${standardCountLabel}종</span><i></i><span>${icon('clock',16)}유산소 ${normalMinutes}분</span></div><button class="hero-cta" data-action="preview" data-mode="standard">루틴 확인하기 ${icon('arrow-right',18)}</button></div></article>
    <button class="mini-mode short-mode" data-action="short"><span class="mode-symbol">${icon('zap',22)}</span><strong>짧게 20분</strong><span class="mini-description">웨이트 ${shortCountLabel}종 + 유산소 ${shortMinutes}분<br>또는 유산소만 ${cardioTarget('short_cardio', shortCardio)}분</span><span class="mini-arrow">${icon('arrow-up-right',18)}</span></button>
    <button class="mini-mode rest-mode" data-action="rest" aria-pressed="${rest}"><span class="mode-symbol">${icon(rest?'check':'leaf',22)}</span><strong>${rest?'휴식일 기록됨':'오늘은 휴식'}</strong><span class="mini-description">${rest?'눌러서 휴식 기록 취소':'운동을 쉬는 날로 기록하기'}</span><span class="mini-arrow">${icon('arrow-up-right',18)}</span></button></div></section>
    <section class="activity-section" aria-labelledby="activity-heading"><div class="section-heading"><h2 id="activity-heading">나의 활동</h2><button class="text-link" data-action="nav" data-page="records">전체 기록 ${icon('arrow-right',16)}</button></div><div class="metric-grid">${weekCard()}${weightCard()}</div></section></div>`;
}
function updateWorkoutScreen() {
  const session = ctx.state.activeSession;
  const stale = session && settleStale(ctx);
  const enabled = ctx.state.userSettings.keepWorkoutScreenOn !== false;
  void syncWorkoutScreen(Boolean(session && !stale && enabled && ctx.ui.page === 'workout'));
}
function render() {
  renderShell();
  const pages = {today:homePage, workout:renderWorkout, records:renderRecords, settings:renderSettings};
  main.innerHTML = (pages[ctx.ui.page] || homePage)(ctx);
  updateWorkoutScreen();
}
function act(action, el) {
  if (action === 'dismiss') { if(!locked) closeModal(); return; }
  if (action === 'nav') { go(el.dataset.page); return; }
  if (action === 'resume') { go('workout'); return; }
  if (action === 'sync-pending') { return ctx.retryBackup(); }
  if (action === 'equipment-view') {
    const info = ctx.catalog[el.dataset.id];
    if (info?.usageGuide) showEquipmentGuide(ctx, info);
    return;
  }
  if (handleRoutineSettings(action, el, ctx)) return;
  if (['preview','short','rest','start'].includes(action) && ctx.state.activeSession) { go('workout'); return; }
  if (action === 'preview') { previewMode(el.dataset.mode); return; }
  if (action === 'short') { selectShort(); return; }
  if (action === 'start') {
    if (el.dataset.routineDate !== ctx.today()) {
      previewMode(el.dataset.mode);
      return;
    }
    closeModal();
    startWorkout(el.dataset.mode, ctx);
    return;
  }
  if (action === 'rest') {
    const day = today();
    const saved = ctx.state.restDays.includes(day);
    if (!saved && ctx.state.workoutHistory.some(w=>w.date===day)) { toast('오늘은 이미 운동 기록이 있어요.'); return; }
    ctx.state.restDays = saved ? ctx.state.restDays.filter(d=>d!==day) : [...ctx.state.restDays,day];
    ctx.save(); render(); toast(saved?'휴식 기록을 취소했어요.':'오늘을 휴식일로 기록했어요.'); return;
  }
  return handleWorkout(action,el,ctx) || handleRecords(action,el,ctx) || handleSettings(action,el,ctx);
}
function reportError(error) { toast(error?.message || '기록을 저장하지 못했어요. 다시 시도해 주세요.'); }
async function dispatch(action, el) {
  try { await act(action, el); } catch (error) { reportError(error); }
}
function syncState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === persisted) return false;
  ctx.state = loadState(); persisted = raw;
  closeModal();
  if (ctx.ui.page === 'workout') ctx.ui = {page:ctx.state.activeSession?'workout':'today'};
  render(); return true;
}
async function boot() {
  const json = async url=>{const r=await fetch(url);if(!r.ok)throw new Error('앱 데이터를 열 수 없습니다. 연결 후 다시 시도해 주세요.');return r.json()};
  const [equipment,routines] = await Promise.all([json('./data/equipment.json'),json('./data/routines.json')]);
  ctx.catalog = Object.fromEntries(equipment.items.map(item=>[item.id,item]));
  ctx.guideReferences = equipment.guideReferences;
  ctx.modes = routines.modes;
  ctx.dailyRotation = routines.dailyRotation;
  ctx.state = loadState();
  persisted = localStorage.getItem(STORAGE_KEY);
  ctx.save = () => {
    if (syncState()) throw new Error('다른 창에서 변경된 기록을 불러왔어요. 다시 시도해 주세요.');
    try {saveState(ctx.state);persisted = localStorage.getItem(STORAGE_KEY);} catch (err) {
      ctx.state = loadState(); closeModal(); render(); throw err;
    }
  };
  if (ctx.state.activeSession) ctx.ui.page = 'workout';
  document.getElementById('sheet-close').innerHTML=icon('x',19);
  render();
  document.addEventListener('click', event=>{const el=event.target.closest('[data-action]');if(el && el.tagName !== 'FORM' && !el.disabled) dispatch(el.dataset.action,el)});
  document.addEventListener('submit', event=>{if(event.target.matches('form[data-action]')){event.preventDefault();dispatch(event.target.dataset.action,event.target)}});
  document.addEventListener('change', async event => {
    const field = event.target;
    if (field.matches('select[data-routine-area]')) changeRoutineArea(ctx, field);
    if (field.matches('select[data-routine-equipment]')) updateRoutineThumbnail(ctx, field);
    if (field.matches('input[type=file][data-import]')) {
      try { await handleImport(field, ctx); } catch (error) { reportError(error); }
    }
  });
  sheet.addEventListener('cancel',event=>{if(locked)event.preventDefault()});
  sheet.addEventListener('click',e=>{if(e.target===sheet&&!locked)closeModal()});
  window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY || e.key===null) {try{syncState()}catch(error){reportError(error)}}});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncState();
    updateWorkoutScreen();
  });
  window.addEventListener('pagehide', () => void syncWorkoutScreen(false));
  window.addEventListener('pageshow', updateWorkoutScreen);
  setInterval(() => {
    if (document.hidden) return;
    if (currentDay !== today()) {
      currentDay = today();
      render();
    }
    if (settleStale(ctx)) {
      void syncWorkoutScreen(false);
      return;
    }
    tickWorkout(ctx);
  }, 1000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>toast('오프라인 준비에 실패했어요. 연결 후 새로고침해 주세요.'));
}
boot().catch(error=>{main.innerHTML=`<section class="panel startup-error"><h1>운동일지를 열 수 없어요</h1><p>${esc(error.message)}</p><button class="button primary" id="retry-load">다시 열기</button></section>`;document.getElementById('retry-load').onclick=()=>location.reload()});
