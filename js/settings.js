import { equipmentArt } from './equipment-art.js';
import { showEquipmentGuide } from "./equipment-guide.js";
import { screenWakeLockSupported } from "./workout-screen.js";
import { exportSnapshot, normalizeImport } from "./store.js";

const defaultControls = {
  defaultSets: { label: "웨이트 세트 수", unit: "세트", fallback: 3, step: 1, min: 1, max: 100 },
  defaultReps: { label: "첫 기록 기본 횟수", unit: "회", fallback: 12, step: 1, min: 1, max: 100 },
  defaultRestSeconds: { label: "세트 사이 휴식", unit: "초", step: 15, min: 15, max: 600 },
  defaultStandardCardioMin: { label: "기본 모드 유산소", unit: "분", step: 5, min: 5, max: 240 },
  defaultShortCardioMin: { label: "기구 + 짧은 유산소", unit: "분", step: 5, min: 5, max: 240 },
  defaultShortOnlyCardioMin: { label: "짧게 · 유산소만", unit: "분", fallback: 20, step: 5, min: 5, max: 240 }
};
const inventoryGroups = ["하체", "상체 밀기", "상체 당기기", "팔", "코어", "코어·후면", "복합 기구", "유산소", "프리웨이트", "소도구", "회복·이완"];
const statusLabels = { idle: "대기", pending: "백업 대기", success: "백업 완료", failed: "백업 실패" };
let currentUpload = null;
let queuedUpload = false;
let testing = false;
let importCandidate = null;

function cardTitle(ctx, icon, label) {
  return `<div class="settings-title"><span class="settings-icon">${ctx.icon(icon, 20)}</span><h2>${label}</h2></div>`;
}

function defaultRow(ctx, [name, control]) {
  const value = ctx.state.userSettings[name] ?? control.fallback;
  const button = (direction, label, icon, disabled) => `<button type="button" data-action="settings-adjust" data-key="${name}" data-direction="${direction}" aria-label="${control.label} ${label}" ${disabled ? "disabled" : ""}>${ctx.icon(icon, 15)}</button>`;
  return `<div class="settings-row"><span>${control.label}</span><div class="settings-stepper">
    ${button(-1, "줄이기", "minus", value <= control.min)}<output>${value}<small>${control.unit}</small></output>${button(1, "늘리기", "plus", value >= control.max)}
  </div></div>`;
}

function connectionForm(ctx, error = "") {
  const backup = ctx.state.userSettings.backup;
  const content = `<div class="settings-form">
    <label for="backup-url">웹 앱 URL</label>
    <input id="backup-url" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" value="${ctx.esc(backup.appsScriptUrl)}">
    <label for="backup-token">비밀 토큰</label>
    <input id="backup-token" type="password" autocomplete="off" placeholder="스크립트 속성에 저장한 토큰" value="${ctx.esc(backup.secretToken)}">
    <p class="muted">Apps Script에 배포한 내 웹 앱의 주소와 토큰을 입력하세요.</p>
    <p id="backup-form-error" class="settings-error" aria-live="polite">${ctx.esc(error)}</p>
    <button type="button" class="button primary" data-action="backup-save-config">연결 설정 저장</button>
  </div>`;
  ctx.modal("Google Drive 연결 설정", content);
}

function credentialUrl(value) {
  // Accept deployed Apps Script endpoints only. Reject custom ports, credentials, and query strings.
  const url = new URL(value);
  const route = /^\/(?:macros|a\/macros\/[a-z0-9.-]+)\/s\/[A-Za-z0-9_-]+\/exec$/;
  if (url.origin !== "https://script.google.com" || url.username || url.password ||
      url.search || url.hash || !route.test(url.pathname)) throw new Error("invalid endpoint");
  return url.href;
}

function readConnection(ctx) {
  const urlInput = document.getElementById("backup-url");
  const tokenInput = document.getElementById("backup-token");
  const error = document.getElementById("backup-form-error");
  const rawUrl = urlInput.value.trim();
  const secretToken = tokenInput.value.trim();
  let appsScriptUrl = "";
  if (rawUrl || secretToken) {
    try {
      appsScriptUrl = credentialUrl(rawUrl);
    } catch {
      error.textContent = "script.google.com에서 시작하고 /exec로 끝나는 배포 URL을 입력하세요.";
      urlInput.focus();
      return;
    }
    if (!secretToken) {
      error.textContent = "Apps Script에 등록한 비밀 토큰을 입력하세요.";
      tokenInput.focus();
      return;
    }
  }
  const backup = ctx.state.userSettings.backup;
  if (backup.appsScriptUrl !== appsScriptUrl || backup.secretToken !== secretToken) {
    backup.appsScriptUrl = appsScriptUrl;
    backup.secretToken = secretToken;
    backup.lastBackupAt = null;
    backup.lastBackupStatus = backup.pendingSync ? "failed" : "idle";
    if (!appsScriptUrl) backup.autoBackupEnabled = false;
  }
  ctx.save();
  ctx.closeModal();
  ctx.render();
  ctx.toast("연결 설정을 저장했어요.");
}

