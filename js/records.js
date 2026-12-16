import { segmentMinutes, validSegments } from './treadmill.js';
import { readSegment, segmentDescription, segmentFields } from './treadmill-view.js';
import { restStatusForDays } from './attendance.js';

const DAY_MS = 86_400_000;
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const markLabels = { standard: '기본', short: '짧게', rest: '휴식', weight: '체중' };
const levels = { light: '가벼움', moderate: '적당함', heavy: '무거움' };

function dayNumber(date) {
  return Date.parse(date + 'T00:00:00Z') / DAY_MS;
}

function dateKey(number) {
  return new Date(number * DAY_MS).toISOString().slice(0, 10);
}

function shortDate(date) {
  const [, month, day] = date.split('-');
  return Number(month) + '.' + Number(day);
}

function dateTitle(date) {
  const [year, month, day] = date.split('-').map(Number);
  return year + '년 ' + month + '월 ' + day + '일 (' + weekdays[new Date(date + 'T00:00:00Z').getUTCDay()] + ')';
}

function sortedLogs(state) {
  return [...state.weightLogs].sort((a, b) => a.date.localeCompare(b.date));
}

function deltas(logs) {
  const last = logs.at(-1);
  const prior = logs.slice(0, -1);
  const weekStart = last && dayNumber(last.date) - 7;
  const weekBase = prior.find(log => dayNumber(log.date) >= weekStart) ?? prior.at(-1);
  return [['직전 기록 대비', prior.at(-1)], ['7일 대비', weekBase], ['시작 대비', prior[0]]].map(([title, baseline]) => {
    if (!baseline) return '<div><dt>' + title + '</dt><dd>—</dd></div>';
    const difference = Math.round((last.weightKg - baseline.weightKg) * 10) / 10;
    const signed = (difference > 0 ? '+' : '') + difference.toFixed(1);
    return '<div><dt>' + title + '</dt><dd title="' + baseline.date + ' 기준">' + signed + ' <small>kg</small></dd></div>';
  }).join('');
}

function weightInput(ctx, logs) {
  const date = ctx.ui.recordInputDate ?? ctx.today();
  const log = logs.find(entry => entry.date === date);
  return `<section class="panel rec-input-card">
    <h2 class="section-title">체중 기록</h2>
    <form data-action="rec-save-weight" class="rec-quick-form">
      <label class="rec-field">기록 날짜<input name="date" type="date" autocomplete="off" value="${date}" required></label>
      <label class="rec-field">몸무게<span class="rec-input-unit"><input name="weight" type="number" aria-label="몸무게" inputmode="decimal" min="0.1" step="0.1" required value="${log?.weightKg.toFixed(1) ?? ''}" placeholder="0.0"><span>kg</span></span></label>
      <button class="button primary" type="submit">저장</button>
    </form>
  </section>`;
}

function graph(ctx, logs, today, days) {
  const end = dayNumber(today);
  const start = end - days + 1;
  const visible = logs.filter(log => dayNumber(log.date) >= start && dayNumber(log.date) <= end);
  if (visible.length < 2) {
    const message = visible.length ? '이 기간에 기록이 하나 더 생기면 그래프가 표시돼요.' : '최근 ' + days + '일 동안 기록한 체중이 없어요.';
    return `<div class="rec-chart-empty"><span class="rec-chart-symbol" aria-hidden="true">${ctx.icon('trend', 22)}</span><p>${message}</p></div>`;
  }

  const weights = visible.map(log => log.weightKg);
  const low = Math.min(...weights), high = Math.max(...weights);
  const pad = Math.max((high - low) * 0.12, 0.1);
  const lower = Math.max(0, Math.floor((low - pad) * 10) / 10);
  const upper = Math.ceil((high + pad) * 10) / 10;
  const x = log => 39 + ((dayNumber(log.date) - start) / (days - 1)) * 428;
  const y = kg => 143 - (kg - lower) / (upper - lower) * 125;
  const pointList = visible.map(log => x(log).toFixed(2) + ',' + y(log.weightKg).toFixed(2)).join(' ');
  const grid = [upper, (upper + lower) / 2, lower].map(kg => `<line class="rec-grid-line" x1="39" x2="467" y1="${y(kg)}" y2="${y(kg)}"/><text class="rec-axis" x="0" y="${y(kg) + 4}">${kg.toFixed(1)}</text>`).join('');
  const dots = visible.map(log => `<circle class="rec-plot-dot" cx="${x(log)}" cy="${y(log.weightKg)}" r="3.8"><title>${log.date} · ${log.weightKg}kg</title></circle>`).join('');
  const first = visible[0], last = visible.at(-1);
  const desc = visible.map(log => log.date + ' ' + log.weightKg + 'kg').join(', ');
  return `<svg class="rec-chart" viewBox="0 0 480 176" role="img" aria-label="최근 ${days}일 체중 그래프"><desc>${desc}</desc>
    <defs><linearGradient id="rec-gradient" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
    ${grid}<polygon points="${x(first)},143 ${pointList} ${x(last)},143" fill="url(#rec-gradient)"/>
    <polyline fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" points="${pointList}"/>${dots}
    <text class="rec-axis" x="39" y="169">${shortDate(dateKey(start))}</text><text class="rec-axis" x="467" y="169" text-anchor="end">${shortDate(today)}</text>
  </svg>`;
}

