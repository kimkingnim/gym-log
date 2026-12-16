import { segmentMinutes, timerPosition, validSegments } from './treadmill.js';

export const segmentPace = segment => `${segment.speed} km/h · 경사 ${segment.incline}${segment.inclineUnit}`;
export const segmentDescription = segment => `${segment.minutes}분 · ${segmentPace(segment)}`;

export function segmentFields(segment, prefix = '') {
  return `<div class="tm-fields">
    <label>시간 (분)<input name="${prefix}minutes" type="number" inputmode="numeric" min="1" step="1" required value="${segment.minutes}"></label>
    <label>속도 (km/h)<input name="${prefix}speed" type="number" inputmode="decimal" min="0.1" step="0.1" required value="${segment.speed ?? ''}" placeholder="5.0"></label>
    <div class="tm-incline"><label>경사<input name="${prefix}incline" type="number" inputmode="decimal" step="0.1" required value="${segment.incline}"></label>
    <label>단위<select name="${prefix}unit"><option value="%">%</option><option value="°" ${segment.inclineUnit === '°' ? 'selected' : ''}>°</option></select></label></div>
  </div>`;
}

export function readSegment(form, prefix = '') {
  return {
    minutes: form.elements[prefix + 'minutes'].valueAsNumber,
    speed: form.elements[prefix + 'speed'].valueAsNumber,
    incline: form.elements[prefix + 'incline'].valueAsNumber,
    inclineUnit: form.elements[prefix + 'unit'].value
  };
}

const timerTitles = {
  ready: '타이머 시작', running: '일시정지', paused: '이어가기', finished: '다시 시작'
};

function timerText(item, position) {
  if (position.status === 'finished') return '타이머 종료';
  if (!item.treadmillSegments) return position.status === 'paused' ? '일시정지됨' : '남은 시간';
  const segment = item.treadmillSegments[position.index];
  return `${position.index + 1} / ${item.treadmillSegments.length} 구간 · ${segmentPace(segment)}`;
}

function timerClock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function treadmillTimer(ctx, item) {
  const position = timerPosition(item);
  return `<div class="tm-timer" data-tm-timer data-index="${position.index}" data-status="${position.status}">
    <div class="tm-timer-heading"><strong>${ctx.icon('timer', 18)} 타이머</strong><b data-tm-clock>${timerClock(position.remainingSeconds)}</b></div>
    <p data-tm-status aria-live="polite">${timerText(item, position)}</p>
    <div class="tm-timer-actions">
      <button type="button" class="button secondary" data-action="wk-tm-timer">${timerTitles[position.status]}</button>
      ${item.treadmillTimer ? '<button type="button" class="button ghost" data-action="wk-tm-reset">초기화</button>' : ''}
    </div>
  </div>`;
}

export function renderTreadmill(ctx, item, timeControls, doneButton) {
  const segments = item.treadmillSegments;
  const position = timerPosition(item);
  const timerActive = position.status === 'running' || position.status === 'paused';
  return `<section class="panel wk-cardio tm-card">
    <header class="wk-section-top"><h2 class="section-title">런닝머신 구간</h2>${segments ? `<strong>총 ${item.minutes}분</strong>` : ''}</header>
    ${segments ? `<ol class="tm-segments">${segments.map((segment, index) => `<li ${timerActive && index === position.index ? 'aria-current="step"' : ''}>
      <button type="button" data-action="wk-tm-edit" data-index="${index}" aria-label="${index + 1}구간 수정" ${timerActive ? 'disabled' : ''}>
        <b>${index + 1}구간</b><span>${segmentDescription(segment)}</span>${ctx.icon('edit', 15)}
      </button>
    </li>`).join('')}</ol>` : timeControls(timerActive)}
    <button type="button" class="wk-add" data-action="wk-tm-edit" ${timerActive ? 'disabled' : ''}>${ctx.icon('plus',16)} 구간 추가</button>
    <p class="muted tm-note">${timerActive ? '구간을 수정하려면 타이머를 초기화하세요.' : '저장한 구간은 다음 운동에도 불러와요.'}</p>
    ${item.completed ? '' : treadmillTimer(ctx, item)}
    ${doneButton}
  </section>`;
}

