(function () {
  var body = document.body;
  var src = body.getAttribute('data-music-src');
  if (!src) return;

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

  var audio = new Audio(src);
  audio.loop = false;
  audio.volume = 0.5;
  audio.preload = 'auto';
  var wantPlay = false, nextTimer = null;

  var overlay = document.createElement('div');
  overlay.className = 'wm-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '欢迎');
  overlay.innerHTML =
    '<div class="wm-dialog">' +
      '<span class="wm-badge">WELCOME</span>' +
      '<h2>欢迎来到数学动图</h2>' +
      '<p>把抽象公式做成看得见、拖得动的动画。<br>点击下方按钮开始探索。</p>' +
      '<button class="wm-enter" type="button">开始探索</button>' +
    '</div>';
  body.appendChild(overlay);

  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'wm-toggle';
  toggle.textContent = '♪';
  body.appendChild(toggle);

  function updateToggle() {
    var muted = !wantPlay;
    toggle.classList.toggle('wm-muted', muted);
    toggle.setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
    toggle.title = muted ? '开启声音' : '关闭声音';
  }

  function clearNext() {
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
  }

  function startPlayback() {
    if (audio.ended) audio.currentTime = 0;
    var p = audio.play();
    if (p && p.catch) p.catch(function () { wantPlay = false; updateToggle(); });
    updateToggle();
  }

  function play() {
    wantPlay = true;
    clearNext();
    startPlayback();
  }

  function pause() {
    wantPlay = false;
    clearNext();
    audio.pause();
    updateToggle();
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
    if (wantPlay) pause();
    else play();
  });
})();