function trendPanel(ctx, logs) {
  const last = logs.at(-1);
  const days = ctx.ui.recordRange ?? 7;
  return `<section class="panel rec-trend">
    <div class="rec-panel-head"><h2 class="section-title">체중 변화</h2><div class="rec-switch" aria-label="그래프 기간">
      ${[7, 30].map(value => `<button type="button" data-action="rec-range" data-range="${value}" aria-pressed="${days === value}">최근 ${value}일</button>`).join('')}
    </div></div>
    <div class="rec-weight-readout"><strong>${last ? last.weightKg.toFixed(1) : '—'}</strong><span>kg</span></div>
    <p class="rec-asof">${last ? dateTitle(last.date) + ' 기록' : '최근 체중'}</p>
    ${graph(ctx, logs, ctx.today(), days)}
    <dl class="rec-deltas">${deltas(logs)}</dl>
  </section>`;
}

function monthKey(isoMonth, offset) {
  const [year, month] = isoMonth.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
}

function calendarMark(type) {
  return type === 'weight'
    ? '<i class="rec-dot rec-weight" aria-hidden="true"></i>'
    : `<img class="rec-stamp rec-${type}" src="./assets/stamp-${type}.png" alt="" width="12" height="11">`;
}

function calendar(ctx) {
  const today = ctx.today();
  const month = ctx.ui.recordMonth ?? today.slice(0, 7);
  const [year, monthIndex] = month.split('-').map(Number);
  const firstWeekday = new Date(month + '-01T00:00:00Z').getUTCDay();
  const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const marks = new Map();
  function mark(date, type) {
    if (!date.startsWith(month)) return;
    if (!marks.has(date)) marks.set(date, new Set());
    marks.get(date).add(type);
  }
  for (const session of ctx.state.workoutHistory) mark(session.date, session.mode === 'standard' ? 'standard' : 'short');
  for (const entry of ctx.state.weightLogs) mark(entry.date, 'weight');
  const restStatus = restStatusForDays(ctx.state, today);
  let cells = '<span></span>'.repeat(firstWeekday);
  for (let i = 1; i <= days; i++) {
    const date = month + '-' + String(i).padStart(2, '0');
    if (restStatus(date)) mark(date, 'rest');
    const types = [...(marks.get(date) ?? [])];
    const summary = types.map(type => markLabels[type]).join(', ');
    cells += `<button type="button" class="rec-day${types.length ? ' rec-marked' : ''}${date === today ? ' rec-today' : ''}" data-action="rec-day" data-date="${date}" aria-label="${dateTitle(date)}${summary ? ', ' + summary : ''}" ${date === today ? 'aria-current="date"' : ''}>
      <span>${i}</span><span class="rec-marks${types.length > 2 ? ' rec-marks-compact' : ''}" aria-hidden="true">${types.map(calendarMark).join('')}</span></button>`;
  }
  return `<section class="panel rec-calendar"><h2 class="section-title">출석 달력</h2>
    <div class="rec-month"><strong>${year}년 ${monthIndex}월</strong><div>
      <button type="button" class="icon-button" aria-label="이전 달" data-action="rec-month" data-offset="-1">${ctx.icon('chevron-left', 18)}</button>
      <button type="button" class="icon-button" aria-label="다음 달" data-action="rec-month" data-offset="1">${ctx.icon('chevron-right', 18)}</button>
    </div></div>
    <div class="rec-weekdays" aria-hidden="true">${weekdays.map(day => '<span>' + day + '</span>').join('')}</div>
    <div class="rec-grid">${cells}</div>
    <div class="rec-legend">${Object.entries(markLabels).map(([key, name]) => `<span>${calendarMark(key)}${name}</span>`).join('')}</div>
  </section>`;
}

