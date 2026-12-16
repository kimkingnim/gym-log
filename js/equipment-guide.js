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

export function showEquipmentGuide(ctx, info) {
  const guide = info.usageGuide;
  const summary = info.summary3Lines ?? {};
  const illustration = safeUrl(info.illustrationUrl, true);
  const officialUrl = safeUrl(info.officialSourceUrl);
  const reference = guide?.reference ? ctx.guideReferences?.[guide.reference] : null;
  const referenceUrl = safeUrl(reference?.url);
  const link = (url, title) => `<a href="${ctx.esc(url)}" target="_blank" rel="noopener noreferrer">${ctx.esc(title)} ↗</a>`;
  ctx.modal(info.name + ' 사용 안내', `<div class="equipment-guide">
    ${summary.target ? `<p class="equipment-guide-target">${ctx.esc(summary.target)}</p>` : ''}
    ${guide?.check ? `<p class="equipment-guide-check">${ctx.esc(guide.check)}</p>` : ''}
    ${illustration ? `<img class="wk-illustration" src="${ctx.esc(illustration)}" alt="${ctx.esc(info.name)} 자세 일러스트">` : ''}
    ${summary.setup ? `<section><h3>준비</h3><p>${ctx.esc(summary.setup)}</p></section>` : ''}
    ${guideList(ctx, '사용 방법', guide?.steps, 'ol')}
    ${guideList(ctx, '유의점', guide?.cautions, 'ul', 'equipment-guide-caution')}
    ${officialUrl ? `<p>${link(officialUrl, '해당 모델 공식 안내')}</p>` : ''}
    ${referenceUrl || !officialUrl ? `<footer>
      ${!officialUrl ? '<p>기구 유형별 안내예요. 버튼과 잠금 장치 위치는 현장 안내판에서 확인하세요.</p>' : ''}
      ${referenceUrl ? link(referenceUrl, '참고 · ' + reference.label) : ''}
    </footer>` : ''}
  </div>`);
}