function equipmentList(ctx, equipment) {
  const personal = ctx.state.userSettings.machineSettings;
  return inventoryGroups.map(group => {
    const items = equipment.filter(item => item.inventoryGroup === group);
    if (!items.length) return "";
    return `<div class="settings-catalog-group"><h3>${group}</h3>${items.map(item => {
      const modelInName = item.modelName && item.name.endsWith(" · " + item.modelName);
      const manufacturerInName = item.manufacturer && item.name.endsWith(" · " + item.manufacturer);
      const specifications = [
        manufacturerInName ? null : item.manufacturer,
        modelInName ? null : item.modelName,
        item.quantity ? item.quantity + (item.category === "accessory" && item.id !== "belt-vibration-massager" ? "개" : "대") : null,
        item.identification,
        item.variant,
      ].filter(Boolean);
      const personalSettings = (item.settingFields || []).map(field => {
        const setting = personal[item.id]?.[field.key];
        return field.label + " " + (setting ?? "미설정");
      });
      const weights = item.weightsKg
        ? item.weightsKg.join(" / ") + " kg" + (item.unitsPerWeight ? " · 무게별 " + item.unitsPerWeight + "개" : "") +
          (item.weightListStatus ? " · " + item.weightListStatus : "")
        : "";
      return `<button type="button" class="settings-catalog-item" data-action="settings-equipment-guide" data-id="${ctx.esc(item.id)}">
        <span class="equipment-thumb">${equipmentArt(item.id)}</span>
        <span class="settings-catalog-details">
          <strong>${ctx.esc(item.name)}</strong>
          ${specifications.length ? `<span>${ctx.esc(specifications.join(" · "))}</span>` : ""}
          ${weights ? `<span>${ctx.esc(weights)}</span>` : ""}
          ${personalSettings.length ? `<span>${ctx.esc(personalSettings.join(" · "))}</span>` : ""}
        </span>
        <span class="settings-guide-button">사용법 ${ctx.icon("chevron-right", 14)}</span>
      </button>`;
    }).join("")}</div>`;
  }).join("");
}