export function renderRecords(ctx) {
  const logs = sortedLogs(ctx.state);
  return `<div class="rec-page"><div class="page-heading"><h1>나의 기록</h1></div>
    ${weightInput(ctx, logs)}
    <div class="rec-columns">${trendPanel(ctx, logs)}${calendar(ctx)}</div></div>`;
}

function formValue(form, key) {
  return form.elements.namedItem(key).valueAsNumber;
}

function setWeight(state, date, weightKg) {
  const old = state.weightLogs.find(log => log.date === date);
  const updatedAt = new Date().toISOString();
  if (old) Object.assign(old, { weightKg, updatedAt });
  else state.weightLogs.push({ date, weightKg, updatedAt });
}

function detailWeight(ctx, date) {
  const log = ctx.state.weightLogs.find(entry => entry.date === date);
  return `<section class="rec-detail-block"><h3>체중</h3>
    <form class="rec-edit-weight" data-action="rec-detail-weight" data-date="${date}">
      <label class="rec-input-unit"><input type="number" aria-label="이날 몸무게" inputmode="decimal" min="0.1" step="0.1" name="weight" required value="${log?.weightKg.toFixed(1) ?? ''}" placeholder="0.0"><span>kg</span></label>
      <button type="submit" class="button secondary">체중 저장</button>
      ${log ? `<button type="button" data-action="rec-delete-weight" data-date="${date}" class="rec-delete">체중 삭제</button>` : ''}
    </form></section>`;
}

function metricInput(name, value, label, unit, step, min) {
  return `<label class="rec-input-unit"><input aria-label="${label}" name="${name}" type="number" inputmode="${step === 1 ? 'numeric' : 'decimal'}" min="${min}" step="${step}" value="${value}" required><span>${unit}</span></label>`;
}

function workoutDetail(ctx, session, editing) {
  const id = ctx.esc(session.id);
  const mode = ctx.esc(ctx.modes[session.mode]?.label ?? session.mode);
  const items = session.items.map((item, index) => {
    const name = ctx.esc(ctx.catalog[item.equipmentId]?.name ?? item.equipmentId);
    const difficulty = levels[item.perceivedDifficulty];
    const title = `<div class="rec-detail-item-head"><strong>${name}</strong>${difficulty ? '<span>' + difficulty + '</span>' : ''}</div>`;
    if (item.treadmillSegments) {
      const segments = item.treadmillSegments.map((segment, s) => editing
        ? `<fieldset class="rec-tm-segment"><legend>${s + 1}구간</legend>${segmentFields(segment, `tm-${index}-${s}-`)}</fieldset>`
        : `<li>${segmentDescription(segment)}</li>`).join('');
      return `<div class="rec-detail-item">${title}<p class="muted">총 ${item.minutes}분</p>
        ${editing ? segments : `<ol class="rec-tm-list">${segments}</ol>`}</div>`;
    }
    if (item.type === 'cardio') {
      const value = editing ? metricInput('min-' + index, item.minutes, name + ' 시간', '분', 1, 1) : item.minutes + '분';
      return `<div class="rec-detail-item">${title}<div class="rec-detail-row"><span>유산소 시간</span><div>${value}</div></div></div>`;
    }
    const rows = item.sets.map((set, s) => {
      const label = name + ' ' + set.setNumber + '세트';
      const values = editing ? metricInput('kg-' + index + '-' + s, set.weightKg, label + ' 무게', 'kg', 'any', 0) +
        metricInput('rep-' + index + '-' + s, set.reps, label + ' 횟수', '회', 1, 1) : set.weightKg + ' kg × ' + set.reps + '회';
      return `<div class="rec-detail-row"><span>${set.setNumber}세트</span><div>${values}</div></div>`;
    }).join('');
    return '<div class="rec-detail-item">' + title + rows + '</div>';
  }).join('');
  return `<section class="rec-detail-block"><div class="rec-detail-head"><h3>${mode}</h3>${editing ? '' : `<button type="button" class="button ghost" data-action="rec-edit-session" data-id="${id}">수정</button>`}</div>
    <form data-action="rec-update-session" data-id="${id}">${items}
    ${editing ? `<div class="rec-edit-actions"><button type="submit" class="button primary">수정 저장</button><button type="button" class="button secondary" data-action="rec-day" data-date="${session.date}">취소</button></div>` : ''}
    </form>${editing ? '' : `<button type="button" class="rec-delete" data-action="rec-delete-session" data-id="${id}">운동 기록 삭제</button>`}</section>`;
}

