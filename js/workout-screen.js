let wakeLock = null;
let requesting = false;
let wanted = false;
let status = 'idle';

export const screenWakeLockSupported = () => Boolean(navigator.wakeLock?.request);

function showStatus() {
  const label = document.querySelector('[data-screen-wake-status]');
  if (!label) return;
  label.textContent = {
    idle: '',
    active: '화면 켜두기 사용 중',
    paused: '기기가 화면 켜두기를 허용하지 않았어요.'
  }[status];
  label.hidden = status === 'idle';
}

export async function syncWorkoutScreen(shouldStayOn) {
  wanted = shouldStayOn && !document.hidden && screenWakeLockSupported();
  if (!wanted) {
    const previous = wakeLock;
    wakeLock = null;
    status = 'idle';
    showStatus();
    await previous?.release().catch(() => {});
    return;
  }
  showStatus();
  if (requesting || wakeLock) return;

  requesting = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!wanted || document.hidden) {
      await lock.release();
      return;
    }
    wakeLock = lock;
    status = 'active';
    lock.addEventListener('release', () => {
      if (wakeLock !== lock) return;
      wakeLock = null;
      status = wanted && !document.hidden ? 'paused' : 'idle';
      showStatus();
    }, { once: true });
  } catch {
    if (wanted && !document.hidden) status = 'paused';
  } finally {
    requesting = false;
    showStatus();
  }
}