function backupTime(value) {
  return new Intl.DateTimeFormat("ko-KR", {year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"}).format(new Date(value));
}

export function renderSettings(ctx) {
  const equipment = Object.values(ctx.catalog).filter(item => item.inventoryGroup);
  const backup = ctx.state.userSettings.backup;
  const configured = Boolean(backup.appsScriptUrl && backup.secretToken);
  const wakeSupported = screenWakeLockSupported();
  const status = currentUpload ? "백업 중" : (statusLabels[backup.lastBackupStatus] || "대기");
  return `<div class="settings-page">
    <div class="page-heading"><h1>설정</h1></div>
    <div class="settings-grid">
      <section class="panel settings-card">
        ${cardTitle(ctx, "timer", "운동 기본값")}
        ${Object.entries(defaultControls).map(entry => defaultRow(ctx, entry)).join("")}
        <div class="settings-row">
          <span id="workout-screen-label">운동 중 화면 켜두기</span>
          <button type="button" class="settings-switch" role="switch" aria-labelledby="workout-screen-label"
            aria-checked="${wakeSupported && ctx.state.userSettings.keepWorkoutScreenOn !== false}"
            data-action="workout-screen-toggle" ${wakeSupported ? "" : "disabled"}><span></span></button>
        </div>
        ${wakeSupported ? "" : '<p class="settings-description">이 브라우저에서는 화면 켜두기를 지원하지 않아요.</p>'}
      </section>
      <section class="panel settings-card">
        ${cardTitle(ctx, "file", "파일 백업 · 복원")}
        <p class="settings-description">운동 기록과 체중, 내 기구 세팅을 JSON 파일에 보관하세요.</p>
        <div class="settings-actions">
          <button type="button" class="button secondary" data-action="backup-export">${ctx.icon("download", 17)} 백업 파일 저장</button>
          <button type="button" class="button secondary" data-action="backup-import-open">${ctx.icon("upload", 17)} 백업 파일 불러오기</button>
        </div>
        <input type="file" accept=".json,application/json" id="settings-import" data-import hidden>
      </section>
      <section class="panel settings-card">
        ${cardTitle(ctx, "cloud", "Google Drive 백업")}
        <p class="settings-description">운동을 마칠 때 내 Google Drive에 기록 사본을 저장해요.</p>
        <div class="settings-row"><span id="backup-switch-label">자동 백업</span><button type="button" class="settings-switch" role="switch" aria-labelledby="backup-switch-label" aria-checked="${backup.autoBackupEnabled}" data-action="backup-toggle"><span></span></button></div>
        <div class="settings-row"><span>Apps Script</span><button type="button" class="button ghost" data-action="backup-config">${configured ? "연결 설정 수정" : "연결 설정"}</button></div>
        <div class="settings-row settings-last"><span>마지막 백업</span><div><strong>${configured || backup.pendingSync ? status : "연결 전"}</strong>${backup.lastBackupAt ? `<small>${ctx.esc(backupTime(backup.lastBackupAt))}</small>` : ""}</div></div>
        <div class="settings-actions">
          <button type="button" class="button secondary" data-action="backup-test" ${testing ? "disabled" : ""}>${testing ? "테스트 중…" : "연결 테스트"}</button>
          <button type="button" class="button secondary" data-action="${backup.pendingSync ? "backup-retry" : "backup-now"}" ${currentUpload ? "disabled" : ""}>${currentUpload ? "백업 중…" : backup.pendingSync ? "백업 다시 보내기" : "지금 바로 백업하기"}</button>
        </div>
      </section>
      <section class="panel settings-card">
        ${cardTitle(ctx, "dumbbell", "등록된 장비")}
        <button type="button" class="settings-equipment-toggle" data-action="settings-equipment" aria-expanded="${!!ctx.ui.settingsEquipment}"><span>장비 목록과 내 세팅</span><span>${equipment.length}개 ${ctx.icon("chevron-down", 17)}</span></button>
        ${ctx.ui.settingsEquipment ? equipmentList(ctx, equipment) : ""}
      </section>
    </div>
    <p class="settings-version">앱 버전 v1.8</p>
  </div>`;
}

async function post(backup, action, snapshot) {
  const url = credentialUrl(backup.appsScriptUrl);
  if (!backup.secretToken || navigator.onLine === false) throw new Error("unavailable");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, secretToken: backup.secretToken, snapshot }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal: controller.signal
    });
    if (!response.ok || (await response.json())?.ok !== true) throw new Error("backup rejected");
  } finally {
    clearTimeout(timeout);
  }
}

function requireConnection(ctx) {
  const backup = ctx.state.userSettings.backup;
  if (backup.appsScriptUrl && backup.secretToken) return true;
  connectionForm(ctx, "먼저 웹 앱 URL과 비밀 토큰을 저장하세요.");
  return false;
}

async function testConnection(ctx) {
  if (testing || !requireConnection(ctx)) return;
  testing = true;
  ctx.render();
  try {
    await post(ctx.state.userSettings.backup, "test");
    ctx.toast("Google Drive 연결을 확인했어요.");
  } catch {
    ctx.toast("연결에 실패했어요. 네트워크, 배포 URL과 토큰을 확인하세요.");
  } finally {
    testing = false;
    ctx.render();
  }
}

async function upload(ctx, notify) {
  const backup = ctx.state.userSettings.backup;
  const { appsScriptUrl, secretToken } = backup;
  backup.lastBackupStatus = "pending";
  backup.pendingSync = true;
  ctx.save();
  ctx.render();
  const isSameConnection = () => ctx.state.userSettings.backup === backup &&
    appsScriptUrl === backup.appsScriptUrl && secretToken === backup.secretToken;
  try {
    await post(backup, "backup", exportSnapshot(ctx.state));
    if (!isSameConnection()) return;
    backup.lastBackupAt = new Date().toISOString();
    backup.lastBackupStatus = "success";
    backup.pendingSync = false;
    if (notify) ctx.toast("Google Drive에 백업했어요.");
  } catch {
    if (!isSameConnection()) return;
    backup.lastBackupStatus = "failed";
    backup.pendingSync = true;
    ctx.toast("백업에 실패했어요. 기록은 이 기기에 저장되어 있어요.");
  }
  ctx.save();
}