function showDay(ctx, date, editingId) {
  const sessions = ctx.state.workoutHistory.filter(session => session.date === date);
  const restStatus = restStatusForDays(ctx.state, ctx.today())(date);
  const restLabel = restStatus === 'automatic' ? '휴식일 · 운동 기록 없음' : '휴식일';
  ctx.modal(dateTitle(date), `<div class="rec-detail">${detailWeight(ctx, date)}
    ${restStatus ? `<p class="rec-rest-note">${calendarMark('rest')} ${restLabel}</p>` : ''}
    ${sessions.map(session => workoutDetail(ctx, session, editingId === session.id)).join('')}
    ${sessions.length || restStatus ? '' : '<p class="muted">이날 완료한 운동이 없어요.</p>'}</div>`);
}

function confirmDeletion(ctx, date, id) {
  const workout = id !== undefined;
  const target = workout ? '운동 기록' : '체중 기록';
  ctx.modal(target + '을 삭제할까요?', `<div class="rec-confirm"><p>${dateTitle(date)}의 ${target}을 삭제합니다.</p>
    <div class="rec-edit-actions"><button class="button secondary" data-action="rec-day" data-date="${date}">취소</button>
    <button class="button danger" data-action="rec-confirm-delete" data-date="${date}" ${workout ? `data-id="${ctx.esc(id)}"` : ''}>삭제</button></div></div>`);
}

function persist(ctx, message, detailDate) {
  ctx.save();
  ctx.render();
  if (detailDate) showDay(ctx, detailDate);
  ctx.toast(message);
}

export function handleRecords(action, el, ctx) {
  if (!action.startsWith('rec-')) return false;
  const { date, id } = el.dataset;
  switch (action) {
    case 'rec-range':
      ctx.ui.recordRange = Number(el.dataset.range);
      ctx.render();
      break;
    case 'rec-month':
      ctx.ui.recordMonth = monthKey(ctx.ui.recordMonth ?? ctx.today().slice(0, 7), Number(el.dataset.offset));
      ctx.render();
      break;
    case 'rec-save-weight':
    case 'rec-detail-weight': {
      if (!el.reportValidity()) break;
      const selected = date ?? el.elements.namedItem('date').value;
      const kg = formValue(el, 'weight');
      setWeight(ctx.state, selected, kg);
      ctx.ui.recordInputDate = selected;
      ctx.ui.recordMonth = selected.slice(0, 7);
      persist(ctx, '체중을 저장했어요.', date);
      break;
    }
    case 'rec-day':
      showDay(ctx, date);
      break;
    case 'rec-edit-session':
    case 'rec-delete-session':
    case 'rec-update-session': {
      const session = ctx.state.workoutHistory.find(entry => entry.id === id);
      if (!session) break;
      if (action === 'rec-edit-session') showDay(ctx, session.date, id);
      if (action === 'rec-delete-session') confirmDeletion(ctx, session.date, id);
      if (action === 'rec-update-session' && el.reportValidity() && el.querySelector('button[type="submit"]')) {
        const updatedSegments = session.items.map((item, i) =>
          item.treadmillSegments?.map((_, s) => readSegment(el, `tm-${i}-${s}-`)));
        if (updatedSegments.some(segments => segments && !validSegments(segments))) {
          ctx.toast('시간, 속도와 경사를 확인해 주세요.');
          break;
        }
        session.items.forEach((item, i) => {
          if (updatedSegments[i]) {
            item.treadmillSegments = updatedSegments[i];
            item.minutes = segmentMinutes(updatedSegments[i]);
          } else if (item.type === 'cardio') item.minutes = formValue(el, 'min-' + i);
          else item.sets.forEach((set, s) => {
            set.weightKg = formValue(el, 'kg-' + i + '-' + s);
            set.reps = formValue(el, 'rep-' + i + '-' + s);
          });
        });
        persist(ctx, '운동 기록을 수정했어요.', session.date);
      }
      break;
    }
    case 'rec-delete-weight':
      confirmDeletion(ctx, date);
      break;
    case 'rec-confirm-delete':
      if (id !== undefined) ctx.state.workoutHistory = ctx.state.workoutHistory.filter(session => session.id !== id);
      else ctx.state.weightLogs = ctx.state.weightLogs.filter(log => log.date !== date);
      persist(ctx, '기록을 삭제했어요.', date);
      break;
    default: return false;
  }
  return true;
}
