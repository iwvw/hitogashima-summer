// 游戏化 DOM 界面：开始/暂停浮层、HUD（罗盘、区域名、准星、调查提示与卡片、提示条）。
// 所有可见元素都在 template.html 中静态声明，此处只负责状态切换与内容更新。

const PPD = 2.4; // 罗盘：每度 2.4px
const COMPASS_CYCLE = 360 * PPD;
const CARDINALS = {
  0: ['北', 'north'], 45: ['北東', 'major'], 90: ['東', 'major'], 135: ['南東', 'major'],
  180: ['南', 'major'], 225: ['南西', 'major'], 270: ['西', 'major'], 315: ['北西', 'major'],
};

export function createHUD(handlers = {}) {
  const $ = (id) => document.getElementById(id);
  const ui = $('ui');
  const strip = $('compass-strip');
  const compass = $('compass');
  const zoneEl = $('zone');
  const zoneJp = $('zone-jp');
  const zoneEn = $('zone-en');
  const promptEl = $('prompt');
  const promptText = $('prompt-text');
  const inspectEl = $('inspect');
  const inspectKicker = $('inspect-kicker');
  const inspectTitle = $('inspect-title');
  const inspectText = $('inspect-text');
  const toastEl = $('toast');

  let compassCenter = 150;
  let zoneKey = '';
  let promptId = '';
  let toastTimer = 0;

  // ---- 罗盘刻度与方位 ----
  const frag = document.createDocumentFragment();
  for (let a = -360; a <= 720; a += 15) {
    const pos = (a + 360) * PPD;
    const mod = ((a % 360) + 360) % 360;
    const tick = document.createElement('span');
    tick.className = 'cp-tick' + (mod % 90 === 0 ? ' major' : '');
    tick.style.left = `${pos}px`;
    frag.appendChild(tick);
    if (CARDINALS[mod]) {
      const lab = document.createElement('span');
      lab.className = 'cp-label ' + CARDINALS[mod][1];
      lab.textContent = CARDINALS[mod][0];
      lab.style.left = `${pos}px`;
      frag.appendChild(lab);
    }
  }
  strip.appendChild(frag);

  function layout() {
    const w = compass.clientWidth || 300;
    compassCenter = w / 2;
  }
  function updateCompass(yaw) {
    const bearing = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
    const tx = compassCenter - (bearing + 360) * PPD;
    strip.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
  }

  function setState(state) {
    ui.dataset.state = state;
    if (state === 'playing') {
      layout();
    } else {
      promptId = '';
      promptEl.classList.add('off');
      if (state !== 'playing') {
        ui.dataset.inspect = '0';
        inspectEl.classList.add('hidden');
      }
    }
  }

  function setZone(zone) {
    const key = zone.jp;
    if (key === zoneKey) return;
    zoneKey = key;
    zoneJp.textContent = zone.jp;
    zoneEn.textContent = zone.en;
    zoneEl.classList.remove('zone-in');
    void zoneEl.offsetWidth;
    zoneEl.classList.add('zone-in');
  }

  function setPrompt(poi) {
    if (!poi) {
      if (promptId !== '') { promptId = ''; promptEl.classList.add('off'); }
      return;
    }
    if (poi.id === promptId) return;
    promptId = poi.id;
    promptText.textContent = poi.prompt;
    promptEl.classList.remove('off');
  }

  function showInspect(poi) {
    inspectKicker.textContent = poi.kicker || 'DAITO ISLAND';
    inspectTitle.textContent = poi.title;
    inspectText.textContent = poi.text;
    ui.dataset.inspect = '1';
    inspectEl.classList.remove('hidden');
    promptId = '';
    promptEl.classList.add('off');
  }
  function hideInspect() {
    ui.dataset.inspect = '0';
    inspectEl.classList.add('hidden');
  }

  function toast(msg, ms = 1700) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---- 按钮绑定 ----
  const bind = (id, fn) => {
    const el = $(id);
    if (!el || typeof fn !== 'function') return;
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { el.blur(); } catch {}
      fn();
    });
  };
  bind('btn-start', handlers.onStart);
  bind('btn-orbit', handlers.onOrbit);
  bind('btn-resume', handlers.onResume);
  bind('btn-to-orbit', handlers.onOrbit);
  bind('btn-restart', handlers.onRestart);
  bind('btn-mobile-pause', handlers.onPause);
  bind('btn-mobile-orbit', handlers.onOrbit);
  bind('btn-mobile-fp', handlers.onMobileFP);
  promptEl.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handlers.onPromptClick?.();
  });
  inspectEl.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handlers.onCloseInspect?.();
  });
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', layout);

  return {
    root: ui,
    setState, setZone, setPrompt, showInspect, hideInspect, toast, updateCompass, layout,
    get state() { return ui.dataset.state; },
  };
}
