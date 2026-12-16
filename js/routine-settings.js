import { equipmentArt } from './equipment-art.js';
import { customEquipment, ROUTINE_STYLES, routineStyle, validCustomEquipment } from './routines.js';

export function renderRoutineStyle(ctx) {
  const active = ROUTINE_STYLES[routineStyle(ctx)];
  return `<button type="button" class="routine-style-button" data-action="routine-style" aria-label="루틴 방식 · ${active.label}">
    ${active.label} ${ctx.icon('chevron-down', 16)}
  </button>`;
}

function showRoutineStyles(ctx) {
  const selection = routineStyle(ctx);
  ctx.modal('루틴 방식', `<div class="short-choices routine-style-choices">
    ${Object.entries(ROUTINE_STYLES).map(([key, style]) => `
      <button type="button" data-action="routine-select" data-style="${key}" aria-pressed="${selection === key}">
        <span><strong>${style.label}</strong><small>${style.description}</small></span>
        ${ctx.icon(selection === key ? 'check' : 'chevron-right', 18)}
      </button>
    `).join('')}
  </div>`);
}

const muscleGroups = ['하체', '가슴', '등', '어깨', '팔', '복근·코어', '허리·후면'];

function targetArea(item) {
  if (!item) return '';
  if (item.muscleGroup) return item.muscleGroup;
  return ({
    '상체 밀기': '가슴',
    '상체 당기기': '등',
    '코어': '복근·코어',
    '코어·후면': '허리·후면'
  })[item.inventoryGroup] ?? item.inventoryGroup;
}

function equipmentOptions(ctx, items, selected, placeholder) {
  return `<option value="">${placeholder}</option>` + items.map(item =>
    `<option value="${ctx.esc(item.id)}" ${item.id === selected ? 'selected' : ''}>${ctx.esc(item.name)}</option>`
  ).join('');
}

export function changeRoutineArea(ctx, select) {
  const equipment = select.closest('.routine-equipment-slot').querySelector('[data-routine-equipment]');
  const group = select.value;
  const options = customEquipment(ctx, false).filter(item => targetArea(item) === group);
  equipment.innerHTML = equipmentOptions(ctx, options, '', group ? '기구 선택' : '부위 먼저 선택');
  equipment.disabled = !group;
  equipment.required = Boolean(group);
  updateRoutineThumbnail(ctx, equipment);
}

function routineThumbnail(ctx, id) {
  const info = ctx.catalog[id];
  return `<button type="button" class="routine-thumb" data-action="equipment-view"
    data-id="${ctx.esc(id || '')}" aria-label="${ctx.esc(info?.name || '')} 그림과 사용법" ${info ? '' : 'hidden'}>
    <span class="equipment-thumb">${equipmentArt(id)}</span>
    <strong>${ctx.esc(info?.name || '')}</strong>
    <small>사용법 ${ctx.icon('chevron-right', 14)}</small>
  </button>`;
}

export function updateRoutineThumbnail(ctx, select) {
  select.closest('.routine-equipment-slot').querySelector('.routine-thumb').outerHTML = routineThumbnail(ctx, select.value);
}

export function editCustomRoutine(ctx) {
  const saved = ctx.state.userSettings.customRoutine;
  const strength = customEquipment(ctx, false);
  const cardio = customEquipment(ctx, true);
  const slots = (mode, count) => Array.from({length: count}, (_, index) => {
    const value = saved?.[mode]?.[index];
    const selectedGroup = targetArea(strength.find(item => item.id === value));
    const available = strength.filter(item => targetArea(item) === selectedGroup);
    const groupOptions = muscleGroups.map(group =>
      `<option value="${group}" ${group === selectedGroup ? 'selected' : ''}>${group}</option>`).join('');
    return `<div class="routine-equipment-slot">
      <label>부위 ${index + 1}<select data-routine-area ${index === 0 ? 'required' : ''}>
        <option value="">${index === 0 ? '선택' : '없음'}</option>${groupOptions}
      </select></label>
      <label>기구 ${index + 1}<select name="${mode}" data-routine-equipment ${selectedGroup ? 'required' : 'disabled'}>
        ${equipmentOptions(ctx, available, value, selectedGroup ? '기구 선택' : '부위 먼저 선택')}
      </select></label>
      ${routineThumbnail(ctx, value)}
    </div>`;
  }).join('');
  ctx.modal('내 루틴 기구 고르기', `<form class="routine-custom-form" data-action="routine-save-custom">
    <fieldset><legend>기본 1시간 · 최대 4종</legend>${slots('standard', 4)}</fieldset>
    <fieldset><legend>짧게 20분 · 최대 2종</legend>${slots('short_combo', 2)}</fieldset>
    <div class="routine-equipment-slot cardio-slot">
    <label>공통 유산소 기구<select name="cardio" data-routine-equipment required>
      ${equipmentOptions(ctx, cardio, saved?.cardio, '기구 선택')}
    </select></label>
    ${routineThumbnail(ctx, saved?.cardio)}
    </div>
    <p class="routine-form-error" role="alert" hidden></p>
    <div class="routine-form-actions">
      <button type="button" data-action="routine-style" class="button secondary">뒤로</button>
      <button type="submit" class="button primary">내 루틴 저장</button>
    </div>
  </form>`);
}

function applyStyle(ctx, style) {
  ctx.state.userSettings.routineStyle = style;
  ctx.save();
  ctx.closeModal();
  ctx.render();
}

export function handleRoutineSettings(action, el, ctx) {
  if (action === 'routine-style') {
    showRoutineStyles(ctx);
  } else if (action === 'routine-select') {
    const style = el.dataset.style;
    if (!Object.hasOwn(ROUTINE_STYLES, style)) return false;
    if (style === 'custom') editCustomRoutine(ctx);
    else applyStyle(ctx, style);
  } else if (action === 'routine-save-custom') {
    const fields = new FormData(el);
    const selections = {
      standard: fields.getAll('standard').filter(Boolean),
      short_combo: fields.getAll('short_combo').filter(Boolean),
      cardio: fields.get('cardio')
    };
    if (!validCustomEquipment(ctx, selections)) {
      const error = el.querySelector('.routine-form-error');
      error.textContent = '각 루틴에 기구를 한 개 이상 고르고, 같은 기구는 한 번만 넣어주세요.';
      error.hidden = false;
    } else {
      ctx.state.userSettings.customRoutine = selections;
      applyStyle(ctx, 'custom');
    }
  } else {
    return false;
  }
  return true;
}
