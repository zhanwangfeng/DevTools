(function () {
  var body = document.body;
  // data-music-src 仍作为启用标记；实际曲目从 assets/music/random_bg 随机选择
  if (!body.hasAttribute('data-music-src')) return;

  var trackNames = ['1.mp3', '2.mp3'];
  var scriptEl = document.currentScript;
  var musicBase = scriptEl && scriptEl.src
    ? new URL('../assets/music/random_bg/', scriptEl.src)
    : new URL('../../assets/music/random_bg/', location.href);
  var tracks = trackNames.map(function (name) { return new URL(name, musicBase).href; });
  var lastTrack = -1;

  // 弹窗文案可由 body 上的 data 属性覆盖，默认保持数学专题页的文案
  var cfg = {
    badge: body.getAttribute('data-music-badge') || 'WELCOME',
    title: body.getAttribute('data-music-title') || '欢迎来到数学动图',
    desc: body.getAttribute('data-music-desc') || '把抽象公式做成看得见、拖得动的动画。<br>点击下方按钮开始探索。',
    enter: body.getAttribute('data-music-enter') || '开始探索',
    showToggle: body.getAttribute('data-music-toggle') !== 'off',
    volume: parseFloat(body.getAttribute('data-music-volume') || '0.5'),
    storageKey: body.getAttribute('data-music-storage-key') || ''
  };

  // 背景音乐开关（与页面自己的音效开关相互独立）
  // enabled：用户偏好，落盘后下次进入页面沿用
  // wantPlay：当前是否在播放
  var enabled = true;
  if (cfg.storageKey) {
    try { enabled = localStorage.getItem(cfg.storageKey) !== 'false'; } catch (e) {}
  }
  function persistEnabled() {
    if (!cfg.storageKey) return;
    try { localStorage.setItem(cfg.storageKey, enabled ? 'true' : 'false'); } catch (e) {}
  }

  var style = document.createElement('style');
  style.textContent = [
    '.wm-overlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,9,20,.78);backdrop-filter:blur(8px);transition:opacity .3s ease;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}',
    '.wm-overlay.wm-hide{opacity:0;pointer-events:none}',
    '.wm-dialog{width:min(420px,100%);box-sizing:border-box;padding:32px 28px 26px;text-align:center;color:#eef3ff;border:1px solid rgba(124,156,255,.32);border-radius:20px;background:linear-gradient(160deg,#17213c,#0d1428);box-shadow:0 24px 70px rgba(0,0,0,.5)}',
    '.wm-badge{display:inline-block;font-size:11px;letter-spacing:2px;color:#5eead4;border:1px solid rgba(94,234,212,.35);border-radius:99px;padding:4px 12px;margin-bottom:14px}',
    '.wm-dialog h2{font-size:23px;letter-spacing:.5px;margin-bottom:12px}',
    '.wm-dialog p{font-size:13px;line-height:1.8;color:#a9b8d8;margin-bottom:22px}',
    '.wm-enter{font:600 14px inherit;cursor:pointer;border:0;border-radius:10px;padding:11px 30px;color:#08111f;background:linear-gradient(135deg,#5eead4,#7c9cff);box-shadow:0 8px 24px rgba(94,234,212,.22);transition:filter .2s,transform .2s}',
    '.wm-enter:hover{filter:brightness(1.1);transform:translateY(-1px)}',
    '.wm-toggle{position:fixed;right:18px;bottom:18px;z-index:9998;display:none;align-items:center;justify-content:center;width:42px;height:42px;border:1px solid rgba(140,170,230,.28);border-radius:50%;background:rgba(20,28,48,.9);color:#eef3ff;font-size:18px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)}',
    '.wm-toggle.wm-show{display:flex}',
    '.wm-toggle.wm-muted{opacity:.5}'
  ].join('');
  document.head.appendChild(style);

  var audio = new Audio();
  audio.loop = false;
  audio.volume = isNaN(cfg.volume) ? 0.5 : cfg.volume;
  audio.preload = 'auto';
  var wantPlay = false, nextTimer = null;

  var overlay = document.createElement('div');
  overlay.className = 'wm-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '欢迎');
  overlay.innerHTML =
    '<div class="wm-dialog">' +
      '<span class="wm-badge">' + cfg.badge + '</span>' +
      '<h2>' + cfg.title + '</h2>' +
      '<p>' + cfg.desc + '</p>' +
      '<button class="wm-enter" type="button">' + cfg.enter + '</button>' +
    '</div>';
  body.appendChild(overlay);

  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'wm-toggle';
  toggle.textContent = '♪';
  if (cfg.showToggle) body.appendChild(toggle);

  function updateToggle() {
    var muted = !enabled;
    toggle.classList.toggle('wm-muted', muted);
    toggle.setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    toggle.title = muted ? '开启声音' : '关闭声音';
    document.dispatchEvent(new CustomEvent('wm-music-change', { detail: { playing: wantPlay, enabled: enabled } }));
  }

  function clearNext() {
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
  }

  function pickTrack() {
    if (tracks.length === 1) { lastTrack = 0; return tracks[0]; }
    var index;
    if (lastTrack < 0) {
      index = Math.floor(Math.random() * tracks.length);
    } else {
      index = Math.floor(Math.random() * (tracks.length - 1));
      if (index >= lastTrack) index += 1;
    }
    lastTrack = index;
    return tracks[index];
  }

  function startPlayback() {
    audio.src = pickTrack();
    var p = audio.play();
    if (p && p.catch) p.catch(function () { wantPlay = false; updateToggle(); });
    updateToggle();
  }

  // enabled=false 时不播放；用户偏好变化即落盘
  function setEnabled(on) {
    enabled = !!on;
    persistEnabled();
    if (enabled) {
      wantPlay = true;
      clearNext();
      startPlayback();
    } else {
      wantPlay = false;
      clearNext();
      audio.pause();
      updateToggle();
    }
    return enabled;
  }

  function play() {
    if (!enabled) return;
    wantPlay = true;
    clearNext();
    startPlayback();
  }

  audio.addEventListener('ended', function () {
    if (!wantPlay) return;
    clearNext();
    var delay = 20000 + Math.random() * 20000;
    nextTimer = setTimeout(function () {
      nextTimer = null;
      if (!wantPlay) return;
      startPlayback();
    }, delay);
  });

  overlay.querySelector('.wm-enter').addEventListener('click', function () {
    overlay.classList.add('wm-hide');
    setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 320);
    toggle.classList.add('wm-show');
    play();
  });

  toggle.addEventListener('click', function () {
    setEnabled(!enabled);
  });

  // 对外暴露控制接口，便于页面把音乐开关并入自己的 UI
  window.welcomeMusic = {
    play: play,
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    isPlaying: function () { return wantPlay; }
  };

  // 初始状态广播：供后加载的页面脚本同步自己的按钮
  document.dispatchEvent(new CustomEvent('wm-music-change', { detail: { playing: wantPlay, enabled: enabled } }));
})();