export function tickTreadmill(ctx, item) {
  const panel = document.querySelector('[data-tm-timer]');
  if (!panel || !item?.treadmillTimer) return;
  const position = timerPosition(item);
  panel.querySelector('[data-tm-clock]').textContent = timerClock(position.remainingSeconds);
  if (Number(panel.dataset.index) === position.index && panel.dataset.status === position.status) return;
  const rows = document.querySelectorAll('.tm-segments li');
  rows.forEach((row, index) => {
    if (index === position.index) row.setAttribute('aria-current', 'step');
    else row.removeAttribute('aria-current');
  });
  panel.dataset.index = position.index;
  panel.dataset.status = position.status;
  panel.querySelector('[data-tm-status]').textContent = timerText(item, position);
  panel.querySelector('[data-action="wk-tm-timer"]').textContent = timerTitles[position.status];
  if (position.status === 'finished') {
    document.querySelectorAll('[data-action="wk-tm-edit"], [data-action="wk-minutes"]').forEach(button => {
      button.disabled = button.dataset.direction === '-1' && item.minutes <= 1;
    });
    const note = document.querySelector('.tm-note');
    if (note) note.textContent = '저장한 구간은 다음 운동에도 불러와요.';
  }
  navigator.vibrate?.(180);
  ctx.toast(position.status === 'finished' ? '런닝머신 타이머가 끝났어요.'
    : `${position.index + 1}구간 · ${segmentPace(item.treadmillSegments[position.index])}`);
}

export function handleTreadmill(action, el, ctx, item) {
  const position = timerPosition(item);
  if (action === 'wk-tm-timer') {
    if (item.completed) return false;
    item.treadmillTimer = {
      elapsedMs: position.status === 'finished' ? 0 : position.elapsedMs,
      startedAt: position.status === 'running' ? null : Date.now()
    };
    return true;
  }
  if (action === 'wk-tm-reset') {
    delete item.treadmillTimer;
    return true;
  }
  if (position.status === 'running' || position.status === 'paused') return false;
  const segments = item.treadmillSegments ?? [];
  const index = el.dataset.index === undefined ? segments.length : Number(el.dataset.index);
  if (!Number.isInteger(index) || index < 0 || index > segments.length) return false;

  if (action === 'wk-tm-edit') {
    const segment = segments[index];
    const values = segment ?? {minutes: segments.length ? 10 : item.minutes, speed: null, incline: 0,
      inclineUnit: segments.at(-1)?.inclineUnit ?? '%'};
    ctx.modal(segment ? `${index + 1}구간 수정` : '구간 추가', `<form class="tm-edit" data-action="wk-tm-save" data-index="${index}">
      ${segmentFields(values)}
      <div class="tm-edit-actions">
        ${segment ? `<button type="button" class="button ghost" data-action="wk-tm-remove" data-index="${index}">구간 삭제</button>` : ''}
        <button type="submit" class="button primary">구간 저장</button>
      </div>
    </form>`);
    return false;
  }
  if (!['wk-tm-save', 'wk-tm-remove'].includes(action)) return false;
  const updated = segments.slice();
  if (action === 'wk-tm-remove') updated.splice(index, 1);
  else {
    updated[index] = readSegment(el);
    if (!validSegments(updated)) {
      ctx.toast('시간, 속도와 경사를 확인해 주세요.');
      return false;
    }
  }
  if (updated.length > 0) {
    item.treadmillSegments = updated;
    item.minutes = segmentMinutes(updated);
    ctx.state.userSettings.treadmillSegments = updated;
  } else {
    delete item.treadmillSegments;
    delete ctx.state.userSettings.treadmillSegments;
  }
  delete item.treadmillTimer;
  ctx.closeModal();
  return true;
}
