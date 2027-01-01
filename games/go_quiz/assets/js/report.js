/* 围棋思想家 · 知识问答 成绩（Canvas PNG，可下载 / 系统分享 / 复制） */
(function () {
  'use strict';

  var REPORT_W = 720;
  var REPORT_H = 960;
  var QR_QUIET = 2;
  // 二维码模块矩阵（版本 3，29×29），内容：https://codejson.cn/games/go_quiz/
  var QR_MODULES = [
    '11111110000101110111101111111',
    '10000010011111111000101000001',
    '10111010100001010000001011101',
    '10111010111110110100001011101',
    '10111010101110011011101011101',
    '10000010110010000000101000001',
    '11111110101010101010101111111',
    '00000000101110101001100000000',
    '10111110001010000100001111100',
    '00010101111001110001111110001',
    '10011111000011111110111110000',
    '00111001011101001001111111010',
    '01110110110000100111000001100',
    '11001100110100000111001110001',
    '00101110010010010100010011100',
    '00010001011000100001101110010',
    '01001010011110001101000001100',
    '11010001011111101011111110101',
    '10111011111101111100101100100',
    '10110100011011010001001100010',
    '10101111110010100100111110111',
    '00000000110000001110100011111',
    '11111110010110011101101011100',
    '10000010110110111001100010011',
    '10111010111100011000111110110',
    '10111010111010101100100001111',
    '10111010101111111101111111110',
    '10000010010101110000101101010',
    '11111110111001111100011010100'
  ];

  var FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  var C = {
    ink: '#2c2a26', muted: '#8a8274', accent: '#4f6f52',
    accentSoft: '#e8f0e6', panel: '#fffdf8', line: '#e6ddc9',
    board: '#e7cfa4', bg1: '#f7f3ea', bg2: '#efe9db',
    ok: '#2f855a', warn: '#b7791f'
  };

  function roundRect(g, x, y, w, h, r) {
    if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; }
    var rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function drawQr(g, x, y, size) {
    var n = QR_MODULES.length;
    var cell = size / (n + QR_QUIET * 2);
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, size, size);
    g.fillStyle = C.ink;
    for (var r = 0; r < n; r++) {
      var row = QR_MODULES[r];
      for (var c = 0; c < n; c++) {
        if (row.charAt(c) !== '1') continue;
        g.fillRect(x + (c + QR_QUIET) * cell, y + (r + QR_QUIET) * cell, cell + 0.6, cell + 0.6);
      }
    }
  }

  function drawStone(g, x, y, r, white) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = white ? '#ffffff' : C.ink;
    g.fill();
    if (white) { g.strokeStyle = '#cfc6b4'; g.lineWidth = 1.5; g.stroke(); }
  }

  function ratingOf(score) {
    if (score >= 95) return '棋圣';
    if (score >= 85) return '国手';
    if (score >= 70) return '棋士';
    if (score >= 50) return '棋迷';
    return '初学';
  }

  function dataUrlToBlob(url) {
    var parts = url.split(',');
    var binary = atob(parts[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }

  function buildReportCanvas(d) {
    var c = document.createElement('canvas');
    c.width = REPORT_W;
    c.height = REPORT_H;
    var g = c.getContext('2d');

    var bg = g.createLinearGradient(0, 0, 0, REPORT_H);
    bg.addColorStop(0, C.bg1);
    bg.addColorStop(1, C.bg2);
    g.fillStyle = bg;
    g.fillRect(0, 0, REPORT_W, REPORT_H);
    var glow = g.createRadialGradient(REPORT_W / 2, 30, 10, REPORT_W / 2, 30, 440);
    glow.addColorStop(0, 'rgba(79,111,82,.14)');
    glow.addColorStop(1, 'rgba(79,111,82,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, REPORT_W, 480);

    // 顶部标识
    g.textAlign = 'left';
    drawStone(g, 52, 48, 7, false);
    drawStone(g, 68, 48, 7, true);
    g.fillStyle = C.accent;
    g.font = '700 15px ' + FONT;
    g.fillText('围棋思想家 · 知识问答 · 成绩', 86, 54);
    g.textAlign = 'right';
    g.fillStyle = C.muted;
    g.font = '400 14px ' + FONT;
    g.fillText(d.dateKey, REPORT_W - 44, 54);
    g.textAlign = 'left';

    // 成绩卡片
    roundRect(g, 44, 76, REPORT_W - 88, 176, 18);
    g.fillStyle = C.panel;
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 1.5;
    g.stroke();

    g.fillStyle = C.ink;
    g.font = '800 68px ' + FONT;
    g.fillText(String(d.score), 72, 172);
    var sw = g.measureText(String(d.score)).width;
    g.fillStyle = C.muted;
    g.font = '500 18px ' + FONT;
    g.fillText(' / 100 分', 72 + sw + 6, 170);

    roundRect(g, 72, 194, 118, 34, 17);
    g.fillStyle = C.accentSoft;
    g.fill();
    g.fillStyle = C.accent;
    g.font = '700 15px ' + FONT;
    g.textAlign = 'center';
    g.fillText('评级 · ' + ratingOf(d.score), 131, 217);

    var metrics = [
      [d.right + ' / ' + d.total, '答对题数'],
      [Math.floor(d.seconds / 60) + ' 分 ' + (d.seconds % 60) + ' 秒', '答题用时'],
      [Math.max(d.prevBest, d.score) + ' 分', '历史最佳']
    ];
    g.textAlign = 'center';
    metrics.forEach(function (m, i) {
      var cx = 300 + (REPORT_W - 344) * (i + 0.5) / 3;
      g.fillStyle = i === 2 && d.isNewBest ? C.warn : C.ink;
      g.font = '800 22px ' + FONT;
      g.fillText(m[0], cx, 156);
      g.fillStyle = C.muted;
      g.font = '400 13px ' + FONT;
      g.fillText(m[1], cx, 184);
      if (i < 2) {
        g.strokeStyle = C.line;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx + (REPORT_W - 344) / 6, 124);
        g.lineTo(cx + (REPORT_W - 344) / 6, 200);
        g.stroke();
      }
    });
    g.textAlign = 'left';

    // 分类正确率
    var cardTop = 272;
    var cats = (d.catStats || []).slice().sort(function (a, b) { return b.total - a.total; }).slice(0, 9);
    var cardH = 96 + Math.max(1, cats.length) * 44;
    roundRect(g, 44, cardTop, REPORT_W - 88, cardH, 18);
    g.fillStyle = C.panel;
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 1.5;
    g.stroke();

    g.fillStyle = C.ink;
    g.font = '700 18px ' + FONT;
    g.fillText('分类正确率', 72, cardTop + 38);
    g.fillStyle = C.muted;
    g.font = '400 12px ' + FONT;
    g.textAlign = 'right';
    g.fillText('随机 ' + d.total + ' 题 · ' + d.catStats.length + ' 个分类', REPORT_W - 72, cardTop + 38);
    g.textAlign = 'left';

    cats.forEach(function (item, i) {
      var y = cardTop + 66 + i * 44;
      var name = item.name.replace(/^T\d+\s*/, '');
      g.fillStyle = C.ink;
      g.font = '600 14px ' + FONT;
      g.fillText(name, 72, y + 14);
      g.textAlign = 'right';
      g.fillStyle = C.muted;
      g.font = '600 13px ' + FONT;
      g.fillText(item.right + ' / ' + item.total, REPORT_W - 72, y + 14);
      g.textAlign = 'left';
      var bx = 72, by = y + 24, bw = REPORT_W - 144, bh = 8;
      roundRect(g, bx, by, bw, bh, 4);
      g.fillStyle = '#eee8da';
      g.fill();
      if (item.pct > 0) {
        roundRect(g, bx, by, Math.max(6, bw * item.pct / 100), bh, 4);
        g.fillStyle = item.pct >= 60 ? C.accent : C.warn;
        g.fill();
      }
    });

    // 页脚 + 二维码
    var footY = cardTop + cardH + 22;
    g.fillStyle = C.ink;
    g.font = '700 20px ' + FONT;
    g.fillText('围棋思想家 · 知识问答', 44, footY + 30);
    g.fillStyle = C.muted;
    g.font = '400 13px ' + FONT;
    g.fillText('571 条视频、856 道题浓缩成一次趣味统计挑战', 44, footY + 56);
    g.fillText('口头禅、发视频时间、人气之最……答完看依据', 44, footY + 78);
    g.fillStyle = C.accent;
    g.font = '700 16px ' + FONT;
    g.fillText('不服你也来试试', 44, footY + 110);

    var qrSize = 116;
    var qrX = REPORT_W - 44 - 8 - qrSize;
    var qrY = footY + 8;
    roundRect(g, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
    g.fillStyle = '#ffffff';
    g.fill();
    g.strokeStyle = C.line;
    g.stroke();
    drawQr(g, qrX, qrY, qrSize);
    g.textAlign = 'center';
    g.fillStyle = C.muted;
    g.font = '400 11px ' + FONT;
    g.fillText('扫码开始答题', qrX + qrSize / 2, qrY + qrSize + 22);
    g.textAlign = 'left';

    return c;
  }

  var ui = null;
  var reportState = { url: '', fileName: '', text: '' };

  function showToast(msg) {
    if (!ui) return;
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { ui.toast.classList.remove('show'); }, 2200);
  }

  function ensureUI() {
    if (ui) return ui;
    var style = document.createElement('style');
    style.textContent = [
      '.gq-report-overlay{position:fixed;inset:0;display:none;z-index:120;align-items:center;justify-content:center;padding:20px;background:rgba(44,42,38,.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}',
      '.gq-report-overlay.show{display:flex}',
      '.gq-report-card{width:min(520px,100%);display:flex;flex-direction:column;gap:14px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:20px;box-shadow:0 20px 50px rgba(44,42,38,.28);position:relative;max-height:92vh;overflow-y:auto}',
      '.gq-report-head{font-size:18px;font-weight:700;color:var(--ink)}',
      '.gq-report-close{position:absolute;top:12px;right:14px;border:0;background:transparent;font-size:24px;line-height:1;color:var(--muted);cursor:pointer;padding:2px 6px}',
      '.gq-report-close:hover{color:var(--ink)}',
      '.gq-report-preview{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--bg,#f5f1e8);max-height:58vh;overflow-y:auto}',
      '.gq-report-preview img{display:block;width:100%;height:auto;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto;pointer-events:auto;touch-action:auto}',
      '.gq-report-actions{display:flex;gap:8px;flex-wrap:wrap}',
      '.gq-report-actions button{flex:1 1 0;min-width:100px;padding:9px 10px;font-size:13px;border-radius:999px;border:1px solid var(--line);background:#f1ece0;color:var(--ink);font-family:inherit;font-weight:600;cursor:pointer;transition:background .15s}',
      '.gq-report-actions button:hover{background:#e7e1d2}',
      '.gq-report-actions .gq-report-primary{background:var(--accent);border-color:var(--accent);color:#fff}',
      '.gq-report-actions .gq-report-primary:hover{filter:brightness(1.07)}',
      '.gq-report-hint{display:none;margin:0;font-size:12px;line-height:1.6;color:var(--muted)}',
      '.gq-report-hint.show{display:block}',
      '.gq-report-toast{position:fixed;left:50%;bottom:34px;z-index:200;transform:translate(-50%,14px);opacity:0;pointer-events:none;padding:10px 18px;border-radius:10px;font-size:13px;background:rgba(44,42,38,.96);color:#fff;box-shadow:0 12px 32px rgba(44,42,38,.28);transition:opacity .2s,transform .2s}',
      '.gq-report-toast.show{opacity:1;transform:translate(-50%,0)}',
      '@media(max-width:640px){.gq-report-actions{flex-direction:column}.gq-report-actions button{width:100%}}'
    ].join('\n');
    document.head.appendChild(style);

    var overlay = document.createElement('div');
    overlay.className = 'gq-report-overlay';
    var card = document.createElement('div');
    card.className = 'gq-report-card';
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'gq-report-close';
    close.textContent = '×';
    close.setAttribute('aria-label', '关闭');
    var head = document.createElement('div');
    head.className = 'gq-report-head';
    head.textContent = '本局成绩';
    var preview = document.createElement('div');
    preview.className = 'gq-report-preview';
    var img = document.createElement('img');
    img.alt = '围棋思想家知识问答成绩图预览';
    preview.appendChild(img);
    var actions = document.createElement('div');
    actions.className = 'gq-report-actions';
    var btnDownload = document.createElement('button');
    btnDownload.type = 'button';
    btnDownload.className = 'gq-report-primary';
    btnDownload.textContent = '下载成绩图';
    var btnShare = document.createElement('button');
    btnShare.type = 'button';
    btnShare.textContent = '系统分享';
    var btnCopy = document.createElement('button');
    btnCopy.type = 'button';
    btnCopy.textContent = '复制图片';
    actions.append(btnDownload, btnShare, btnCopy);
    var hint = document.createElement('p');
    hint.className = 'gq-report-hint';
    card.append(close, head, preview, actions, hint);
    overlay.appendChild(card);
    var toast = document.createElement('div');
    toast.className = 'gq-report-toast';
    document.body.append(overlay, toast);

    close.addEventListener('click', function () { overlay.classList.remove('show'); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.classList.remove('show'); });
    btnDownload.addEventListener('click', function () {
      if (!reportState.url) return;
      try {
        var link = document.createElement('a');
        link.download = reportState.fileName;
        link.href = reportState.url;
        document.body.appendChild(link);
        link.click();
        link.remove();
        showToast('成绩图已保存');
      } catch (e) { showToast('保存失败'); }
    });
    btnShare.addEventListener('click', function () { shareReportImage(hint); });
    btnCopy.addEventListener('click', copyReportImage);

    ui = { overlay: overlay, img: img, hint: hint, toast: toast };
    return ui;
  }

  function shareReportImage(hint) {
    if (!reportState.url) return;
    function fail(msg) { hint.textContent = msg; hint.classList.add('show'); }
    if (!navigator.share) { fail('当前浏览器不支持系统分享：可长按上方图片分享。'); return; }
    var title = '围棋思想家 · 知识问答成绩';
    var text = reportState.text;
    var pageUrl = /^https?:\/\//.test(location.href) ? location.href : '';
    var textPayload = { title: title, text: text };
    if (pageUrl) textPayload.url = pageUrl; else textPayload.text += ' ' + location.href;

    var file = null;
    try { file = new File([dataUrlToBlob(reportState.url)], reportState.fileName, { type: 'image/png' }); }
    catch (e) { file = null; }
    var payload = textPayload;
    if (file) {
      try { if (!navigator.canShare || navigator.canShare({ files: [file] })) payload = { title: title, text: text, files: [file] }; }
      catch (e) { /* 不支持带文件分享 */ }
    }
    function onFail(err) {
      if (err && err.name === 'AbortError') return;
      if (payload.files) {
        var retry = navigator.share(textPayload);
        if (retry && retry.catch) retry.catch(function (e2) { if (e2 && e2.name !== 'AbortError') fail('系统分享未打开：可长按上方图片分享。'); });
        return;
      }
      fail('系统分享未打开：可长按上方图片分享，或点浏览器右上角菜单分享。');
    }
    try {
      var result = navigator.share(payload);
      if (result && result.catch) result.catch(onFail);
    } catch (e) { onFail(e); }
  }

  function copyReportImage() {
    if (!reportState.url || !navigator.clipboard || !window.ClipboardItem) { showToast('暂不支持复制'); return; }
    try {
      var item = new ClipboardItem({ 'image/png': dataUrlToBlob(reportState.url) });
      var result = navigator.clipboard.write([item]);
      if (result && result.then) {
        result.then(function () { showToast('成绩图已复制'); }).catch(function (err) {
          showToast(err && err.name === 'NotAllowedError' ? '浏览器未授权剪贴板，请改用下载' : '复制失败');
        });
      }
    } catch (e) { showToast('复制失败'); }
  }

  function openReport(d) {
    var ui = ensureUI();
    var now = new Date();
    var dateKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    d.dateKey = dateKey;
    try { reportState.url = buildReportCanvas(d).toDataURL('image/png'); }
    catch (e) { showToast('成绩图生成失败'); return; }
    var hash = 0;
    for (var i = 0; i < reportState.url.length; i += 97) hash = (hash * 31 + reportState.url.charCodeAt(i)) | 0;
    var fp = (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6);
    reportState.fileName = '围棋思想家问答成绩-' + dateKey + '-' + fp + '.png';
    reportState.text = '围棋思想家知识问答 · ' + d.score + ' 分（答对 ' + d.right + '/' + d.total + ' 题 · ' + ratingOf(d.score)
      + '），用时 ' + Math.floor(d.seconds / 60) + ' 分 ' + (d.seconds % 60) + ' 秒';
    ui.img.src = reportState.url;
    ui.hint.classList.remove('show');
    ui.hint.textContent = '';
    ui.overlay.classList.add('show');
  }

  window.GO_QUIZ_REPORT = { open: openReport };
})();
