import { equipmentArt } from './equipment-art.js';

function safeUrl(value, allowLocalImage = false) {
  if (!value) return null;
  try {
    const url = allowLocalImage ? new URL(value, document.baseURI) : new URL(value);
    return url.protocol === 'https:' || (allowLocalImage && url.origin === location.origin) ? url.href : null;
  } catch {
    return null;
  }
}

function guideList(ctx, title, items, tag, className = '') {
  if (!items?.length) return '';
  return `<section class="${className}"><h3>${title}</h3><${tag}>
    ${items.map(item => `<li>${ctx.esc(item)}</li>`).join('')}
  </${tag}></section>`;
}

// Keep the underlying preview or unsaved choices intact when inspecting a machine.
function openGuide(ctx, title, html) {
  const parent = document.querySelector('#sheet[open]');
  if (!parent) return ctx.modal(title, html);
  const dialog = document.createElement('dialog');
  dialog.className = 'guide-overlay';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<div class="sheet-inner">
    <header class="sheet-header"><h2>${ctx.esc(title)}</h2>
    <button type="button" class="icon-button" aria-label="사용법 닫기">${ctx.icon('x',19)}</button></header>
    ${html}</div>`;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  parent.append(dialog);
  dialog.showModal();
}

const examples = {
  'stair-climber-m650sd': '계단형 예시 · 실제 발판 확인 필요',
  'total-thigh': '회전 패드형 예시 · 실제 구조 확인 필요',
  'plate-incline-press': '인클라인형 추정 · 이름표 확인 필요',
  'leg-curl': '앉아서 하는 유형의 예시'
};

export function showEquipmentGuide(ctx, info) {
  const guide = info.usageGuide;
  const summary = info.summary3Lines ?? {};
  const illustration = safeUrl(info.illustrationUrl, true);
  const officialUrl = safeUrl(info.officialSourceUrl);
  const reference = guide?.reference ? ctx.guideReferences?.[guide.reference] : null;
  const referenceUrl = safeUrl(reference?.url);
  const link = (url, title) => `<a href="${ctx.esc(url)}" target="_blank" rel="noopener noreferrer">${ctx.esc(title)} ↗</a>`;
  const art = equipmentArt(info.id, true);
  openGuide(ctx, info.name, `<div class="equipment-guide">
    ${art ? `<figure class="equipment-figure">
      ${art}
      <figcaption>${examples[info.id] || '외형 예시 · 실제 모양과 색상은 다를 수 있어요'}</figcaption>
    </figure>` : ''}
    <div class="equipment-focus">
      ${summary.target ? `<strong>${ctx.esc(summary.target)}</strong>` : ''}
      ${summary.form ? `<p>${ctx.esc(summary.form)}</p>` : ''}
    </div>
    ${guide?.check ? `<p class="equipment-guide-check">${ctx.esc(guide.check)}</p>` : ''}
    ${illustration ? `<img class="wk-illustration" src="${ctx.esc(illustration)}" alt="${ctx.esc(info.name)} 자세 일러스트">` : ''}
    ${summary.setup ? `<section class="equipment-setup"><h3>${ctx.icon('settings',16)} 준비</h3><p>${ctx.esc(summary.setup)}</p></section>` : ''}
    ${guideList(ctx, ctx.icon('layers',16) + ' 사용 방법', guide?.steps, 'ol')}
    ${guideList(ctx, ctx.icon('shield',16) + ' 유의점', guide?.cautions, 'ul', 'equipment-guide-caution')}
    ${officialUrl ? `<p>${link(officialUrl, '해당 모델 공식 안내')}</p>` : ''}
    ${referenceUrl || !officialUrl ? `<footer>
      ${!officialUrl ? '<p>기구 유형별 안내예요. 버튼과 잠금 장치 위치는 현장 안내판에서 확인하세요.</p>' : ''}
      ${referenceUrl ? link(referenceUrl, '참고 · ' + reference.label) : ''}
    </footer>` : ''}
  </div>`);
}
