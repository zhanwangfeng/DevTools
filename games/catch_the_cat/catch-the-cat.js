/*
 * Catch The Cat —— 围住小猫（纯前端 Canvas 小游戏，无外部依赖）
 * 用法：页面中放置 <div id="catch-the-cat"></div>，本脚本自动挂载。
 * 棋盘：11×11 圆点蜂窝布局（奇数行右移半格，六邻接），浅蓝柔和卡片风格；
 * 玩法：玩家点击空圆点放置障碍，小猫每回合沿最短路径逃向边界；
 *       把小猫的出路全部堵死（到边界距离变为无穷大）即获胜，小猫踏上边界则逃脱。
 * 评分：胜利时统计围住区域内未点亮格子数（含小猫所在格），越少得分越高（1000 - (格数-1)*20）。
 */
(function () {
  "use strict";

  const ROOT_ID = "catch-the-cat";
  const ROWS = 11, COLS = 11;     // 11 行 × 11 列（蜂窝交错排列）
  const PREBLOCK_MIN = 8;         // 开局随机预埋障碍数下限
  const PREBLOCK_MAX = 12;        // 开局随机预埋障碍数上限（含）
  const CELL = 46;                // 水平格距（逻辑像素）
  const ROW_H = CELL * 0.866;     // 蜂窝行距（√3/2）
  const PAD = 0;                  // 地图贴边，无内边距
  const R = CELL * 0.46;          // 圆形格子半径
  const BOARD_W = COLS * CELL + CELL * 0.5 + PAD * 2;
  const BOARD_H = (ROWS - 1) * ROW_H + CELL + PAD * 2;
  const CR = (ROWS - 1) / 2 | 0;  // 小猫出生行（中心）
  const CC = (COLS - 1) / 2 | 0;  // 小猫出生列（中心）

  // 六邻接（odd-r 偏移：奇数行向右错开半格）
  function neighbors(r, c) {
    const odd = r & 1;
    return [
      [r, c - 1], [r, c + 1],
      [r - 1, c - 1 + odd], [r - 1, c + odd],
      [r + 1, c - 1 + odd], [r + 1, c + odd]
    ];
  }
  const isBorder = (r, c) => r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
  function centerX(r, c) { return PAD + R + (c + (r & 1 ? 0.5 : 0)) * CELL; }
  function centerY(r) { return PAD + R + r * ROW_H; }

  // 柔和配色（与截图一致）
  const EMPTY_FILL = "#f5f7fd";
  const HOVER_FILL = "#e2eafa";
  const BLOCK_FILL = "#94b0e8";

  // 卡通小猫配色
  const CAT_BODY = "#f7a8b8";     // 粉色身体
  const CAT_BODY_DK = "#ef8ba1";  // 深粉描边/耳朵内
  const CAT_WHITE = "#ffffff";    // 脸部/肚皮
  const CAT_DARK = "#3b3b46";     // 眼睛/线条

  // 卡通小猫（Canvas 矢量绘制，居中，直径约 2r）
  function drawCat(ctx, x, y, r) {
    const s = r / 23; // 以 23 为基准半径缩放
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(0, -14); // 局部原点设在肚皮中心 (0,14)
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // 尾巴
    ctx.strokeStyle = CAT_BODY;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(14, 8);
    ctx.quadraticCurveTo(24, 6, 22, -4);
    ctx.stroke();

    // 身体（椭圆）
    ctx.fillStyle = CAT_BODY;
    ctx.beginPath();
    ctx.ellipse(0, 12, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // 肚皮
    ctx.fillStyle = CAT_WHITE;
    ctx.beginPath();
    ctx.ellipse(0, 14, 7.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 爪子
    ctx.fillStyle = CAT_BODY;
    [-6, 6].forEach((px) => {
      ctx.beginPath();
      ctx.ellipse(px, 20, 4.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = CAT_BODY_DK;
    ctx.lineWidth = 1;
    [-6, 6].forEach((px) => {
      ctx.beginPath();
      ctx.moveTo(px, 18.5);
      ctx.lineTo(px, 21);
      ctx.stroke();
    });

    // 耳朵（先画，压在头后面）
    ctx.fillStyle = CAT_BODY;
    [[-9, -14, -0.5], [9, -14, 0.5]].forEach(([ex, ey, rot]) => {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-5, 4);
      ctx.lineTo(0, -7);
      ctx.lineTo(5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = CAT_BODY_DK;
      ctx.beginPath();
      ctx.moveTo(-2.4, 2.6);
      ctx.lineTo(0, -3.4);
      ctx.lineTo(2.4, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = CAT_BODY;
      ctx.restore();
    });

    // 头（圆）
    ctx.fillStyle = CAT_BODY;
    ctx.beginPath();
    ctx.arc(0, -4, 12, 0, Math.PI * 2);
    ctx.fill();
    // 脸部白斑（下半）
    ctx.fillStyle = CAT_WHITE;
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 9.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = CAT_DARK;
    [-4.5, 4.5].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    // 眼睛高光
    ctx.fillStyle = "#ffffff";
    [-5.1, 3.9].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -5.6, 0.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // 鼻子 + 嘴
    ctx.fillStyle = CAT_BODY_DK;
    ctx.beginPath();
    ctx.moveTo(0, -1.6);
    ctx.lineTo(-1.4, -3);
    ctx.lineTo(1.4, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = CAT_DARK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -1.4);
    ctx.quadraticCurveTo(-1.5, 1, -3.2, -0.4);
    ctx.moveTo(0, -1.4);
    ctx.quadraticCurveTo(1.5, 1, 3.2, -0.4);
    ctx.stroke();

    // 腮红
    ctx.fillStyle = "rgba(240, 110, 140, 0.4)";
    [-7.5, 7.5].forEach((ex) => {
      ctx.beginPath();
      ctx.ellipse(ex, -1, 2.4, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 胡须
    ctx.strokeStyle = "rgba(59, 59, 70, 0.55)";
    ctx.lineWidth = 0.9;
    [[-3, -3], [-2, -1], [-1, 1]].forEach(([ly, ry]) => {
      ctx.beginPath();
      ctx.moveTo(-9, ly);
      ctx.lineTo(-15, ly - 1);
      ctx.moveTo(9, ry);
      ctx.lineTo(15, ry - 1);
      ctx.stroke();
    });

    ctx.restore();
  }

  // 注入弹框样式（一次性）
  function injectStyles() {
    if (document.getElementById("ctc-modal-style")) return;
    const style = document.createElement("style");
    style.id = "ctc-modal-style";
    style.textContent = `
.ctc-stage { position: relative; }
.ctc-canvas { -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; touch-action: manipulation; }
.ctc-modal {
  position: fixed; inset: 0; display: none;
  align-items: center; justify-content: center; padding: 20px;
  background: rgba(74, 91, 125, 0.32);
  backdrop-filter: blur(3px);
  z-index: 90;
}
.ctc-modal.show { display: flex; }
.ctc-modal-card {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  background: #fdfdfe;
  border: 1px solid #dbe4f5;
  border-radius: 20px;
  padding: 26px 28px 24px;
  box-shadow: 0 12px 32px rgba(100, 130, 190, 0.18);
  width: min(340px, 100%);
}
.ctc-modal-title {
  font-size: 24px; font-weight: 700; color: #4a5b7d; letter-spacing: 1px;
}
.ctc-modal.show.ctc-won .ctc-modal-title { color: #2fa877; }
.ctc-modal-desc { font-size: 14px; color: #8a97b0; }
.ctc-modal-score {
  display: none; font-size: 14px; color: #4a5b7d; line-height: 1.7; text-align: center;
  background: #f2f6ff; border: 1px solid #dbe4f5; border-radius: 12px;
  padding: 10px 18px;
}
.ctc-modal-score b { font-size: 22px; color: #2fa877; }
.ctc-modal-score .ctc-rating { display: block; font-size: 13px; font-weight: 600; color: #8a97b0; }
.ctc-modal-actions { display: flex; gap: 10px; margin-top: 6px; width: 100%; }
.ctc-modal-btn {
  flex: 1; min-width: 0; padding: 9px 14px; white-space: nowrap;
  font-size: 14px; font-weight: 600; color: #4a5b7d;
  background: #e3ebf9; border: 1px solid transparent; border-radius: 999px;
  cursor: pointer; transition: background 0.15s, transform 0.1s;
}
.ctc-modal-btn:hover { background: #d4e0f4; }
.ctc-modal-btn:active { transform: scale(0.97); }
.ctc-modal-cancel { background: #fdfdfe; border-color: #dbe4f5; color: #8a97b0; }
.ctc-modal-cancel:hover { background: #f2f5fc; }
.ctc-modal-report { background: #2fa877; border-color: #2fa877; color: #fff; }
.ctc-modal-report:hover { background: #279366; }
.ctc-report-overlay {
  position: fixed; inset: 0; display: none; z-index: 100;
  align-items: center; justify-content: center; padding: 20px;
  background: rgba(74, 91, 125, .45); backdrop-filter: blur(3px);
}
.ctc-report-overlay.show { display: flex; }
.ctc-report-card {
  width: min(520px, 100%); display: flex; flex-direction: column; gap: 14px;
  background: #fdfdfe; border: 1px solid #dbe4f5; border-radius: 20px;
  padding: 20px; box-shadow: 0 20px 50px rgba(74, 91, 125, .28);
  position: relative; max-height: 92vh; overflow-y: auto;
}
.ctc-report-head { font-size: 18px; font-weight: 700; color: #4a5b7d; }
.ctc-report-close {
  position: absolute; top: 12px; right: 14px; border: none; background: transparent;
  font-size: 24px; line-height: 1; color: #8a97b0; cursor: pointer; padding: 2px 6px;
}
.ctc-report-close:hover { color: #4a5b7d; }
.ctc-report-preview {
  border: 1px solid #dbe4f5; border-radius: 12px; overflow: hidden;
  background: #eef3fc; max-height: 58vh; overflow-y: auto;
}
.ctc-report-preview img {
  display: block; width: 100%; height: auto;
  -webkit-touch-callout: default; -webkit-user-select: auto; user-select: auto;
  pointer-events: auto; touch-action: auto;
}
.ctc-report-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.ctc-report-actions button {
  flex: 1 1 0; min-width: 100px; padding: 9px 10px; font-size: 13px;
  border-radius: 999px; border: 1px solid #dbe4f5; background: #e3ebf9;
  color: #4a5b7d; font-family: inherit; font-weight: 600; cursor: pointer;
  transition: background .15s;
}
.ctc-report-actions button:hover { background: #d4e0f4; }
.ctc-report-actions .ctc-report-primary { background: #2fa877; border-color: #2fa877; color: #fff; }
.ctc-report-actions .ctc-report-primary:hover { background: #279366; }
.ctc-report-hint { display: none; margin: 0; font-size: 12px; line-height: 1.6; color: #8a97b0; }
.ctc-report-hint.show { display: block; }
.ctc-toast {
  position: fixed; left: 50%; bottom: 34px; z-index: 200; transform: translate(-50%, 14px);
  opacity: 0; pointer-events: none; padding: 10px 18px; border-radius: 10px;
  font-size: 13px; background: rgba(74, 91, 125, .96); color: #fff;
  box-shadow: 0 12px 32px rgba(74, 91, 125, .28); transition: opacity .2s, transform .2s;
}
.ctc-toast.show { opacity: 1; transform: translate(-50%, 0); }
@media (max-width: 640px) {
  .ctc-report-actions { flex-direction: column; }
  .ctc-report-actions button { width: 100%; }
}
`;
    document.head.appendChild(style);
  }

  // ===== 战报分享：生成本局 PNG 战报，可下载 / 系统分享 / 复制 =====
  const REPORT_W = 720;
  const REPORT_QR_QUIET = 2;
  // 二维码模块矩阵（版本 3，29×29），内容：https://codejson.cn/games/catch_the_cat/
  const REPORT_QR_MODULES = [
    '11111110010110001111101111111',
    '10000010011101011000101000001',
    '10111010111100101000001011101',
    '10111010101111101100001011101',
    '10111010110000011011101011101',
    '10000010111010011000101000001',
    '11111110101010101010101111111',
    '00000000111010111001100000000',
    '10111110001111110100001111100',
    '01100001111110101001111110001',
    '01010010000000110110111110000',
    '01011100011010010001111111010',
    '00110011101001000111000001100',
    '01101000100011001111001110001',
    '11110110010111110100010011100',
    '01101100110010111001101110010',
    '11000011001100011101000001100',
    '10001100111101001011111110101',
    '10010111011101111110101100100',
    '10110000101101001001001100010',
    '10111111010010101100111110111',
    '00000000101010011010100011111',
    '11111110001000010011101011100',
    '10000010100110110001100010010',
    '10111010111000000100111110111',
    '10111010110111101000100001111',
    '10111010100111011001111111110',
    '10000010010011000010101101010',
    '11111110111110010100011010100'
  ];

  function drawReportQr(g, x, y, size) {
    const n = REPORT_QR_MODULES.length;
    const cell = size / (n + REPORT_QR_QUIET * 2);
    g.fillStyle = "#ffffff";
    g.fillRect(x, y, size, size);
    g.fillStyle = "#4a5b7d";
    for (let r = 0; r < n; r++) {
      const row = REPORT_QR_MODULES[r];
      for (let c = 0; c < n; c++) {
        if (row.charAt(c) !== "1") continue;
        g.fillRect(x + (c + REPORT_QR_QUIET) * cell, y + (r + REPORT_QR_QUIET) * cell, cell + 0.6, cell + 0.6);
      }
    }
  }

  function reportRoundRect(g, x, y, w, h, r) {
    if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; }
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function dataUrlToBlob(url) {
    const parts = url.split(",");
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: "image/png" });
  }

  function buildReportCanvas(d) {
    const F = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    const H = 940;
    const c = document.createElement("canvas");
    c.width = REPORT_W;
    c.height = H;
    const g = c.getContext("2d");

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#eef3fc");
    bg.addColorStop(1, "#f8faff");
    g.fillStyle = bg;
    g.fillRect(0, 0, REPORT_W, H);
    const glow = g.createRadialGradient(REPORT_W / 2, 40, 10, REPORT_W / 2, 40, 460);
    glow.addColorStop(0, "rgba(148,176,232,.28)");
    glow.addColorStop(1, "rgba(148,176,232,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, REPORT_W, 560);

    // 顶部标识
    g.fillStyle = "#94b0e8";
    g.font = `600 14px ${F}`;
    g.fillText("CATCH THE CAT · 战报", 44, 54);
    g.textAlign = "right";
    g.fillStyle = "#8a97b0";
    g.font = `400 14px ${F}`;
    g.fillText(d.dateKey, REPORT_W - 44, 54);
    g.textAlign = "left";

    // 成绩卡片
    reportRoundRect(g, 44, 76, REPORT_W - 88, 118, 18);
    g.fillStyle = "#ffffff";
    g.fill();
    g.strokeStyle = "#dbe4f5";
    g.lineWidth = 1.5;
    g.stroke();
    const metrics = [[d.scoreInfo.score, "本局得分"], [d.scoreInfo.free, "围住格数"], [d.moves, "落子数"]];
    metrics.forEach(([val, label], i) => {
      const cx = 44 + (REPORT_W - 88) * (i + 0.5) / 3;
      g.textAlign = "center";
      g.fillStyle = i === 0 ? "#2fa877" : "#4a5b7d";
      g.font = `800 32px ${F}`;
      g.fillText(String(val), cx, 134);
      g.fillStyle = "#8a97b0";
      g.font = `400 13px ${F}`;
      g.fillText(label, cx, 166);
    });
    g.textAlign = "center";
    g.fillStyle = "#2fa877";
    g.font = `600 15px ${F}`;
    g.fillText(d.scoreInfo.rating + " · 围得越紧分数越高", REPORT_W / 2, 232);

    // 终局棋盘快照
    const boardTop = 258;
    reportRoundRect(g, 44, boardTop, REPORT_W - 88, 480, 18);
    g.fillStyle = "#ffffff";
    g.fill();
    g.strokeStyle = "#dbe4f5";
    g.stroke();
    const s = Math.min((REPORT_W - 88 - 40) / BOARD_W, (480 - 40) / BOARD_H);
    const ox = (REPORT_W - BOARD_W * s) / 2;
    const oy = boardTop + (480 - BOARD_H * s) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let col = 0; col < COLS; col++) {
        g.beginPath();
        g.arc(ox + centerX(r, col) * s, oy + centerY(r) * s, R * s, 0, Math.PI * 2);
        g.fillStyle = d.blocked[r][col] ? BLOCK_FILL : EMPTY_FILL;
        g.fill();
      }
    }
    drawCat(g, ox + centerX(d.catPos[0], d.catPos[1]) * s, oy + centerY(d.catPos[0]) * s, R * s);

    // 页脚 + 二维码（左对齐与面板左边缘 x=44 对齐）
    const footY = boardTop + 480 + 20;
    g.textAlign = "left";
    g.fillStyle = "#4a5b7d";
    g.font = `700 18px ${F}`;
    g.fillText("围住小猫 · Catch The Cat", 44, footY + 28);
    g.fillStyle = "#8a97b0";
    g.font = `400 13px ${F}`;
    g.fillText("点击圆点放置障碍，堵住小猫通往边界的所有路线", 44, footY + 52);
    g.fillText("点小猫可重置 · 围住越少空格，得分越高", 44, footY + 72);
    g.fillStyle = "#2fa877";
    g.font = `700 15px ${F}`;
    g.fillText("不服你也来试试", 44, footY + 98);
    const qrSize = 116;
    const qrX = REPORT_W - 44 - 8 - qrSize;
    const qrY = footY + 10;
    reportRoundRect(g, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
    g.fillStyle = "#ffffff";
    g.fill();
    g.strokeStyle = "#dbe4f5";
    g.stroke();
    drawReportQr(g, qrX, qrY, qrSize);
    g.textAlign = "center";
    g.fillStyle = "#8a97b0";
    g.font = `400 11px ${F}`;
    g.fillText("扫码打开游戏", qrX + qrSize / 2, qrY + qrSize + 22);
    g.textAlign = "left";

    return c;
  }

  let reportUI = null;
  let reportState = { url: "", fileName: "", savedName: "" };

  function showToast(msg) {
    if (!reportUI) return;
    reportUI.toast.textContent = msg;
    reportUI.toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => reportUI.toast.classList.remove("show"), 2200);
  }

  function ensureReportUI() {
    if (reportUI) return reportUI;
    const overlay = document.createElement("div");
    overlay.className = "ctc-report-overlay";
    const card = document.createElement("div");
    card.className = "ctc-report-card";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "ctc-report-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "关闭");
    const head = document.createElement("div");
    head.className = "ctc-report-head";
    head.textContent = "本局战报";
    const preview = document.createElement("div");
    preview.className = "ctc-report-preview";
    const img = document.createElement("img");
    img.alt = "围住小猫战报图预览";
    preview.appendChild(img);
    const actions = document.createElement("div");
    actions.className = "ctc-report-actions";
    const btnDownload = document.createElement("button");
    btnDownload.type = "button";
    btnDownload.className = "ctc-report-primary";
    btnDownload.textContent = "下载战报图";
    const btnShare = document.createElement("button");
    btnShare.type = "button";
    btnShare.textContent = "系统分享";
    const btnCopy = document.createElement("button");
    btnCopy.type = "button";
    btnCopy.textContent = "复制图片";
    actions.append(btnDownload, btnShare, btnCopy);
    const hint = document.createElement("p");
    hint.className = "ctc-report-hint";
    card.append(close, head, preview, actions, hint);
    overlay.appendChild(card);
    const toast = document.createElement("div");
    toast.className = "ctc-toast";
    document.body.append(overlay, toast);

    close.addEventListener("click", () => overlay.classList.remove("show"));
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.classList.remove("show"); });
    btnDownload.addEventListener("click", () => {
      if (!reportState.url) return;
      try {
        const link = document.createElement("a");
        link.download = reportState.fileName;
        link.href = reportState.url;
        document.body.appendChild(link);
        link.click();
        link.remove();
        reportState.savedName = reportState.fileName;
        showToast("战报图已保存");
      } catch (e) { showToast("保存失败"); }
    });
    btnShare.addEventListener("click", () => shareReportImage(hint));
    btnCopy.addEventListener("click", () => copyReportImage());

    reportUI = { overlay, img, hint, toast };
    return reportUI;
  }

  function shareReportImage(hint) {
    if (!reportState.url) return;
    const fail = (msg) => {
      hint.textContent = msg;
      hint.classList.add("show");
    };
    if (!navigator.share) { fail("当前浏览器不支持系统分享：可长按上方图片分享。"); return; }
    const title = "围住小猫 · 战报";
    const text = reportState.text || "围住小猫战报";
    const pageUrl = /^https?:\/\//.test(location.href) ? location.href : "";
    const textPayload = { title, text };
    if (pageUrl) textPayload.url = pageUrl; else textPayload.text += " " + location.href;

    let file = null;
    try { file = new File([dataUrlToBlob(reportState.url)], reportState.fileName, { type: "image/png" }); } catch (e) { file = null; }
    let payload = textPayload;
    if (file) {
      try {
        if (!navigator.canShare || navigator.canShare({ files: [file] })) payload = { title, text, files: [file] };
      } catch (e) { /* 不支持带文件分享 */ }
    }
    const fallback = () => fail("系统分享未打开：可长按上方图片分享，或点浏览器右上角菜单分享。");
    const onFail = (err) => {
      if (err && err.name === "AbortError") return;
      if (payload.files) {
        const retry = navigator.share(textPayload);
        if (retry && retry.catch) retry.catch((e2) => { if (e2 && e2.name === "AbortError") return; fallback(); });
        return;
      }
      fallback();
    };
    try {
      const result = navigator.share(payload);
      if (result && result.catch) result.catch(onFail);
    } catch (e) { onFail(e); }
  }

  function copyReportImage() {
    if (!reportState.url || !navigator.clipboard || !window.ClipboardItem) { showToast("暂不支持复制"); return; }
    try {
      const item = new ClipboardItem({ "image/png": dataUrlToBlob(reportState.url) });
      const result = navigator.clipboard.write([item]);
      if (result && result.then) {
        result.then(() => showToast("战报图已复制")).catch((err) => {
          showToast(err && err.name === "NotAllowedError" ? "浏览器未授权剪贴板，请改用下载" : "复制失败");
        });
      }
    } catch (e) { showToast("复制失败"); }
  }

  function openReportPreview(d) {
    if (!d) return;
    const ui = ensureReportUI();
    try {
      reportState.url = buildReportCanvas(d).toDataURL("image/png");
    } catch (e) { showToast("战报生成失败"); return; }
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    let hash = 0;
    for (let i = 0; i < reportState.url.length; i += 97) hash = (hash * 31 + reportState.url.charCodeAt(i)) | 0;
    const fp = (hash >>> 0).toString(16).padStart(8, "0").slice(0, 6);
    reportState.fileName = `围住小猫战报-${dateKey}-${fp}.png`;
    reportState.text = `围住小猫 · 得分 ${d.scoreInfo.score}（围住 ${d.scoreInfo.free} 格 · ${d.scoreInfo.rating}），落子 ${d.moves} 步`;
    ui.img.src = reportState.url;
    ui.hint.classList.remove("show");
    ui.hint.textContent = "";
    ui.overlay.classList.add("show");
  }

  function init(root) {
    if (!root) return;
    injectStyles();

    const box = document.createElement("div");
    box.className = "ctc";
    const stage = document.createElement("div");
    stage.className = "ctc-stage";
    const canvas = document.createElement("canvas");
    canvas.className = "ctc-canvas";
    stage.appendChild(canvas);
    box.appendChild(stage);
    root.appendChild(box);

    const ctx = canvas.getContext("2d");

    const blocked = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
    let catPos = [CR, CC];
    let state = "playing"; // playing | won | lost | animating
    let anim = null;       // {fr,fc,tr,tc,t0,onDone}
    let hover = null;
    let scale = 1;
    let moves = 0;

    // 开局随机预埋几道障碍（标准玩法：小猫出生时棋盘上已立着几道围栏）
    function preBlock(n) {
      const pool = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (r === CR && c === CC) continue;
          if (Math.abs(r - CR) + Math.abs(c - CC) < 2) continue; // 给小猫留出活动空间
          pool.push([r, c]);
        }
      }
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      pool.slice(0, n).forEach(([r, c]) => (blocked[r][c] = true));
    }

    function resize() {
      // 以 canvas 直接父容器（stage）的真实可用宽度为准，避免被两侧按钮挤压而失真
      const avail = stage.clientWidth || root.clientWidth;
      const cssW = Math.max(240, Math.min(avail, 500));
      const cssH = cssW * (BOARD_H / BOARD_W); // 锁定棋盘原始宽高比
      const dpr = window.devicePixelRatio || 1;
      canvas.style.width = cssW + "px";
      canvas.style.height = cssH + "px";
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      scale = canvas.width / BOARD_W; // x、y 用同一 scale，圆形不会被拉伸
      draw();
    }

    function drawDot(x, y, r, fill) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // 小猫当前像素位置（动画时按进度插值，否则落在目标格中心）
      let catX = centerX(catPos[0], catPos[1]);
      let catY = centerY(catPos[0]);
      if (anim) {
        let k = (performance.now() - anim.t0) / 500;
        if (k > 1) k = 1;
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // easeInOutQuad
        const fx = centerX(anim.fr, anim.fc), fy = centerY(anim.fr);
        const tx = centerX(anim.tr, anim.tc), ty = centerY(anim.tr);
        catX = fx + (tx - fx) * e;
        catY = fy + (ty - fy) * e;
      }
      // 第一阶段：绘制所有地图格子
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const px = centerX(r, c) * scale;
          const py = centerY(r) * scale;
          const pr = R * scale;
          if (blocked[r][c]) drawDot(px, py, pr, BLOCK_FILL);
          else if (hover && hover[0] === r && hover[1] === c) drawDot(px, py, pr, HOVER_FILL);
          else drawDot(px, py, pr, EMPTY_FILL);
        }
      }
      // 第二阶段：在小猫位置叠加绘制小猫（位于最上层）
      drawCat(ctx, catX * scale, catY * scale, R * scale);
    }

    // 从所有边界格 BFS，得到每个空格到边界的最短步数；被堵的格为 Infinity
    function computeBorderDist() {
      const dist = Array.from({ length: ROWS }, () => new Array(COLS).fill(Infinity));
      const queue = [];
      let head = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (blocked[r][c]) continue;
          if (isBorder(r, c)) {
            dist[r][c] = 0;
            queue.push([r, c]);
          }
        }
      }
      while (head < queue.length) {
        const [r, c] = queue[head++];
        const d = dist[r][c];
        for (const [nr, nc] of neighbors(r, c)) {
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          if (blocked[nr][nc]) continue;
          if (dist[nr][nc] > d + 1) {
            dist[nr][nc] = d + 1;
            queue.push([nr, nc]);
          }
        }
      }
      return dist;
    }

    // 弹框（胜负提示 / 重置确认，覆盖在棋盘上）
    let modal = null, modalTitle = null, modalDesc = null, modalScore = null, modalBtn = null, modalCancel = null, modalReport = null;
    let lastReport = null;

    function buildModal() {
      modal = document.createElement("div");
      modal.className = "ctc-modal";
      const card = document.createElement("div");
      card.className = "ctc-modal-card";
      modalTitle = document.createElement("div");
      modalTitle.className = "ctc-modal-title";
      modalDesc = document.createElement("div");
      modalDesc.className = "ctc-modal-desc";
      modalScore = document.createElement("div");
      modalScore.className = "ctc-modal-score";
      const actions = document.createElement("div");
      actions.className = "ctc-modal-actions";
      modalCancel = document.createElement("button");
      modalCancel.type = "button";
      modalCancel.className = "ctc-modal-btn ctc-modal-cancel";
      modalCancel.textContent = "取消";
      modalCancel.addEventListener("click", () => modal.classList.remove("show"));
      modalReport = document.createElement("button");
      modalReport.type = "button";
      modalReport.className = "ctc-modal-btn ctc-modal-report";
      modalReport.textContent = "分享战报";
      modalReport.addEventListener("click", () => openReportPreview(lastReport));
      modalBtn = document.createElement("button");
      modalBtn.type = "button";
      modalBtn.className = "ctc-modal-btn";
      modalBtn.textContent = "再试一次";
      modalBtn.addEventListener("click", reset);
      actions.append(modalCancel, modalReport, modalBtn);
      card.appendChild(modalTitle);
      card.appendChild(modalDesc);
      card.appendChild(modalScore);
      card.appendChild(actions);
      modal.appendChild(card);
      stage.appendChild(modal);
    }

    function showModal(won, scoreInfo) {
      if (!modal) buildModal();
      modalTitle.textContent = won ? "你赢了！" : "你输了";
      modalDesc.textContent = won ? "小猫已经无路可走" : "小猫逃到了地图边缘";
      if (won && scoreInfo) {
        modalScore.textContent = "";
        const line = document.createElement("div");
        const freeEl = document.createElement("b");
        freeEl.textContent = scoreInfo.free;
        const scoreEl = document.createElement("b");
        scoreEl.textContent = scoreInfo.score;
        line.append("围住 ", freeEl, " 格 · 得分 ", scoreEl);
        const rating = document.createElement("span");
        rating.className = "ctc-rating";
        rating.textContent = scoreInfo.rating;
        modalScore.append(line, rating);
        modalScore.style.display = "block";
      } else {
        modalScore.style.display = "none";
      }
      modalBtn.textContent = "再试一次";
      modalCancel.style.display = "none";
      modalReport.style.display = won ? "" : "none";
      modal.classList.add("show");
      modal.classList.toggle("ctc-won", !!won);
    }

    function showResetConfirm() {
      if (!modal) buildModal();
      modalTitle.textContent = "重置游戏？";
      modalDesc.textContent = "将清空当前进度，重新开始一局";
      modalScore.style.display = "none";
      modalBtn.textContent = "确定重置";
      modalCancel.style.display = "";
      modalReport.style.display = "none";
      modal.classList.remove("ctc-won");
      modal.classList.add("show");
    }

    // 胜利时从小猫所在格 BFS 统计围住范围内未点亮的格子数
    function enclosedFreeCount() {
      const seen = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
      const queue = [catPos.slice()];
      seen[catPos[0]][catPos[1]] = true;
      let head = 0;
      while (head < queue.length) {
        const [r, c] = queue[head++];
        for (const [nr, nc] of neighbors(r, c)) {
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          if (blocked[nr][nc] || seen[nr][nc]) continue;
          seen[nr][nc] = true;
          queue.push([nr, nc]);
        }
      }
      return queue.length;
    }

    function calcScore() {
      const free = enclosedFreeCount();
      const score = Math.max(0, 1000 - (free - 1) * 20);
      const rating = free <= 3 ? "完美围堵" : free <= 8 ? "干净利落" : free <= 16 ? "稳稳拿捏" : "险胜收官";
      return { free, score, rating };
    }

    function snapshotReport(scoreInfo) {
      const now = new Date();
      const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      return {
        scoreInfo, moves, dateKey,
        blocked: blocked.map((row) => row.slice()),
        catPos: catPos.slice()
      };
    }

    function win() {
      state = "won";
      draw();
      const info = calcScore();
      lastReport = snapshotReport(info);
      showModal(true, info);
    }
    function lose() {
      state = "lost";
      draw();
      lastReport = null;
      showModal(false);
    }

    // 平滑移动动画（0.5 秒），动画期间 state=animating 禁止操作
    function startCatAnim(fr, fc, tr, tc, onDone) {
      anim = { fr, fc, tr, tc, t0: performance.now(), onDone };
      state = "animating";
      requestAnimationFrame(animTick);
    }
    function animTick() {
      draw();
      if (anim && performance.now() - anim.t0 >= 500) {
        const done = anim.onDone;
        anim = null;
        if (done) done();
        else { state = "playing"; draw(); }
      } else if (anim) {
        requestAnimationFrame(animTick);
      }
    }

    // 玩家落子后，小猫走一步（单层贪心：BFS 求到边界最短路径，沿其第一步走，多解按固定方向顺序确定）
    function step() {
      moves++;
      const dist = computeBorderDist();
      const [cr, cc] = catPos;
      if (dist[cr][cc] === 0) return lose();
      if (dist[cr][cc] === Infinity) return win();
      let best = null;
      let bestVal = dist[cr][cc];
      for (const [nr, nc] of neighbors(cr, cc)) {
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (blocked[nr][nc]) continue;
        const v = dist[nr][nc];
        if (v < bestVal) { bestVal = v; best = [nr, nc]; }
      }
      if (!best) return win();
      catPos = best;
      if (dist[best[0]][best[1]] === 0) return startCatAnim(cr, cc, best[0], best[1], lose);
      if (dist[best[0]][best[1]] === Infinity) return startCatAnim(cr, cc, best[0], best[1], win);
      startCatAnim(cr, cc, best[0], best[1]);
    }

    function reset() {
      for (let r = 0; r < ROWS; r++) blocked[r].fill(false);
      const preN = PREBLOCK_MIN + Math.floor(Math.random() * (PREBLOCK_MAX - PREBLOCK_MIN + 1));
      preBlock(preN);
      catPos = [CR, CC];
      state = "playing";
      hover = null;
      anim = null;
      moves = 0;
      if (modal) modal.classList.remove("show");
      draw();
    }

    // 点击命中：找距离最近的圆点，且距离不超过半径的 1.15 倍
    function pixelToCell(e) {
      const rect = canvas.getBoundingClientRect();
      const lx = (e.clientX - rect.left) / rect.width * BOARD_W;
      const ly = (e.clientY - rect.top) / rect.height * BOARD_H;
      let best = null, bestD = Infinity;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const dx = lx - centerX(r, c);
          const dy = ly - centerY(r);
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = [r, c]; }
        }
      }
      const lim = (R * 1.15) * (R * 1.15);
      return bestD <= lim ? best : null;
    }

    canvas.addEventListener("mousemove", (e) => {
      if (state !== "playing") {
        if (hover) { hover = null; draw(); }
        return;
      }
      const cell = pixelToCell(e);
      const h = cell && !blocked[cell[0]][cell[1]] &&
        !(cell[0] === catPos[0] && cell[1] === catPos[1]) ? cell : null;
      if (JSON.stringify(h) !== JSON.stringify(hover)) {
        hover = h;
        draw();
      }
    });
    canvas.addEventListener("mouseleave", () => {
      if (hover) { hover = null; draw(); }
    });
    canvas.addEventListener("click", (e) => {
      if (state !== "playing") return;
      const cell = pixelToCell(e);
      if (!cell) return;
      const [r, c] = cell;
      if (r === catPos[0] && c === catPos[1]) return showResetConfirm();
      if (blocked[r][c]) return;
      blocked[r][c] = true;
      hover = null;
      step();
    });
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) { new ResizeObserver(resize).observe(stage); }

    reset();
    resize();
  }

  function boot() {
    init(document.getElementById(ROOT_ID));
  }
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