function queueUpload(ctx, notify) {
  if (currentUpload) {
    queuedUpload = true;
    return currentUpload;
  }
  currentUpload = Promise.resolve().then(async () => {
    do {
      queuedUpload = false;
      await upload(ctx, notify);
    } while (queuedUpload);
  }).finally(() => {
    currentUpload = null;
    ctx.render();
  });
  return currentUpload;
}

export function autoBackup(ctx) {
  if (ctx.state.userSettings.backup.autoBackupEnabled) return queueUpload(ctx, false);
}

export function retryBackup(ctx) {
  if (requireConnection(ctx)) return queueUpload(ctx, true);
}

function downloadBackup(ctx) {
  const snapshot = exportSnapshot(ctx.state);
  const file = new Blob([JSON.stringify(snapshot, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gym-log-${ctx.today()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  ctx.toast("백업 파일을 내보냈어요.");
}

export async function handleImport(el, ctx) {
  const file = el.files?.[0];
  el.value = "";
  importCandidate = null;
  if (!file) return;
  try {
    const snapshot = JSON.parse(await file.text());
    const next = normalizeImport(snapshot, ctx.state);
    importCandidate = snapshot;
    ctx.modal("백업 파일로 복원할까요?", `<div class="settings-form">
      <p>이 기기의 기록을 파일에 담긴 기록으로 덮어씁니다.</p>
      <p class="settings-import-count">운동 ${next.workoutHistory.length}회 · 체중 ${next.weightLogs.length}건 · 휴식 ${next.restDays.length}일</p>
      <div class="settings-actions"><button type="button" class="button secondary" data-action="backup-restore-cancel">취소</button>
      <button type="button" class="button primary" data-action="backup-restore-confirm">덮어쓰고 복원</button></div></div>`);
  } catch {
    ctx.toast("복원할 수 없는 백업 파일이에요. 기존 기록은 그대로예요.");
  }
}

function restore(ctx) {
  if (!importCandidate) return;
  const previous = ctx.state;
  try {
    ctx.state = normalizeImport(importCandidate, previous);
    ctx.save();
  } catch {
    ctx.state = previous;
    ctx.toast("복원하지 못했어요. 파일과 기기 저장 공간을 확인하세요.");
    return;
  } finally {
    importCandidate = null;
    ctx.closeModal();
  }
  ctx.ui.workoutView = "list";
  ctx.ui.workoutIndex = null;
  ctx.go(ctx.state.activeSession ? "workout" : "settings");
  ctx.toast("백업 파일에서 기록을 복원했어요.");
}

export function handleSettings(action, el, ctx) {
  switch (action) {
    case "settings-adjust": {
      const key = el.dataset.key;
      const control = defaultControls[key];
      if (!control) break;
      const value = ctx.state.userSettings[key] ?? control.fallback;
      const next = value + Number(el.dataset.direction) * control.step;
      ctx.state.userSettings[key] = Math.min(control.max, Math.max(control.min, next));
      ctx.save();
      ctx.render();
      break;
    }
    case "workout-screen-toggle":
      ctx.state.userSettings.keepWorkoutScreenOn = ctx.state.userSettings.keepWorkoutScreenOn === false;
      ctx.save();
      ctx.render();
      break;
    case "settings-equipment-guide": {
      const item = ctx.catalog[el.dataset.id];
      if (item?.usageGuide) showEquipmentGuide(ctx, item);
      break;
    }
    case "settings-equipment":
      ctx.ui.settingsEquipment = !ctx.ui.settingsEquipment;
      ctx.render();
      break;
    case "backup-config": connectionForm(ctx); break;
    case "backup-save-config": readConnection(ctx); break;
    case "backup-test": void testConnection(ctx); break;
    case "backup-now":
    case "backup-retry": void retryBackup(ctx); break;
    case "backup-toggle": {
      const backup = ctx.state.userSettings.backup;
      if (!backup.autoBackupEnabled && !requireConnection(ctx)) break;
      backup.autoBackupEnabled = !backup.autoBackupEnabled;
      ctx.save();
      ctx.render();
      break;
    }
    case "backup-export": downloadBackup(ctx); break;
    case "backup-import-open": document.getElementById("settings-import").click(); break;
    case "backup-restore-confirm": restore(ctx); break;
    case "backup-restore-cancel":
      importCandidate = null;
      ctx.closeModal();
      break;
    default: return false;
  }
  return true;
}
