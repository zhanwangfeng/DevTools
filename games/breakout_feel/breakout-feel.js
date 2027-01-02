(function () {
  'use strict';

  // ---- 与视频一致的场地与砖块参数 ----
  const W = 320, H = 410; // 与视频游戏区比例约 0.78 一致
  const COLS = 8, ROWS = 8;
  const BW = 34, BH = 16, GX = 4, GY = 4;
  const OX = (W - (COLS * BW + (COLS - 1) * GX)) / 2;
  const OY = 96;   // 砖阵顶部留白与视频一致
  const ROW_COLORS = [
    '#ff5fa2', '#ff7a86', '#ff9c5c', '#ffd84d',
    '#c8ef5c', '#5fe5c8', '#4ad4f5', '#a99bf5'
  ];
  // ---- 12 张手工关卡（8×8），13 关起进入无限随机模式 ----
  // P/R/O/Y/G/M/C/V = 普通砖（对应 ROW_COLORS[0..7]）
  // s=冰封砖(外层冰壳1击+内部1血彩砖) S=硬银砖(3血) X=铁块(20血，hp<6龟裂) *=爆炸砖 H=隐藏砖 B=Boss核心(6血)
  const COLOR_LETTERS = { P: 0, R: 1, O: 2, Y: 3, G: 4, M: 5, C: 6, V: 7 };
  const CHAR_TYPES = {
    P: 'normal', R: 'normal', O: 'normal', Y: 'normal',
    G: 'normal', M: 'normal', C: 'normal', V: 'normal',
    s: 'ice', S: 'hardSilver', X: 'iron',
    '*': 'blast', H: 'hidden', B: 'bossCore'
  };
  const BRICK_TYPES = {
    normal:     { hp: 1, score: 10,  removable: true,  dropRate: 0.18, color: null },
    ice:        { hp: 2, score: 30,  removable: true,  dropRate: 0.10, color: null },
    hardSilver: { hp: 3, score: 40,  removable: true,  dropRate: 0.10, color: '#6f86ad' },
    iron:       { hp: 20, score: 0, removable: true, dropRate: 0, color: '#929eae' },
    blast:      { hp: 1, score: 25,  removable: true,  dropRate: 0.12, color: '#ff8b3d' },
    hidden:     { hp: 2, score: 35,  removable: true,  dropRate: 0,    color: '#8c9ac8' },
    bossCore:   { hp: 6, score: 100, removable: true,  dropRate: 0,    color: '#ff4f9a' }
  };
  const LEVELS = [
    { name: '整齐墙', rows: [
      'PPPPPPPP', 'PPPPPPPP', 'RRRRRRRR', 'RRRRRRRR',
      'OOOOOOOO', 'OOOOOOOO', 'YYYYYYYY', 'YYYYYYYY'
    ] },
    { name: '中央通道', rows: [
      'VVVVVVVV', 'VV....VV', 'CC....CC', 'CC....CC',
      'MMM..MMM', 'MMM..MMM', 'GGGGGGGG', '........'
    ] },
    { name: '铁块走廊', rows: [
      'X......X', 'X.ssss.X', 'X.GGGG.X', 'X.G**G.X',
      '........', '.YYYYYY.', '.YYYYYY.', '........'
    ] },
    { name: '太空侵略者', rows: [
      '..P..P..', '...P.P..', '.PPPPPP.', 'PP.PP.PP',
      'PPPPPPPP', '.P.PP.P.', 'P.P..P.P', '........'
    ] },
    { name: '冰砖框架', rows: [
      'XXXXXXXX', 'X.ssss.X', 'X.sOOs.X', 'X.sOOs.X',
      'X.ssss.X', 'XX....XX', '..YYYY..', '........'
    ] },
    { name: '爆炸连锁', rows: [
      '........', '.OO..OO.', 'OO*OO*OO', 'OOOOOOOO',
      '.*OOOO*.', '.OOOOOO.', '..MMMM..', '........'
    ] },
    { name: '双塔隐藏', rows: [
      'X......X', 'X.sHHs.X', 'X.sCCs.X', 'X..CC..X',
      'X.sCCs.X', 'X.sHHs.X', 'X......X', '.YYYYYY.'
    ] },
    { name: 'L型口袋', rows: [
      'XXXXXXXX', 'X.......', 'X.GGGG..', 'X.G**G..',
      'X.GGGG..', 'X.......', 'XXXXXX..', '..RRRR..'
    ] },
    { name: '钻石迷宫', rows: [
      '....X...', '...XsX..', '..XsCsX.', '.XsC*CsX',
      '..XsCsX.', '...XsX..', '....s...', 'YYYYYYYY'
    ] },
    { name: '交错斜纹', rows: [
      'P.H.P.H.', '.P.H.P.H', 'H.P.H.P.', '.H.P.H.P',
      'P.H.P.H.', '.P.H.P.H', 'H.P.H.P.', '.H.P.H.P'
    ] },
    { name: '复合挑战', rows: [
      'XX....XX', 'X.SHHS.X', '..S**S..', '.GGGGGG.',
      'X.S**S.X', 'X.SHHS.X', 'XX....XX', '.YYYYYY.'
    ] },
    { name: 'Boss核心', rows: [
      'XXXXXXXX', 'X.ssss.X', 'X.s**s.X', 'XssBBssX',
      'X.s**s.X', 'X.ssss.X', 'XX....XX', '..OOOO..'
    ] }
  ];

  // ---- 闯关模式：8 种入门道具（权重合计 100）----
  // score：接住胶囊的加分；负面道具给更高分，鼓励玩家主动去接
  const POWERUPS = [
    { key: 'grow',   letter: 'E', name: '加宽', color: '#42d8f5', weight: 18, duration: 18, group: 'shape',   buff: true,  score: 30 },
    { key: 'multi',  letter: 'D', name: '多球', color: '#6aa8ff', weight: 14, duration: 0,  group: null,      buff: true,  score: 40 },
    { key: 'catch',  letter: 'C', name: '接球', color: '#5fe5c8', weight: 12, duration: 8,  group: 'catch',   buff: true,  score: 30 },
    { key: 'laser',  letter: 'L', name: '激光', color: '#ff6a6a', weight: 12, duration: 12, group: 'weapon',  buff: true,  score: 40 },
    { key: 'slow',   letter: 'S', name: '减速', color: '#ffb35c', weight: 12, duration: 8,  group: 'speed',   buff: true,  score: 30 },
    { key: 'thru',   letter: 'T', name: '穿透', color: '#b48cff', weight: 8,  duration: 6,  group: 'ballMod', buff: true,  score: 40 },
    { key: 'shrink', letter: 'R', name: '缩窄', color: '#ff7ab8', weight: 12, duration: 12, group: 'shape',   buff: false, score: 120 },
    { key: 'fast',   letter: 'F', name: '加速', color: '#ffd84d', weight: 12, duration: 10, group: 'speed',   buff: false, score: 100 }
  ];
  const POWERUP_BY_KEY = {};
  POWERUPS.forEach(p => { POWERUP_BY_KEY[p.key] = p; });

  const EFFECTS = [
    { key: 'hitstop', name: '顿帧', color: '#36c5f0', desc: '命中瞬间画面停 4 帧，撞击立刻有分量' },
    { key: 'shake',   name: '震屏', color: '#ff4d7d', desc: '撞得越重抖得越狠，力量感马上出来' },
    { key: 'flash',   name: '闪白', color: '#f2f6ff', desc: '砖块先闪白 1 帧再消失，一眼看出打中了' },
    { key: 'debris',  name: '碎片', color: '#ff9f38', desc: '16 块碎片带重力下落，破坏感翻倍' },
    { key: 'squash',  name: '挤压', color: '#b9e62b', desc: '撞墙压扁、飞行拉长，球像有弹性' },
    { key: 'trail',   name: '拖尾', color: '#9b7bff', desc: '沿着球最近的轨迹画出渐细彗尾，慢镜里也保留速度感' },
    { key: 'combo',   name: '升调', color: '#ffcb2f', desc: 'Do Re Mi Sol La 逐级升高，耳朵催你继续打' },
    { key: 'slowmo',  name: '慢镜', color: '#e85bd0', desc: '最后一块砖定格暂停 + 镜头拉近 + 闪白，再一起爆发' }
  ];
  // 闪白时长：临时放慢 10 倍（20 帧）便于观察动画；确认后改为 2/60 即视频的 1 帧
  const FLASH_TIME = 20 / 60;
  // 拖尾：按逻辑速度与逻辑飞行时长决定长度，不受顿帧/慢镜影响；转向时从 0 重新长出
  const TRAIL_TIME = 0.2;
  const TRAIL_STEP = 1.2;
  // 终结演出：击中最后一块砖瞬间，游戏整体动画暂停，同时播放「上扬音效 + 镜头拉近 + 闪白」（同长）；
  // 暂停结束后同时「恢复速度 + 播放全部爆炸特效 + 恢复镜头」，再等一小段结算
  const FINAL_ZOOM = 2.4;
  const FINAL_PAUSE_REAL = 0.85;     // 暂停时长，与 finaleRiser 音效等长；拉近与闪白同步
  const FINAL_ZOOM_OUT_REAL = 0.30;  // 爆炸后镜头拉回时长
  const FINAL_SETTLE_DELAY = 1.4;    // 爆炸后到结算（真实秒）
  const NOTE_NAMES = ['Do', 'Re', 'Mi', 'Sol', 'La'];
  const NOTE_FREQS = [523.25, 587.33, 659.25, 783.99, 880.00]; // C5 D5 E5 G5 A5

  const ALL_ON = {};
  EFFECTS.forEach(e => { ALL_ON[e.key] = true; });

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---- 13 关起：无限模式程序化随机地图 ----
  // 核心防堵死算法：铁块逐格尝试放置，每放一格都做「底边连通性」校验——
  // 从底边非铁块格出发 flood fill，要求所有非铁块格都可达且底边至少留 2 个入口。
  // 这样既能造出走廊与单开口口袋，又绝不会出现整排铁墙封死或砖块被围死的情况。
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const RANDOM_STYLES = [
    { key: 'frame',    name: '铁框' },
    { key: 'corridor', name: '走廊' },
    { key: 'pocket',   name: '口袋' },
    { key: 'diamond',  name: '菱形' },
    { key: 'towers',   name: '双塔' },
    { key: 'scatter',  name: '散点' }
  ];

  // 关卡连通性自检：所有可破坏砖都必须能从底边抵达
  function isLevelReachable(rows) {
    const R = rows.length, C = COLS;
    const seen = Array.from({ length: R }, () => Array(C).fill(false));
    const queue = [];
    let bottomOpen = 0;
    for (let c = 0; c < C; c++) {
      if (rows[R - 1][c] !== 'X') { bottomOpen++; seen[R - 1][c] = true; queue.push([R - 1, c]); }
    }
    if (bottomOpen < 2) return false;
    for (let qi = 0; qi < queue.length; qi++) {
      const [r, c] = queue[qi];
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= C || seen[nr][nc] || rows[nr][nc] === 'X') continue;
        seen[nr][nc] = true; queue.push([nr, nc]);
      }
    }
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const ch = rows[r][c];
      if (ch !== '.' && ch !== 'X' && !seen[r][c]) return false;
    }
    return true;
  }

  function generateRandomLevel(index, attempt) {
    const rng = mulberry32(((index + 1) * 2654435761 + attempt * 7919) >>> 0);
    const shuffle = arr => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    };
    const progress = clamp((index - 12) / 87, 0, 1);
    const style = RANDOM_STYLES[(index - 12) % RANDOM_STYLES.length];
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
    const freeCount = () => {
      let n = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] !== 'X') n++;
      return n;
    };
    function connected() {
      const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      const queue = [];
      let free = 0, bottomOpen = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== 'X') free++;
      }
      for (let c = 0; c < COLS; c++) {
        if (grid[ROWS - 1][c] !== 'X') { bottomOpen++; seen[ROWS - 1][c] = true; queue.push([ROWS - 1, c]); }
      }
      if (bottomOpen < 2) return false;
      for (let qi = 0; qi < queue.length; qi++) {
        const [r, c] = queue[qi];
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || seen[nr][nc] || grid[nr][nc] === 'X') continue;
          seen[nr][nc] = true; queue.push([nr, nc]);
        }
      }
      let visited = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (seen[r][c]) visited++;
      return visited === free;
    }

    // 铁块候选：结构线优先，同组随机打乱；底边入口优先级最低
    const priority = [], filler = [];
    const add = (list, r, c) => {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) list.push([r, c]);
    };
    if (style.key === 'frame') {
      for (let c = 0; c < COLS; c++) add(priority, 0, c);
      for (let r = 1; r < ROWS - 1; r++) { add(priority, r, 0); add(priority, r, COLS - 1); }
    } else if (style.key === 'corridor') {
      const bars = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 3 + Math.floor(rng() * 2));
      for (const c of bars) for (let r = 0; r < ROWS - 1; r++) add(priority, r, c);
    } else if (style.key === 'pocket') {
      const ar = 1 + Math.floor(rng() * 4), ac = 1 + Math.floor(rng() * 5);
      const size = 2 + Math.floor(rng() * 2);
      for (let r = ar; r < ar + size; r++) { add(priority, r, ac); add(priority, r, ac + size); }
      for (let c = ac; c <= ac + size; c++) add(priority, ar, c);
    } else if (style.key === 'diamond') {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const d = Math.abs(r - 3.5) + Math.abs(c - 3.5);
        if (d >= 3 && d <= 4) add(priority, r, c);
      }
    } else if (style.key === 'towers') {
      const left = 1 + Math.floor(rng() * 2), right = COLS - 2 - Math.floor(rng() * 2);
      for (let r = 0; r < ROWS - 1; r++) { add(priority, r, left); add(priority, r, right); }
      for (let c = 0; c < COLS; c++) add(priority, 0, c);
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) add(filler, r, c);

    const ironTarget = Math.round(10 + progress * 10 + rng() * 4); // 10~24 块铁
    let iron = 0;
    function tryIron(r, c) {
      if (iron >= ironTarget || grid[r][c] === 'X') return;
      grid[r][c] = 'X';
      if (connected()) iron++;
      else grid[r][c] = '.';
    }
    shuffle(priority).forEach(([r, c]) => tryIron(r, c));
    shuffle(filler).forEach(([r, c]) => tryIron(r, c));

    // 填充可破坏砖：按行分色，随关卡进度提高冰砖/硬银砖/爆炸砖/隐藏砖与 Boss 核心比例
    const density = 0.60 + progress * 0.15 + rng() * 0.10;
    const letters = ['P', 'R', 'O', 'Y', 'G', 'M', 'C', 'V'];
    const iceP = 0.10 + 0.16 * progress;
    const hardP = iceP + 0.04 + 0.12 * progress;
    const blastP = hardP + 0.08;
    const hiddenP = blastP + 0.03 + 0.08 * progress;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] !== '.') continue;
        if (rng() > density) continue;
        const roll = rng();
        if (roll < iceP) grid[r][c] = 's';
        else if (roll < hardP) grid[r][c] = 'S';
        else if (roll < blastP) grid[r][c] = '*';
        else if (roll < hiddenP) grid[r][c] = 'H';
        else grid[r][c] = letters[(r + Math.floor(c / 4)) % letters.length];
      }
    }
    // 后半段在中心布置 1~2 颗 Boss 核心
    if (progress > 0.5) {
      const spots = [];
      for (let r = 2; r < 6; r++) for (let c = 2; c < 6; c++) {
        if (grid[r][c] !== '.' && grid[r][c] !== 'X') spots.push([r, c]);
      }
      shuffle(spots);
      const cores = progress > 0.8 ? 2 : 1;
      for (let i = 0; i < Math.min(cores, spots.length); i++) {
        const [r, c] = spots[i];
        grid[r][c] = 'B';
      }
    }
    // 保底砖量：至少 16 块可破坏砖，避免空场
    let bricks = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== '.' && grid[r][c] !== 'X') bricks++;
    }
    const blanks = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === '.') blanks.push([r, c]);
    shuffle(blanks);
    for (let i = 0; bricks < 16 && i < blanks.length; i++, bricks++) {
      const [r, c] = blanks[i];
      grid[r][c] = letters[(r + Math.floor(c / 4)) % letters.length];
    }
    return { name: '随机 · ' + style.name, rows: grid.map(row => row.join('')) };
  }

  // 13 关起按关号按需生成随机地图并缓存，无限延伸不封顶
  const RANDOM_LEVEL_CACHE = new Map();
  function getLevel(index) {
    if (index < LEVELS.length) return LEVELS[index];
    let lv = RANDOM_LEVEL_CACHE.get(index);
    if (!lv) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = generateRandomLevel(index, attempt);
        if (isLevelReachable(candidate.rows)) { lv = candidate; break; }
      }
      if (!lv) lv = { name: '随机 · 阵列', rows: LEVELS[0].rows.slice() };
      RANDOM_LEVEL_CACHE.set(index, lv);
    }
    return lv;
  }
  function lighten(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgb(' + Math.min(255, ((n >> 16) & 255) + amt) + ',' +
      Math.min(255, ((n >> 8) & 255) + amt) + ',' +
      Math.min(255, (n & 255) + amt) + ')';
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  // ---- 音效：连击时音高沿 Do Re Mi Sol La 逐级升高 ----
  const Sound = (() => {
    let ctx = null, muted = false;
    function ensure() {
      if (muted) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(freq, dur, type, vol, endFreq) {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    function sweep(f0, f1, dur, vol, type) {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + dur * 0.92);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    function noiseBurst(dur, vol, hpFreq) {
      const ac = ensure();
      if (!ac) return;
      const t = ac.currentTime;
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.6);
      }
      const src = ac.createBufferSource(); src.buffer = buf;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = hpFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(hp).connect(gain).connect(ac.destination);
      src.start(t);
    }
    return {
      unlock: ensure,
      setMuted(v) { muted = v; },
      isMuted() { return muted; },
      combo(comboCount) {
        const step = comboCount - 1;
        const octave = Math.floor(step / 5);
        const idx = step % 5;
        // 音高每 5 个连击升高一个八度，音频频率封顶在 3 个八度内避免刺耳
        const freq = NOTE_FREQS[idx] * Math.pow(2, Math.min(octave, 3));
        const vol = clamp(0.11 + comboCount * 0.005, 0.11, 0.2);
        tone(freq, 0.19, 'triangle', vol);
        tone(freq * 2, 0.09, 'sine', vol * 0.28);
        return { name: NOTE_NAMES[idx], octave };
      },
      bounce(kind) {
        if (kind === 'paddle') tone(210, 0.08, 'sine', 0.1, 130);
        else tone(150, 0.05, 'sine', 0.055, 95);
      },
      lose() { tone(220, 0.35, 'sawtooth', 0.08, 70); },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => tone(f, 0.35, 'triangle', 0.15), i * 110);
        });
      },
      // 视频「终结慢镜」音效：推近时的上扬扫频 + 撞击瞬间的低频冲击与高频闪亮
      finaleRiser() {
        sweep(220, 1200, 0.85, 0.085);
        sweep(330, 1800, 0.85, 0.025, 'triangle');
      },
      finaleHit() {
        tone(115, 0.65, 'sine', 0.42, 32);
        noiseBurst(0.42, 0.2, 700);
        [1318.5, 1760, 2637].forEach((f, i) => tone(f, 0.65 - i * 0.1, 'sine', 0.055 - i * 0.01));
      },
      // 闯关模式音效
      brickCrack() { tone(320, 0.06, 'square', 0.045, 190); },
      ironHit() {
        tone(1180, 0.09, 'triangle', 0.055, 520);
        tone(2360, 0.05, 'sine', 0.022, 1800);
        noiseBurst(0.035, 0.025, 3200);
      },
      iceCrack() {
        noiseBurst(0.11, 0.08, 2400);
        tone(1900, 0.09, 'sine', 0.045, 920);
        tone(2750, 0.07, 'triangle', 0.02, 1600);
      },
      reveal() {
        tone(720, 0.12, 'sine', 0.05, 1150);
        noiseBurst(0.05, 0.02, 3000);
      },
      explode() { noiseBurst(0.26, 0.16, 220); tone(95, 0.3, 'sine', 0.18, 38); },
      laser() { tone(880, 0.06, 'sawtooth', 0.035, 310); },
      capsule() { tone(620, 0.08, 'sine', 0.06, 880); },
      powerUp() {
        [523.25, 659.25, 783.99].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.09), i * 55));
      },
      powerDown() { sweep(460, 150, 0.24, 0.09, 'sawtooth'); },
      thunder() {
        noiseBurst(0.45, 0.22, 300);
        tone(140, 0.5, 'sawtooth', 0.14, 40);
      }
    };
  })();

  // ---- 离屏精灵缓存：把昂贵的外发光预先烘焙一次，每帧只做 drawImage ----
  const spriteCache = new Map();
  function makeSprite(key, dpr, w, h, pad, draw) {
    const id = key + '|' + dpr;
    if (spriteCache.has(id)) return spriteCache.get(id);
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * dpr);
    c.height = Math.ceil((h + pad * 2) * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(pad, pad);
    draw(g);
    const spr = { canvas: c, w, h, pad };
    spriteCache.set(id, spr);
    return spr;
  }

  // ---- 游戏实例 ----
  class Game {
    constructor(canvas, effects, juice) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.effects = Object.assign({}, effects);
      this.juice = juice;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      this.dpr = dpr;
      this.reset();
    }

    // 按 ASCII 关卡表生成砖阵
    buildBricks() {
      const bricks = [];
      const level = getLevel(this.levelIndex);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = level.rows[r][c];
          const type = CHAR_TYPES[ch];
          if (!type) continue;
          const spec = BRICK_TYPES[type];
          const hp = spec.hp;
          const frozen = type === 'ice';
          // 内部实际是初始化就确定的 1 血彩砖，未破冰前被不透明冰壳遮住
          const innerColor = frozen
            ? ROW_COLORS[Math.floor(Math.random() * ROW_COLORS.length)]
            : (spec.color || ROW_COLORS[COLOR_LETTERS[ch]]);
          bricks.push({
            x: OX + c * (BW + GX), y: OY + r * (BH + GY),
            w: BW, h: BH,
            color: innerColor, frozen,
            row: r, type, hp, maxHp: hp,
            hit: false, flash: 0, hitFlash: 0,
            revealed: type !== 'hidden'
          });
        }
      }
      return bricks;
    }

    freshPowers() {
      return {
        shape: 'normal', weapon: 'none', catch: false, ballMod: 'none', speed: 'normal',
        scoreMul: 1, speedMul: 1,
        timers: { grow: 0, shrink: 0, laser: 0, catch: 0, thru: 0, slow: 0, fast: 0 }
      };
    }

    // 烘焙带彩色辉光的砖块精灵
    brickSprite(color) {
      return makeSprite('brick:' + color, this.dpr, BW, BH, 26, g => {
        const grad = g.createLinearGradient(0, 0, 0, BH);
        grad.addColorStop(0, lighten(color, 36));
        grad.addColorStop(1, color);
        g.shadowColor = color;
        g.shadowBlur = 18 * this.dpr;
        roundRect(g, 0, 0, BW, BH, 5);
        g.fillStyle = grad;
        g.fill();
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,.22)';
        roundRect(g, 2, 1.5, BW - 4, 3, 2);
        g.fill();
      });
    }

    // 铁块精灵：拉丝钢板 + 倒角 + 四角铆钉，命中只迸火星不碎
    ironSprite() {
      return makeSprite('iron', this.dpr, BW, BH, 26, g => {
        g.save();
        g.shadowColor = 'rgba(150,175,210,.45)';
        g.shadowBlur = 12 * this.dpr;
        const grad = g.createLinearGradient(0, 0, 0, BH);
        grad.addColorStop(0, '#c7d2df');
        grad.addColorStop(0.28, '#96a4b6');
        grad.addColorStop(0.62, '#6e7c8e');
        grad.addColorStop(1, '#4c5868');
        roundRect(g, 0, 0, BW, BH, 4);
        g.fillStyle = grad;
        g.fill();
        g.restore();

        g.save();
        roundRect(g, 0, 0, BW, BH, 4);
        g.clip();
        g.strokeStyle = 'rgba(255,255,255,.09)';
        g.lineWidth = 0.6;
        for (let y = 2; y < BH; y += 2.5) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(BW, y); g.stroke();
        }
        g.strokeStyle = 'rgba(20,28,42,.18)';
        g.beginPath(); g.moveTo(-2, BH - 1); g.lineTo(BW + 2, -3); g.stroke();
        g.restore();

        roundRect(g, 0.5, 0.5, BW - 1, BH - 1, 4);
        g.strokeStyle = 'rgba(230,240,255,.55)';
        g.lineWidth = 1;
        g.stroke();
        roundRect(g, 3, 3, BW - 6, BH - 6, 2);
        g.strokeStyle = 'rgba(25,34,52,.5)';
        g.stroke();

        for (const [rx, ry] of [[5, 5], [BW - 5, 5], [5, BH - 5], [BW - 5, BH - 5]]) {
          g.fillStyle = '#3f4a5a';
          g.beginPath(); g.arc(rx, ry, 1.6, 0, 6.283); g.fill();
          g.fillStyle = 'rgba(235,244,255,.85)';
          g.beginPath(); g.arc(rx - 0.4, ry - 0.4, 0.7, 0, 6.283); g.fill();
        }
      });
    }

    // 外层冰壳精灵：不透明霜白冰层，结冰效果醒目；首击后移除，露出内部 1 血彩砖
    iceShellSprite() {
      return makeSprite('iceShell', this.dpr, BW, BH, 26, g => {
        g.save();
        g.shadowColor = 'rgba(255,255,255,.95)';
        g.shadowBlur = 18 * this.dpr;
        const grad = g.createLinearGradient(0, 0, 0, BH);
        grad.addColorStop(0, '#f4fdff');
        grad.addColorStop(0.35, '#c4f0ff');
        grad.addColorStop(0.72, '#88dcfb');
        grad.addColorStop(1, '#58bceb');
        roundRect(g, 0, 0, BW, BH, 5);
        g.fillStyle = grad;
        g.fill();
        g.restore();

        g.save();
        roundRect(g, 0.5, 0.5, BW - 1, BH - 1, 5);
        g.clip();
        // 冰晶切面
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath();
        g.moveTo(2, 2); g.lineTo(BW * 0.44, 2); g.lineTo(BW * 0.28, BH * 0.62); g.lineTo(2, BH * 0.8);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)';
        g.beginPath();
        g.moveTo(BW * 0.62, 2); g.lineTo(BW - 2, 2); g.lineTo(BW - 2, BH * 0.55); g.lineTo(BW * 0.46, BH * 0.72);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(22,110,175,.2)';
        g.beginPath();
        g.moveTo(BW * 0.28, BH * 0.62); g.lineTo(BW * 0.46, BH * 0.72); g.lineTo(BW * 0.55, BH - 1); g.lineTo(2, BH - 1);
        g.closePath(); g.fill();
        // 霜白边与冰纹
        g.strokeStyle = 'rgba(255,255,255,.9)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(2, 3); g.lineTo(BW - 5, 3);
        g.moveTo(BW * 0.34, 2); g.lineTo(BW * 0.42, BH * 0.45); g.lineTo(BW * 0.28, BH - 2);
        g.moveTo(BW * 0.72, 2); g.lineTo(BW * 0.64, BH * 0.55); g.lineTo(BW * 0.78, BH - 2);
        g.stroke();
        g.restore();

        roundRect(g, 0.5, 0.5, BW - 1, BH - 1, 5);
        g.strokeStyle = 'rgba(255,255,255,.95)';
        g.lineWidth = 1.3;
        g.stroke();
      });
    }

    // 闪白砖精灵（放大时按尺寸缩放绘制）
    flashSprite() {
      return makeSprite('flash', this.dpr, BW, BH, 34, g => {
        const grad = g.createLinearGradient(0, 0, 0, BH);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#eef3ff');
        g.shadowColor = '#ffffff';
        g.shadowBlur = 30 * this.dpr;
        roundRect(g, 0, 0, BW, BH, 5);
        g.fillStyle = grad;
        g.fill();
      });
    }

    // 碎片精灵（按颜色缓存，旋转缩放绘制）
    shardSprite(color) {
      const sw = BW / 4, sh = BH / 4;
      return makeSprite('shard:' + color, this.dpr, sw, sh, 14, g => {
        g.shadowColor = color;
        g.shadowBlur = 10 * this.dpr;
        g.fillStyle = color;
        roundRect(g, 0, 0, sw, sh, 1.5);
        g.fill();
      });
    }

    // 挡板精灵
    paddleSprite() {
      const p = this.paddle;
      return makeSprite('paddle:' + Math.round(p.w), this.dpr, p.w, p.h, 30, g => {
        const pg = g.createLinearGradient(0, 0, p.w, 0);
        pg.addColorStop(0, '#49d7ff');
        pg.addColorStop(0.55, '#a67bff');
        pg.addColorStop(1, '#ff5ea8');
        g.shadowColor = '#c854ff';
        g.shadowBlur = 22 * this.dpr;
        roundRect(g, 0, 0, p.w, p.h, p.h / 2);
        g.fillStyle = pg;
        g.fill();
        g.fill();
      });
    }

    // 小球精灵（挤压拉伸时按 sx/sy 缩放绘制）
    ballSprite() {
      const r = this.ball.r;
      return makeSprite('ball', this.dpr, r * 2, r * 2, 34, g => {
        const bg = g.createRadialGradient(r - 2, r - 2, 1, r, r, r);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.6, '#d8faff');
        bg.addColorStop(1, '#63dcff');
        g.shadowColor = '#8beeff';
        g.shadowBlur = 26 * this.dpr;
        g.fillStyle = bg;
        g.beginPath();
        g.arc(r, r, r, 0, 6.283);
        g.fill();
        g.fill();
      });
    }

    makeBall(docked) {
      return {
        x: this.paddle.x, y: this.paddle.y - 6.5, vx: 0, vy: 0, r: 6.5,
        active: false, docked: !!docked, squash: 0, squashAngle: 0,
        stuck: false, catchOffset: 0, trail: [], trailDir: null, thruInside: new Set()
      };
    }

    reset(levelIndex) {
      if (typeof levelIndex === 'number') this.levelIndex = levelIndex;
      else if (this.levelIndex === undefined) this.levelIndex = 0;
      this.bricks = this.buildBricks();
      this.paddle = { x: W / 2, w: 64, h: 10, y: H - 34 };
      this.ball = this.makeBall(true); // 待发球（停在挡板上）
      // 闯关模式状态：场上所有球无主次之分，统一放在 balls 里
      this.balls = [];
      this.capsule = null;
      this.bullets = [];
      this.powers = this.freshPowers();
      this.lastDropType = null;
      this.debuffStreak = 0;
      this.lastBrickIdle = 0;
      this.laserCooldown = 0;
      this.levelBanner = '';
      this.levelBannerAt = -10;
      this.ballsGone = false;
      this.shards = [];
      this.confetti = [];
      this.rings = [];
      this.floaters = [];
      this.sparks = [];
      this.combo = 0;
      this.score = 0;
      this.lives = 3;
      this.hitstop = 0;         // 剩余顿帧秒数
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRot = 0;
      this.zoom = 1;
      this.zoomTarget = 1;
      this.zoomFocus = { x: W / 2, y: H / 2 };
      this.zoomFocusFrom = { x: W / 2, y: H / 2 };
      this.zoomFocusTo = { x: W / 2, y: H / 2 };
      this.finalActive = false;   // 终结演出进行中
      this.finalPhase = '';       // 'pause' 整体暂停（拉近+音效+闪白） | 'burst' 恢复速度+爆炸+镜头拉回
      this.finalElapsed = 0;      // 真实秒
      this.finalHit = { x: W / 2, y: H / 2 };
      this.finalFlash = 0;
      this.clearAt = -10;         // 击中最后一块砖的时刻（用于「全清！」弹出）
      this.zoomOutActive = false; // burst 阶段平滑拉回镜头
      this.zoomOutElapsed = 0;
      this.zoomOutStart = 1;
      this.zoomOutFocusFrom = { x: W / 2, y: H / 2 };
      this.timeScale = 1;
      this.won = false;
      this.lastEffect = null;
      this.lastEffectAt = -10;
      this.recentEffects = [];
      this.clock = 0;
      this.lastNote = '';
    }

    // 恢复镜头与时间流速，避免特写/暂停卡住
    resetCamera() {
      this.finalActive = false;
      this.finalPhase = '';
      this.finalElapsed = 0;
      this.finalFlash = 0;
      this.clearAt = -10;
      this.zoomOutActive = false;
      this.zoomOutElapsed = 0;
      this.timeScale = 1;
      this.zoom = 1;
      this.zoomTarget = 1;
      this.zoomFocus = { x: W / 2, y: H / 2 };
      this.zoomFocusFrom = { x: W / 2, y: H / 2 };
      this.zoomFocusTo = { x: W / 2, y: H / 2 };
      this.confetti = [];
      this.hitstop = 0;
    }

    launch() {
      if (this.ballsGone) return;
      const stuck = this.balls.find(b => b.stuck);
      if (stuck) { this.releaseStuck(stuck); return; }
      if (this.won) this.reset();
      if (this.finalActive || this.zoomTarget !== 1 || this.zoom > 1.02) this.resetCamera();
      if (this.balls.length) return;
      const angle = rand(-1.15, -0.55);
      const speed = 265 * this.powers.speedMul;
      const b = this.ball;
      b.vx = Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1);
      b.vy = Math.sin(angle) * speed;
      b.active = true;
      b.docked = false;
      this.balls.push(b);
      this.ball = this.makeBall(true);
    }

    releaseStuck(b) {
      if (!b || !b.stuck) return;
      const offset = clamp((b.x - this.paddle.x) / (this.paddle.w / 2), -1, 1);
      const angle = -Math.PI / 2 + offset * 1.12;
      const speed = 265 * this.powers.speedMul;
      b.vx = Math.cos(angle) * speed;
      b.vy = Math.sin(angle) * speed;
      b.stuck = false;
      b.active = true;
      b.trail = [];
      b.trailDir = null;
      Sound.bounce('paddle');
      if (this.powers.timers.catch > 0) this.powers.timers.catch = 0;
      this.powers.catch = false;
    }

    releaseStuckBalls() {
      for (const b of this.balls) {
        if (b.stuck) this.releaseStuck(b);
      }
    }

    setPaddle(x) {
      this.paddle.x = clamp(x, this.paddle.w / 2 + 4, W - this.paddle.w / 2 - 4);
      // 发球前小球吸附在挡板正上方中心，随挡板一起移动
      if (this.ball.docked && !this.balls.length) {
        this.ball.x = this.paddle.x;
        this.ball.y = this.paddle.y - this.ball.r;
      }
      // 被「接球」粘住的球始终紧贴挡板，不会因为道具结束而悬空
      for (const b of this.balls) {
        if (b.stuck) {
          b.x = clamp(this.paddle.x + b.catchOffset, b.r, W - b.r);
          b.y = this.paddle.y - b.r;
        }
      }
    }

    remainingBricks() {
      let n = 0;
      for (const b of this.bricks) if (!b.hit && b.flash <= 0 && b.type !== 'iron') n++;
      return n;
    }

    // ---- 闯关模式：关卡切换 ----
    loadLevel(index, keepProgress) {
      this.levelIndex = index;
      const score = keepProgress ? this.score : 0;
      const lives = keepProgress ? this.lives : 3;
      this.reset(index);
      this.score = score;
      this.lives = lives;
      this.levelBanner = '第 ' + (index + 1) + ' 关 · ' + getLevel(index).name;
      this.levelBannerAt = this.clock;
      Sound.capsule();
    }

    nextLevel() {
      this.resetCamera();
      this.loadLevel(this.levelIndex + 1, true);
    }

    // ---- 道具投放与生效 ----
    maybeDropCapsule(b) {
      if (this.capsule) return;
      if (this.balls.length > 1) return; // 多球期间停掉胶囊
      const spec = BRICK_TYPES[b.type];
      if (!spec || !spec.dropRate || Math.random() >= spec.dropRate) return;
      const pool = POWERUPS.filter(p => {
        if (p.key === this.lastDropType) return false;
        if (!p.buff && this.debuffStreak >= 2) return false;
        return true;
      });
      const list = pool.length ? pool : POWERUPS;
      const total = list.reduce((s, p) => s + p.weight, 0);
      let roll = Math.random() * total;
      let pick = list[0];
      for (const p of list) { roll -= p.weight; if (roll <= 0) { pick = p; break; } }
      this.capsule = {
        x: b.x + b.w / 2, y: b.y + b.h / 2,
        w: 46, h: 20, vy: 95,
        key: pick.key, letter: pick.letter, name: pick.name,
        color: pick.color, buff: pick.buff
      };
      Sound.capsule();
    }

    collectCapsule(cap) {
      const p = this.powers;
      const oldSpeedMul = p.speedMul;
      const spec = POWERUP_BY_KEY[cap.key];
      // 同组互斥：先清除同组旧状态
      if (spec.group) {
        for (const item of POWERUPS) {
          if (item.group !== spec.group) continue;
          p.timers[item.key] = 0;
          if (item.key === 'shape') p.shape = 'normal';
          if (item.key === 'speed') p.speed = 'normal';
          if (item.key === 'weapon') { p.weapon = 'none'; }
          if (item.key === 'catch') { p.catch = false; }
          if (item.key === 'ballMod') { p.ballMod = 'none'; }
        }
        if (spec.group === 'weapon') p.catch = false;
        if (spec.group === 'catch') p.weapon = 'none';
      }
      if (cap.key === 'grow') p.shape = 'grow';
      else if (cap.key === 'shrink') p.shape = 'shrink';
      else if (cap.key === 'laser') p.weapon = 'laser';
      else if (cap.key === 'catch') p.catch = true;
      else if (cap.key === 'thru') p.ballMod = 'thru';
      else if (cap.key === 'slow') p.speed = 'slow';
      else if (cap.key === 'fast') p.speed = 'fast';
      else if (cap.key === 'multi') {
        const src = this.balls.filter(b => b.active && !b.stuck);
        for (const b of src) {
          if (this.balls.length >= 5) break;
          const sp = Math.hypot(b.vx, b.vy) || 265 * p.speedMul;
          const a = Math.atan2(b.vy, b.vx) + rand(-0.42, 0.42);
          this.balls.push({
            x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            r: b.r, active: true, docked: false, squash: 0, squashAngle: 0,
            stuck: false, catchOffset: 0, trail: [], trailDir: null, thruInside: new Set()
          });
        }
      }
      if (spec.duration) p.timers[cap.key] = spec.duration;
      // 接球被激光等互斥道具顶掉时，立刻放开被粘住的球
      if (!p.catch) this.releaseStuckBalls();
      p.scoreMul = p.shape === 'shrink' ? 1.5 : (p.speed === 'fast' ? 1.3 : 1);
      const newSpeedMul = p.speed === 'slow' ? 0.72 : (p.speed === 'fast' ? 1.22 : 1);
      if (newSpeedMul !== oldSpeedMul) this.scaleBallSpeeds(newSpeedMul / oldSpeedMul);
      p.speedMul = newSpeedMul;
      this.lastDropType = cap.key;
      this.debuffStreak = spec.buff ? 0 : this.debuffStreak + 1;
      // 接住胶囊即加分，并享受当前分数倍率；负面道具基础分更高，鼓励主动去接
      const gained = Math.round(spec.score * p.scoreMul);
      this.score += gained;
      this.capsule = null;
      this.floaters.push({
        x: clamp(cap.x, 32, W - 32), y: this.paddle.y - 16,
        text: (spec.buff ? '▲ ' : '▼ ') + spec.name + ' +' + gained,
        color: spec.color, life: 1.0, maxLife: 1.0
      });
      if (spec.buff) Sound.powerUp(); else Sound.powerDown();
    }

    scaleBallSpeeds(ratio) {
      if (this.ballsGone) return;
      for (const b of this.balls) {
        if (b.active && !b.stuck) { b.vx *= ratio; b.vy *= ratio; }
      }
    }

    // 最后一块砖被击碎（小球或激光）：所有球与子弹瞬间消失
    clearBallsAndBullets() {
      this.ballsGone = true;
      this.balls = [];
      this.ball.active = false;
      this.ball.docked = false;
      this.ball.vx = this.ball.vy = 0;
      this.bullets = [];
    }

    updatePowers(fdt) {
      const p = this.powers;
      let changed = false;
      for (const key in p.timers) {
        if (p.timers[key] > 0) {
          p.timers[key] = Math.max(0, p.timers[key] - fdt);
          if (p.timers[key] === 0) {
            changed = true;
            if (key === 'grow' || key === 'shrink') p.shape = 'normal';
            if (key === 'laser') p.weapon = 'none';
            if (key === 'catch') { p.catch = false; this.releaseStuckBalls(); }
            if (key === 'thru') p.ballMod = 'none';
            if (key === 'slow' || key === 'fast') p.speed = 'normal';
          }
        }
      }
      if (changed) {
        p.scoreMul = p.shape === 'shrink' ? 1.5 : (p.speed === 'fast' ? 1.3 : 1);
        const newSpeedMul = p.speed === 'slow' ? 0.72 : (p.speed === 'fast' ? 1.22 : 1);
        if (newSpeedMul !== p.speedMul) this.scaleBallSpeeds(newSpeedMul / p.speedMul);
        p.speedMul = newSpeedMul;
      }
      // 挡板宽度平滑过渡；球速保留原有自然加速曲线，只在状态切换时整体缩放
      const targetW = p.shape === 'grow' ? 88 : (p.shape === 'shrink' ? 44 : 64);
      const k = Math.min(1, fdt * 8);
      this.paddle.w += (targetW - this.paddle.w) * k;
      this.setPaddle(this.paddle.x);
      // 激光发射
      if (p.weapon === 'laser') {
        this.laserCooldown -= fdt;
        if (this.laserCooldown <= 0) {
          this.laserCooldown = 0.45;
          const half = this.paddle.w / 2 - 6;
          this.bullets.push(
            { x: this.paddle.x - half, y: this.paddle.y - 4, vy: -380 },
            { x: this.paddle.x + half, y: this.paddle.y - 4, vy: -380 }
          );
          Sound.laser();
        }
      }
    }

    updateCapsule(fdt) {
      const cap = this.capsule;
      if (!cap) return;
      cap.y += cap.vy * fdt;
      const p = this.paddle;
      if (cap.y + cap.h / 2 >= p.y && cap.y - cap.h / 2 <= p.y + p.h &&
          cap.x + cap.w / 2 >= p.x - p.w / 2 && cap.x - cap.w / 2 <= p.x + p.w / 2) {
        this.collectCapsule(cap);
      } else if (cap.y - cap.h / 2 > H + 20) {
        this.capsule = null;
      }
    }

    updateBullets(fdt) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        if (this.ballsGone) return;
        const bu = this.bullets[i];
        bu.y += bu.vy * fdt;
        if (bu.y < -10) { this.bullets.splice(i, 1); continue; }
        let hit = false;
        for (const b of this.bricks) {
          if (b.hit || b.flash > 0 || b.type === 'hidden' && !b.revealed) continue;
          if (bu.x >= b.x && bu.x <= b.x + b.w && bu.y >= b.y && bu.y <= b.y + b.h) {
            if (b.type === 'iron') {
              // 子弹对铁块无效：只迸火星并被挡下，不扣血
              this.spawnIronSparks(bu.x, bu.y);
              Sound.ironHit();
            } else {
              this.onBrickHit(b, bu.x, bu.y, true);
            }
            hit = true;
            break;
          }
        }
        if (this.ballsGone) return;
        if (hit) this.bullets.splice(i, 1);
      }
    }

    updateLastBrickGuard(fdt) {
      if (!this.balls.some(b => b.active && !b.stuck)) { this.lastBrickIdle = 0; return; }
      if (this.remainingBricks() !== 1) { this.lastBrickIdle = 0; return; }
      this.lastBrickIdle += fdt;
      if (this.lastBrickIdle >= 60) {
        this.lastBrickIdle = 0;
        const b = this.bricks.find(x => !x.hit && x.flash <= 0 && x.type !== 'iron');
        if (b) {
          this.rings.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: 8, grow: 90, life: 0.5, maxLife: 0.5, color: '#fff2a8', width: 6 });
          Sound.thunder();
          this.onBrickHit(b, b.x + b.w / 2, b.y + b.h / 2, true);
        }
      }
    }

    markEffect(key) {
      if (!this.juice || !this.effects[key]) return;
      // 拖尾是持续效果，不覆盖刚刚发生的撞击特效
      if (key === 'trail') {
        if (this.clock - this.lastEffectAt >= 0.9) this.lastEffect = key;
        return;
      }
      this.lastEffect = key;
      this.lastEffectAt = this.clock;
      this.recentEffects = this.recentEffects.filter(r => r.key !== key);
      this.recentEffects.unshift({ key, at: this.clock });
      if (this.recentEffects.length > 8) this.recentEffects.pop();
    }

    triggerHitstop() {
      if (!this.effects.hitstop) return;
      this.hitstop = 4 / 60;
      this.markEffect('hitstop');
    }

    triggerShake(power) {
      if (!this.effects.shake) return;
      this.shake = Math.max(this.shake, clamp(power, 3, 16));
      this.markEffect('shake');
    }

    spawnDebris(b, hitX, hitY) {
      if (!this.effects.debris) return;
      this.markEffect('debris');
      const cols = 4, rows = 4;
      const sw = b.w / cols, sh = b.h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = b.x + (c + 0.5) * sw;
          const y = b.y + (r + 0.5) * sh;
          const a = Math.atan2(y - hitY, x - hitX) + rand(-0.5, 0.5);
          const sp = rand(55, 190);
          this.shards.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(40, 130),
            rot: rand(0, 6.28), vrot: rand(-11, 11),
            w: sw * rand(0.75, 1), h: sh * rand(0.75, 1),
            color: b.color, life: rand(0.65, 1.1), maxLife: 1.1
          });
        }
      }
      // 从小变大的发光光圈（视频「碎片」一招中的冲击波）
      this.rings.push({
        x: b.x + b.w / 2, y: b.y + b.h / 2,
        r: 8, grow: 32, life: 0.4, maxLife: 0.4,
        color: b.color, width: 6
      });
      for (let i = 0; i < 8; i++) {
        const a = rand(0, 6.28), sp = rand(70, 210);
        this.sparks.push({
          x: hitX, y: hitY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: rand(0.18, 0.38), maxLife: 0.38, color: '#ffffff'
        });
      }
    }

    // 铁块命中：迸出金属火星，不产生碎砖
    spawnIronSparks(hitX, hitY) {
      for (let i = 0; i < 9; i++) {
        const a = rand(0, 6.283), sp = rand(70, 210);
        const life = rand(0.14, 0.3);
        this.sparks.push({
          x: hitX, y: hitY,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life, maxLife: life,
          color: i % 3 === 0 ? '#ffffff' : '#ffdf9a'
        });
      }
    }

    // 外层冰壳碎裂：白色冰屑飞散 + 白色冲击圈
    spawnIceShell(b, hitX, hitY) {
      const colors = ['#ffffff', '#f5fbff', '#e4f4ff'];
      for (let i = 0; i < 18; i++) {
        const a = Math.atan2(b.y + b.h / 2 - hitY, b.x + b.w / 2 - hitX) + rand(-1.4, 1.4);
        const sp = rand(60, 190);
        const life = rand(0.5, 0.9);
        this.shards.push({
          x: rand(b.x + 2, b.x + b.w - 2), y: rand(b.y + 2, b.y + b.h - 2),
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(25, 95),
          rot: rand(0, 6.28), vrot: rand(-12, 12),
          w: (BW / 4) * rand(0.75, 1), h: (BH / 4) * rand(0.75, 1),
          color: colors[(Math.random() * colors.length) | 0],
          life, maxLife: life
        });
      }
      this.rings.push({
        x: hitX, y: hitY, r: 4, grow: 56,
        life: 0.34, maxLife: 0.34, color: '#ffffff', width: 3
      });
    }

    // 最后一击专属庆祝：多层同心冲击波 + 彩色纸屑 + 大量放射白光
    spawnFinalBurst(hitX, hitY) {
      const cx = hitX, cy = hitY;
      this.rings.push(
        { x: cx, y: cy, r: 10, grow: 230, life: 1.5,  maxLife: 1.5,  color: '#f2f6ff', width: 4 },
        { x: cx, y: cy, r: 8,  grow: 110, life: 1.05, maxLife: 1.05, color: '#ff5fa2', width: 6 },
        { x: cx, y: cy, r: 6,  grow: 44,  life: 0.78, maxLife: 0.78, color: '#a99bf5', width: 3 }
      );
      const palette = ['#ff5fa2', '#ffd84d', '#5fe5c8', '#a99bf5', '#ff9c5c', '#4ad4f5', '#c8ef5c', '#ffffff'];
      for (let i = 0; i < 84; i++) {
        const a = rand(0, 6.283), sp = rand(110, 390);
        const life = rand(0.9, 1.8);
        this.confetti.push({
          x: cx + rand(-24, 24), y: cy + rand(-24, 24),
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(35, 165),
          w: rand(1.6, 3.2), h: rand(2.4, 5),
          rot: rand(0, 6.28), vrot: rand(-10, 10),
          color: palette[(Math.random() * palette.length) | 0],
          life, maxLife: life
        });
      }
      for (let i = 0; i < 26; i++) {
        const a = rand(0, 6.283), sp = rand(160, 430);
        this.sparks.push({
          x: cx + rand(-5, 5), y: cy + rand(-5, 5),
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: rand(0.22, 0.46), maxLife: 0.46, color: '#ffffff'
        });
      }
    }

    onBrickHit(b, hitX, hitY, fromChain, hitBall, chainHits) {
      const ball = hitBall || this.balls[0] || this.ball;
      const spec = BRICK_TYPES[b.type] || BRICK_TYPES.normal;
      if (this.juice) this.recentEffects = [];

      // 铁块 20 血：只迸金属火星与敲击声，不计分、不连击；剩余 8 血起显示龟裂，归零才碎
      if (b.type === 'iron') {
        b.hp--;
        b.hitFlash = 0.14;
        this.spawnIronSparks(hitX, hitY);
        Sound.ironHit();
        this.triggerHitstop();
        this.triggerShake(2.4);
        if (b.hp <= 0) {
          if (this.effects.flash) {
            b.flash = FLASH_TIME;
            this.markEffect('flash');
          }
          this.spawnDebris(b, hitX, hitY);
          this.lastBrickIdle = 0;
        }
        return;
      }

      this.combo++;
      this.score += fromChain
        ? Math.round(spec.score * this.powers.scoreMul)
        : Math.round((spec.score + this.combo * 2) * this.powers.scoreMul);

      // 1 顿帧 / 2 震屏
      this.triggerHitstop();
      this.triggerShake(3.5 + this.combo * 0.32 + Math.hypot(ball.vx, ball.vy) * 0.012);

      // 7 连击升调
      if (this.effects.combo) {
        const note = Sound.combo(this.combo);
        this.lastNote = note.name;
        this.markEffect('combo');
        this.floaters.push({
          x: clamp(hitX, 28, W - 28), y: hitY - 6,
          text: '♪ ' + note.name + (note.octave ? "'".repeat(Math.min(note.octave, 3)) : ''),
          color: '#ffd45a', life: 0.85, maxLife: 0.85
        });
      }

      // 5 挤压拉伸：撞击瞬间沿法线压扁
      if (this.effects.squash && !fromChain) {
        ball.squash = -0.46;
        ball.squashAngle = this.lastNormalAngle || 0;
        this.markEffect('squash');
      }

      // 多血砖未碎：外层冰壳白色碎裂 / 其他砖出现裂纹，不显示数字，不进入碎片/过关逻辑
      if (b.hp > 1) {
        b.hp--;
        b.hitFlash = 0.1;
        if (b.type === 'ice') {
          b.frozen = false; // 冰层剥落，露出内部 1 血彩砖
          Sound.iceCrack();
          this.spawnIceShell(b, hitX, hitY);
          this.floaters.push({
            x: clamp(b.x + b.w / 2, 28, W - 28), y: b.y - 4,
            text: '冰裂', color: '#ffffff', shadow: '#dff4ff', life: 0.55, maxLife: 0.55
          });
        } else if (b.type === 'hidden') {
          b.revealed = true; // 首次命中显形，不做龟裂，第二击才碎
          Sound.reveal();
          this.rings.push({
            x: b.x + b.w / 2, y: b.y + b.h / 2, r: 4, grow: 34,
            life: 0.26, maxLife: 0.26, color: '#c7d2ff', width: 3
          });
          this.floaters.push({
            x: clamp(b.x + b.w / 2, 28, W - 28), y: b.y - 4,
            text: '显形', color: '#eef1ff', shadow: '#a9b4ff', life: 0.5, maxLife: 0.5
          });
        } else {
          Sound.brickCrack();
        }
        return;
      }

      // 3 闪白 / 4 碎片
      if (this.effects.flash) {
        b.flash = FLASH_TIME;
        this.markEffect('flash');
      }
      this.spawnDebris(b, hitX, hitY);
      this.lastBrickIdle = 0;

      // 爆炸砖：连锁引爆周围 8 格，整条连锁中每块砖最多受一次伤害（chainHits 去重）
      if (b.type === 'blast') {
        Sound.explode();
        this.triggerShake(9);
        const hitSet = chainHits || new Set();
        const queue = [];
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        for (const o of this.bricks) {
          if (o.hit || o.flash > 0 || o.type === 'iron' || o === b || hitSet.has(o)) continue;
          if (Math.abs(o.x + o.w / 2 - cx) <= BW + GX + 2 &&
              Math.abs(o.y + o.h / 2 - cy) <= BH + GY + 2) {
            queue.push(o);
          }
        }
        for (const o of queue) {
          if (hitSet.has(o)) continue;
          hitSet.add(o);
          o.revealed = true;
          this.onBrickHit(o, o.x + o.w / 2, o.y + o.h / 2, true, ball, hitSet);
        }
      }

      // 胶囊掉落
      this.maybeDropCapsule(b);

      // 8 终结演出：撞击最后一块砖 → 所有球与子弹瞬间消失，整体动画暂停
      if (this.remainingBricks() === 0 && !this.ballsGone) {
        this.clearBallsAndBullets();
        this.clearAt = this.clock;
        this.finalHit = { x: hitX, y: hitY };
        if (this.effects.slowmo) {
          this.finalActive = true;
          this.finalPhase = 'pause';
          this.finalElapsed = 0;
          this.timeScale = 0; // 游戏整体动画暂停
          this.zoomFocusFrom = { x: this.zoomFocus.x, y: this.zoomFocus.y };
          this.zoomFocusTo = { x: hitX, y: hitY };
          this.markEffect('slowmo');
          Sound.finaleRiser(); // 暂停期间同步播放：之前击中方块前的上扬音效
        } else {
          this.startBurst();
        }
      }
    }

    // 暂停结束：同时恢复速度、播放全部爆炸特效、恢复镜头
    startBurst() {
      this.finalPhase = 'burst';
      this.finalElapsed = 0;
      this.timeScale = 1;
      this.hitstop = 0;
      if (this.effects.slowmo) Sound.finaleHit();
      this.spawnFinalBurst(this.finalHit.x, this.finalHit.y);
      this.triggerShake(11);
      this.zoomOutActive = true;
      this.zoomOutElapsed = 0;
      this.zoomOutStart = this.zoom;
      this.zoomOutFocusFrom = { x: this.zoomFocus.x, y: this.zoomFocus.y };
      this.zoomTarget = 1;
      this.zoomFocusTo = { x: W / 2, y: H / 2 };
    }

    loseLife() {
      this.lives--;
      this.combo = 0;
      this.ballsGone = false;
      this.balls = [];
      this.ball = this.makeBall(true);
      // 丢球时一律恢复镜头与慢镜，哪怕是在最后一块砖的终结特写中丢球
      this.resetCamera();
      this.won = false;
      this.capsule = null;
      this.bullets = [];
      this.powers = this.freshPowers();
      this.paddle.w = 64;
      this.setPaddle(this.paddle.x);
      if (this.lives <= 0) {
        this.loadLevel(0, false);
      }
      Sound.lose();
    }

    updateFX(dt) {
      const inPause = this.finalActive && this.finalPhase === 'pause';
      // 暂停期间整体动画冻结（timeScale = 0）；镜头、音效、闪白用真实时间同步推进
      this.timeScale = inPause ? 0 : 1;
      if (this.finalActive) this.finalElapsed += dt;
      this.finalFlash = 0;

      if (inPause) {
        const p = clamp(this.finalElapsed / FINAL_PAUSE_REAL, 0, 1);
        const eased = p * p * (3 - 2 * p);
        // 镜头拉近：与音效、闪白同样的播放时长
        this.zoom = 1 + (FINAL_ZOOM - 1) * eased;
        this.zoomFocus.x = this.zoomFocusFrom.x + (this.finalHit.x - this.zoomFocusFrom.x) * eased;
        this.zoomFocus.y = this.zoomFocusFrom.y + (this.finalHit.y - this.zoomFocusFrom.y) * eased;
        // 闪白：与拉近、音效同步，前段亮起后随暂停渐隐
        if (this.effects.flash) this.finalFlash = 0.85 * (1 - p);
        if (this.finalElapsed >= FINAL_PAUSE_REAL) this.startBurst();
      } else if (this.zoomOutActive) {
        // 爆炸同时平滑拉回镜头与焦点
        this.zoomOutElapsed += dt;
        const p = clamp(this.zoomOutElapsed / FINAL_ZOOM_OUT_REAL, 0, 1);
        const eased = p * p * (3 - 2 * p);
        this.zoom = this.zoomOutStart + (1 - this.zoomOutStart) * eased;
        this.zoomFocus.x = this.zoomOutFocusFrom.x + (W / 2 - this.zoomOutFocusFrom.x) * eased;
        this.zoomFocus.y = this.zoomOutFocusFrom.y + (H / 2 - this.zoomOutFocusFrom.y) * eased;
        if (p >= 1) this.zoomOutActive = false;
      } else {
        const k = Math.min(1, dt * 6);
        this.zoom += (this.zoomTarget - this.zoom) * k;
        this.zoomFocus.x += (this.zoomFocusTo.x - this.zoomFocus.x) * k;
        this.zoomFocus.y += (this.zoomFocusTo.y - this.zoomFocus.y) * k;
      }

      const fdt = dt * this.timeScale;

      // 暂停期间整体冻结不抖动；恢复速度后震屏立即生效
      if (inPause) {
        this.shakeX = this.shakeY = this.shakeRot = 0;
      } else if (this.shake > 0.05) {
        this.shake *= Math.exp(-fdt * 11);
        this.shakeX = rand(-this.shake, this.shake);
        this.shakeY = rand(-this.shake, this.shake);
        this.shakeRot = rand(-this.shake, this.shake) * 0.0022;
      } else {
        this.shake = this.shakeX = this.shakeY = this.shakeRot = 0;
      }

      // 冲击光圈从小变大并淡出
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= fdt;
        // 前段快速外扩、后段放缓，贴近视频里冲击波「砰」一下铺开的手感
        r.r = 8 + Math.pow(1 - Math.max(0, r.life) / r.maxLife, 0.6) * r.grow;
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      // 碎片带重力下落
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i];
        s.vy += 460 * fdt;
        s.x += s.vx * fdt;
        s.y += s.vy * fdt;
        s.rot += s.vrot * fdt;
        s.life -= fdt;
        if (s.life <= 0 || s.y > H + 40) this.shards.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * fdt;
        s.y += s.vy * fdt;
        s.life -= fdt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }
      // 彩带纸屑：带重力与轻微空气阻力，旋转飘散
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.vy += 260 * fdt;
        c.vx *= Math.exp(-0.6 * fdt);
        c.x += c.vx * fdt;
        c.y += c.vy * fdt;
        c.rot += c.vrot * fdt;
        c.life -= fdt;
        if (c.life <= 0 || c.y > H + 40) this.confetti.splice(i, 1);
      }
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.y -= 26 * fdt;
        f.life -= fdt;
        if (f.life <= 0) this.floaters.splice(i, 1);
      }
      // 闪白计时
      for (const b of this.bricks) {
        if (b.flash > 0) {
          b.flash -= fdt;
          if (b.flash <= 0) b.hit = true;
        }
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - fdt);
      }
      // 拖尾不按真实时间衰减：顿帧/慢镜只是动画慢播，逻辑速度未变，长度应保持不变
      for (const b of this.balls) {
        if (b.squash < 0) b.squash *= Math.exp(-fdt * 15);
        if (Math.abs(b.squash) < 0.004) b.squash = 0;
      }
    }

    update(dt) {
      dt = Math.min(dt, 0.04);
      if (this.finalPhase !== 'pause') this.clock += dt;
      this.updateFX(dt);

      if (this.won) return;

      // 暂停期间整体动画冻结，不推进物理、顿帧与倒计时
      if (this.finalPhase === 'pause') return;

      // 1 顿帧：物理冻结
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        if (this.hitstop > 0) return;
      }

      // 爆炸播放后结算：进入下一关（最终关后通关）
      if (this.finalActive && this.finalPhase === 'burst' && this.finalElapsed >= FINAL_SETTLE_DELAY) {
        this.finalActive = false;
        this.nextLevel();
        return;
      }
      const sdt = dt * this.timeScale;
      this.updatePowers(sdt);
      this.updateCapsule(sdt);
      this.updateBullets(sdt);
      this.updateLastBrickGuard(sdt);
      // 所有球一视同仁：掉出一颗只移除该球，全部掉光才扣命
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        if (!b.active || b.stuck) continue;
        const res = this.stepBall(b, sdt);
        if (this.ballsGone) return;
        if (res === 'lost') {
          this.balls.splice(i, 1);
          if (this.balls.length === 0) { this.loseLife(); return; }
        }
      }

      // 6 拖尾：按距离采样保留彗尾；慢镜时球走得慢，避免固定点数把长彗尾挤成一点
      if (this.effects.trail) {
        for (const b of this.balls) {
          if (b.active) {
            this.sampleTrail(b);
            this.markEffect('trail');
          }
        }
      }
    }

    // 拖尾长度由逻辑速度决定（speed × TRAIL_TIME 的累计飞行距离），只在转向时清零重新长出；
    // 顿帧/慢镜不推进物理也不采样，拖尾长度原样保留
    sampleTrail(ball) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 1) return;
      const dirX = ball.vx / speed, dirY = ball.vy / speed;
      const pts = ball.trail;
      if (ball.trailDir && ball.trailDir.x * dirX + ball.trailDir.y * dirY < 0.85) {
        pts.length = 0; // 转向：从 0 重新长到匹配逻辑速度的长度
        ball.trailDist = 0;
      }
      ball.trailDir = { x: dirX, y: dirY };
      const prev = pts[pts.length - 1];
      const step = prev ? Math.hypot(ball.x - prev.x, ball.y - prev.y) : 0;
      ball.trailDist = (ball.trailDist || 0) + step;
      if (!prev || step >= TRAIL_STEP) {
        pts.push({ x: ball.x, y: ball.y, d: ball.trailDist });
      }
      const targetDist = speed * TRAIL_TIME;
      while (pts.length > 1 && ball.trailDist - pts[0].d > targetDist) pts.shift();
    }

    // 单球物理步进：场上所有球共用，无主球/额外球之分
    stepBall(ball, sdt) {
      if (this.ballsGone) return null;
      const speed = Math.hypot(ball.vx, ball.vy);
      const steps = speed > 420 ? 3 : 2;
      const sub = sdt / steps;
      const sm = this.powers ? this.powers.speedMul : 1;
      for (let step = 0; step < steps; step++) {
        ball.x += ball.vx * sub;
        ball.y += ball.vy * sub;

        // 穿透：球完全离开某块砖后才清除记录，保证同一块砖穿出前只受一次伤害
        if (ball.thruInside.size) {
          for (const b of ball.thruInside) {
            const px = clamp(ball.x, b.x, b.x + b.w);
            const py = clamp(ball.y, b.y, b.y + b.h);
            const dx = ball.x - px, dy = ball.y - py;
            if (b.hit || b.flash > 0 || dx * dx + dy * dy > ball.r * ball.r) ball.thruInside.delete(b);
          }
        }

        // 左右墙 & 顶墙
        if (ball.x - ball.r < 0) {
          ball.x = ball.r; ball.vx = Math.abs(ball.vx);
          this.onSurfaceImpact(0, ball);
        } else if (ball.x + ball.r > W) {
          ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx);
          this.onSurfaceImpact(Math.PI, ball);
        }
        if (ball.y - ball.r < 0) {
          ball.y = ball.r; ball.vy = Math.abs(ball.vy);
          this.onSurfaceImpact(Math.PI / 2, ball);
        }

        // 挡板
        const p = this.paddle;
        if (ball.vy > 0 && ball.y + ball.r >= p.y && ball.y - ball.r <= p.y + p.h &&
            ball.x >= p.x - p.w / 2 - ball.r && ball.x <= p.x + p.w / 2 + ball.r) {
          if (this.powers.catch) {
            ball.stuck = true;
            ball.catchOffset = clamp(ball.x - p.x, -p.w / 2 + 6, p.w / 2 - 6);
            ball.x = p.x + ball.catchOffset;
            ball.y = p.y - ball.r;
            ball.vx = ball.vy = 0;
            ball.trail = [];
            this.combo = 0;
            Sound.bounce('paddle');
            return 'caught';
          }
          const offset = clamp((ball.x - p.x) / (p.w / 2), -1, 1);
          const angle = -Math.PI / 2 + offset * 1.12;
          const newSpeed = clamp(Math.hypot(ball.vx, ball.vy) * 1.015, 265 * sm, 430 * sm);
          ball.vx = Math.cos(angle) * newSpeed;
          ball.vy = Math.sin(angle) * newSpeed;
          ball.y = p.y - ball.r;
          this.onSurfaceImpact(-Math.PI / 2, ball);
          // 碰到挡板中断连击，重新从 Do 开始升调
          this.combo = 0;
          Sound.bounce('paddle');
          this.triggerShake(2.6);
          if (this.powers.speed === 'slow') {
            this.powers.timers.slow = Math.max(0, this.powers.timers.slow - 0.6);
          }
        }

        // 砖块
        const thru = this.powers.ballMod === 'thru';
        for (const b of this.bricks) {
          if (b.hit || b.flash > 0) continue;
          const nx = clamp(ball.x, b.x, b.x + b.w);
          const ny = clamp(ball.y, b.y, b.y + b.h);
          const dx = ball.x - nx, dy = ball.y - ny;
          if (dx * dx + dy * dy > ball.r * ball.r) continue;
          // 隐藏砖只有真正被球碰到时才显形，不能开局一发球就全亮
          if (b.type === 'hidden' && !b.revealed) b.revealed = true;

          // 穿透规则：铁块不可穿透（照常反弹并受一次撞击）；
          // 其余砖块不论这一次是否被击碎，都直接穿过，且同一块砖穿出前只受一次伤害
          if (thru && b.type !== 'iron') {
            if (!ball.thruInside.has(b)) {
              ball.thruInside.add(b);
              this.onBrickHit(b, nx, ny, false, ball);
            }
            continue;
          }

          const ox = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
          const oy = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
          let normalAngle, axis, sign;
          if (ox < oy) {
            if (ball.x < b.x + b.w / 2) { ball.x = b.x - ball.r; ball.vx = -Math.abs(ball.vx); normalAngle = Math.PI; axis = 'x'; sign = -1; }
            else { ball.x = b.x + b.w + ball.r; ball.vx = Math.abs(ball.vx); normalAngle = 0; axis = 'x'; sign = 1; }
          } else {
            if (ball.y < b.y + b.h / 2) { ball.y = b.y - ball.r; ball.vy = -Math.abs(ball.vy); normalAngle = Math.PI / 2; axis = 'y'; sign = -1; }
            else { ball.y = b.y + b.h + ball.r; ball.vy = Math.abs(ball.vy); normalAngle = -Math.PI / 2; axis = 'y'; sign = 1; }
          }
          // 沿碰撞法线把球推出所有重叠砖，避免 4px 砖缝把球挤进相邻砖导致连续多次扣血
          for (let pass = 0; pass < 4; pass++) {
            let pushed = false;
            for (const o of this.bricks) {
              if (o === b || o.hit || o.flash > 0) continue;
              const px = clamp(ball.x, o.x, o.x + o.w);
              const py = clamp(ball.y, o.y, o.y + o.h);
              const ddx = ball.x - px, ddy = ball.y - py;
              if (ddx * ddx + ddy * ddy > ball.r * ball.r) continue;
              if (axis === 'y') ball.y = sign > 0 ? Math.max(ball.y, o.y + o.h + ball.r) : Math.min(ball.y, o.y - ball.r);
              else ball.x = sign > 0 ? Math.max(ball.x, o.x + o.w + ball.r) : Math.min(ball.x, o.x - ball.r);
              pushed = true;
            }
            if (!pushed) break;
          }
          this.lastNormalAngle = normalAngle;
          this.onSurfaceImpact(normalAngle, ball);
          this.onBrickHit(b, nx, ny, false, ball);
          break;
        }
        if (this.ballsGone) return null;
        if (ball.y - ball.r > H + 20) return 'lost';
      }
      return null;
    }

    onSurfaceImpact(normalAngle, ball) {
      if (this.effects.squash) {
        ball.squash = -0.34;
        ball.squashAngle = normalAngle;
        this.markEffect('squash');
      } else {
        Sound.bounce('wall');
      }
    }

    // 沿轨迹画渐细渐淡的彗尾，主球与额外球共用
    drawTrail(pts, r) {
      if (!pts || pts.length <= 1) return;
      const ctx = this.ctx;
      const n = pts.length;
      const head = pts[n - 1], tail = pts[0];
      if (Math.hypot(head.x - tail.x, head.y - tail.y) <= 0.5) return;
      // 逐点切线法线，路径拐弯时彗尾也平滑不交叉
      const normals = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        const tx = b.x - a.x, ty = b.y - a.y;
        const tl = Math.hypot(tx, ty) || 1;
        normals.push([-ty / tl, tx / tl]);
      }
      const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      g.addColorStop(0, 'rgba(70,170,255,0)');
      g.addColorStop(0.5, 'rgba(90,210,255,0.38)');
      g.addColorStop(1, 'rgba(225,250,255,0.92)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let pass = 0; pass < 2; pass++) {
        const halfW = r * (pass === 0 ? 1.5 : 0.92);
        ctx.globalAlpha = pass === 0 ? 0.32 : 1;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), w = halfW * Math.pow(t, 1.15);
          const x = pts[i].x + normals[i][0] * w, y = pts[i].y + normals[i][1] * w;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let i = n - 1; i >= 0; i--) {
          const t = i / (n - 1), w = halfW * Math.pow(t, 1.15);
          ctx.lineTo(pts[i].x - normals[i][0] * w, pts[i].y - normals[i][1] * w);
        }
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.restore();
    }

    // 单球绘制 + 5 挤压拉伸（所有球共用）
    drawBall(b) {
      const ctx = this.ctx;
      let sx = 1, sy = 1, angle = 0;
      if (this.effects.squash) {
        if (Math.abs(b.squash) > 0.03) {
          angle = b.squashAngle;
          sx = 1 + b.squash;
          sy = 1 - b.squash * 0.55;
        } else {
          const sp = Math.hypot(b.vx, b.vy);
          angle = Math.atan2(b.vy, b.vx);
          sx = 1 + clamp(sp / 1500, 0, 0.26);
          sy = 1 - clamp(sp / 1500, 0, 0.26) * 0.6;
        }
      }
      const spr = this.ballSprite();
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);
      ctx.scale(sx, sy);
      ctx.drawImage(spr.canvas, -(spr.w / 2 + spr.pad), -(spr.h / 2 + spr.pad), spr.w + spr.pad * 2, spr.h + spr.pad * 2);
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // 背景：预烘焙一次，每帧一次 drawImage
      const bgSpr = makeSprite('bg', this.dpr, W, H, 0, g => {
        const bg = g.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0e1430');
        bg.addColorStop(0.55, '#0b0e24');
        bg.addColorStop(1, '#140d29');
        g.fillStyle = bg;
        g.fillRect(0, 0, W, H);
        const glow = g.createRadialGradient(W / 2, H * 0.38, 10, W / 2, H * 0.38, 240);
        glow.addColorStop(0, 'rgba(90,60,190,.15)');
        glow.addColorStop(1, 'transparent');
        g.fillStyle = glow;
        g.fillRect(0, 0, W, H);
      });
      ctx.drawImage(bgSpr.canvas, 0, 0, W, H);

      ctx.save();
      ctx.translate(W / 2 + this.shakeX, H / 2 + this.shakeY);
      ctx.rotate(this.shakeRot);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.zoomFocus.x, -this.zoomFocus.y);

      // 砖块：直接贴预烘焙的辉光精灵
      for (const b of this.bricks) {
        if (b.hit || b.flash > 0 || !b.revealed) continue;
        // 冰封时只贴不透明冰壳，避免内部彩砖的彩色泛光透出；破冰后露出内部砖
        if (b.frozen) {
          const ice = this.iceShellSprite();
          ctx.drawImage(ice.canvas, b.x - ice.pad, b.y - ice.pad, ice.w + ice.pad * 2, ice.h + ice.pad * 2);
        } else {
          const spr = b.type === 'iron' ? this.ironSprite() : this.brickSprite(b.color);
          ctx.save();
          if (b.type === 'blast') {
            ctx.globalAlpha = 0.82 + 0.18 * Math.sin(this.clock * 9 + b.x);
          }
          ctx.drawImage(spr.canvas, b.x - spr.pad, b.y - spr.pad, spr.w + spr.pad * 2, spr.h + spr.pad * 2);
          ctx.restore();
        }
        // 均匀裂纹覆盖层（不显示数字）：硬银/Boss 按 maxHp 等分；铁块 hp<6 时按 Boss 核心的 6 等分方式显示
        let crackScale = 0, lost = 0;
        if (b.type === 'hardSilver' || b.type === 'bossCore') {
          crackScale = b.maxHp; lost = b.maxHp - b.hp;
        } else if (b.type === 'iron' && b.hp < 6) {
          crackScale = 6; lost = 6 - b.hp;
        }
        if (crackScale) {
          const jitter = Math.min(2.5, (b.w / crackScale) * 0.35);
          ctx.save();
          ctx.strokeStyle = 'rgba(20,28,52,.72)';
          ctx.lineWidth = 1.4;
          for (let i = 1; i <= lost && i < crackScale; i++) {
            const sx = b.x + (b.w * i) / crackScale;
            ctx.beginPath();
            ctx.moveTo(sx, b.y + 2);
            ctx.lineTo(sx + jitter, b.y + b.h / 2);
            ctx.lineTo(sx - jitter * 0.7, b.y + b.h - 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (b.hitFlash > 0) {
          ctx.save();
          ctx.globalAlpha = clamp(b.hitFlash / 0.1, 0, 1) * 0.65;
          const fs = this.flashSprite();
          ctx.drawImage(fs.canvas, b.x - fs.pad, b.y - fs.pad, fs.w + fs.pad * 2, fs.h + fs.pad * 2);
          ctx.restore();
        }
      }
      // 闪白砖：先瞬间变白，再一边放大一边淡出
      {
        const spr = this.flashSprite();
        for (const b of this.bricks) {
          if (b.hit || b.flash <= 0) continue;
          const p = clamp(1 - b.flash / FLASH_TIME, 0, 1);
          const scale = 1 + 0.42 * p;
          const w = (spr.w + spr.pad * 2) * scale;
          const h = (spr.h + spr.pad * 2) * scale;
          ctx.globalAlpha = 1 - 0.55 * p;
          ctx.drawImage(spr.canvas, b.x + b.w / 2 - w / 2, b.y + b.h / 2 - h / 2, w, h);
        }
        ctx.globalAlpha = 1;
      }

      // 碎片：贴带辉光的旋转精灵
      if (this.shards.length) {
        for (const s of this.shards) {
          const spr = this.shardSprite(s.color);
          const sc = s.w / (BW / 4);
          const dw = (spr.w + spr.pad * 2) * sc;
          const dh = (spr.h + spr.pad * 2) * sc;
          ctx.save();
          ctx.globalAlpha = clamp(s.life / 0.45, 0, 1);
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.drawImage(spr.canvas, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        }
      }

      // 冲击光圈：从小变大、线宽变细、逐渐淡出（用叠加半透明描边模拟辉光，避免实时模糊）
      if (this.rings.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const r of this.rings) {
          const t = 1 - Math.max(0, r.life) / r.maxLife;
          const alpha = (1 - t) * 0.9;
          const lw = Math.max(1.5, r.width * (1 - t * 0.6));
          ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283);
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = alpha * 0.28;
          ctx.lineWidth = lw + 10 * (1 - t);
          ctx.stroke();
          ctx.globalAlpha = alpha * 0.4;
          ctx.lineWidth = lw + 4 * (1 - t);
          ctx.stroke();
          ctx.globalAlpha = alpha;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 彩带纸屑：最后一击专属，彩色小矩形带轻辉光
      if (this.confetti.length) {
        for (const c of this.confetti) {
          const a = clamp(c.life / 0.5, 0, 1);
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.globalAlpha = a * 0.25;
          ctx.fillRect(-c.w * 0.75, -c.h * 0.75, c.w * 1.5, c.h * 1.5);
          ctx.globalAlpha = a;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          ctx.restore();
        }
      }

      // 放射白色短线
      if (this.sparks.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const s of this.sparks) {
          ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 拖尾：每颗球各自绘制渐细渐淡的彗尾（两层叠加做辉光，无实时模糊）
      if (this.effects.trail) {
        for (const b of this.balls) this.drawTrail(b.trail, b.r);
      }

      // 挡板：预烘焙渐变胶囊
      const p = this.paddle;
      {
        const spr = this.paddleSprite();
        ctx.drawImage(spr.canvas, p.x - p.w / 2 - spr.pad, p.y - spr.pad, spr.w + spr.pad * 2, spr.h + spr.pad * 2);
      }

      // 激光子弹 + 下落胶囊
      if (this.bullets.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ff7676';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#ff4f6a';
        ctx.shadowBlur = 10;
        for (const bu of this.bullets) {
          ctx.beginPath();
          ctx.moveTo(bu.x, bu.y - 6);
          ctx.lineTo(bu.x, bu.y + 4);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (this.capsule) {
        // 与左上角 BUFF 列表一致的胶囊样式：深色底、道具色描边、发光圆点 + 道具名
        const cap = this.capsule;
        ctx.save();
        ctx.translate(cap.x, cap.y);
        ctx.shadowColor = cap.color;
        ctx.shadowBlur = 10;
        ctx.fillStyle = 'rgba(16,20,46,.84)';
        roundRect(ctx, -cap.w / 2, -cap.h / 2, cap.w, cap.h, cap.h / 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = cap.color;
        ctx.lineWidth = 1;
        roundRect(ctx, -cap.w / 2, -cap.h / 2, cap.w, cap.h, cap.h / 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = cap.color;
        ctx.shadowColor = cap.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(-cap.w / 2 + 8, 0, 3, 0, 6.283);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#eef3ff';
        ctx.font = '600 10px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cap.name, -cap.w / 2 + 14, 0.5);
        ctx.restore();
      }

      // 小球 + 5 挤压拉伸：场上每颗球与待发球统一绘制
      if (!this.ballsGone) {
        if (!this.balls.length && (this.ball.docked || this.won)) this.drawBall(this.ball);
        for (const b of this.balls) this.drawBall(b);
      }

      // 7 升调音符浮字（数量少，保留文字与轻辉光）
      for (const f of this.floaters) {
        ctx.save();
        ctx.globalAlpha = clamp(f.life / (f.maxLife * 0.5), 0, 1);
        ctx.font = 'italic 800 15px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.shadow || '#ff9d2e';
        ctx.shadowBlur = 14 * this.dpr;
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      ctx.restore();

      // 暂停期间闪白：与镜头拉近、上扬音效同步播放（真实时间驱动）
      if (this.finalFlash > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,' + this.finalFlash.toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // 未发球提示（有球在场上时不显示）
      if (!this.balls.length && !this.won && !this.ballsGone) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(225,232,255,.85)';
        ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText('点击画面发球', W / 2, H - 96);
        ctx.restore();
      }
      // 新关卡入场横幅
      if (this.levelBanner && this.clock - this.levelBannerAt < 1.8) {
        const age = this.clock - this.levelBannerAt;
        const alpha = clamp(Math.min(age / 0.2, (1.8 - age) / 0.4), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(12,16,38,.8)';
        roundRect(ctx, W / 2 - 96, 52, 192, 30, 15);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,140,255,.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#eef1ff';
        ctx.font = '700 13px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(this.levelBanner, W / 2, 71);
        ctx.restore();
      }
      // 击中最后一块砖的瞬间弹出「过关！」，与视频一致，保持到结算
      if (this.clearAt >= 0) {
        const age = this.clock - this.clearAt;
        const pop = clamp(age / 0.24, 0, 1);
        const scale = 0.68 + 0.32 * (1 - Math.pow(1 - pop, 3)) + 0.05 * Math.sin(pop * Math.PI);
        const text = '过关！';
        ctx.save();
        ctx.translate(W / 2 - 42, H / 2 - 102);
        ctx.scale(scale, scale);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const g = ctx.createLinearGradient(0, -34, 0, 34);
        g.addColorStop(0, '#fff4b8'); g.addColorStop(0.55, '#ffd45c'); g.addColorStop(1, '#ff9445');
        ctx.font = '900 56px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = g;
        ctx.shadowColor = 'rgba(255,196,90,.75)'; ctx.shadowBlur = 28;
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
      if (this.won) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = '#d6dcff';
        ctx.fillText('COMBO ×' + this.combo + '   ·   得分 ' + this.score, W / 2, H / 2 - 44);
        ctx.restore();
      }
    }
  }

  // ---- 页面装配 ----
  const canvasJuice = document.getElementById('canvasJuice');
  const juice = new Game(canvasJuice, ALL_ON, true);
  const games = [juice];

  const juiceStatus = document.getElementById('juiceStatus');
  const comboHud = document.getElementById('comboHud');
  const comboJuice = document.getElementById('comboJuice');
  const pauseMask = document.getElementById('pauseMask');
  const hudLevel = document.getElementById('hudLevel');
  const hudLives = document.getElementById('hudLives');
  const levelSelect = document.getElementById('levelSelect');
  // 只提供 1~12 手工关卡可选；进入无限模式时显示不可选的当前关卡占位项
  const endlessOption = document.createElement('option');
  endlessOption.value = '';
  endlessOption.disabled = true;
  endlessOption.textContent = '无限模式';
  levelSelect.appendChild(endlessOption);
  LEVELS.forEach((lv, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = '第 ' + (i + 1) + ' 关 · ' + lv.name;
    levelSelect.appendChild(opt);
  });
  levelSelect.addEventListener('change', () => {
    juice.loadLevel(Number(levelSelect.value), false);
    paused = false;
    syncPauseUI();
    levelSelect.blur();
  });

  // ---- 游戏说明弹窗：集中展示全部说明内容 ----
  const POWERUP_DESC = {
    grow:   '挡板加宽到 88px，持续 18 秒',
    multi:  '额外分裂出多颗球，各自带独立拖尾',
    catch:  '挡板粘住球，可挪好位置再发球，8 秒后自动发射',
    laser:  '挡板自动发射激光，持续 12 秒（铁块可挡住激光）',
    slow:   '球速降到 72%，持续 8 秒',
    thru:   '球可穿透除铁块外的所有砖块（不论是否击碎），持续 6 秒；铁块不可穿透，同一块砖穿出前只受一次伤害',
    shrink: '挡板缩窄到 44px，但得分 ×1.5，持续 12 秒',
    fast:   '球速升到 122%，得分 ×1.3，持续 10 秒'
  };
  const BRICK_DESC = [
    ['普通砖', '1 血，10 分，击碎有概率掉落胶囊'],
    ['冰封砖', '外层冰壳 + 内部 1 血彩砖，30 分；第一击打碎白色冰层，第二击击碎内部方块'],
    ['硬银砖', '3 血，40 分，需要打三次'],
    ['铁块', '20 血，命中迸出金属火星；剩余血量低于 6 时按 Boss 核心方式显示龟裂，打满 20 次可击碎，不计入通关目标'],
    ['爆炸砖', '1 血，25 分，击碎时连锁引爆周围 8 格内的可破坏砖'],
    ['隐藏砖', '2 血，35 分；平时隐身，首次命中显形（无龟裂），第二次击碎'],
    ['Boss 核心', '6 血，100 分，第 12 关的 Boss']
  ];
  function buildHelp() {
    const effectCards = EFFECTS.map((e, i) =>
      '<div class="help-card" style="--c:' + e.color + '">' +
        '<div class="top"><span class="num">' + (i + 1) + '</span>' + e.name + '</div>' +
        '<p>' + e.desc + '</p></div>').join('');
    const brickList = BRICK_DESC.map(([name, desc]) => '<li><b>' + name + '</b>：' + desc + '</li>').join('');
    const powerupList = POWERUPS.map(p =>
      '<li><span class="help-dot" style="--c:' + p.color + '"></span> <b>' + p.name +
      '</b>（' + (p.buff ? '增益' : '风险换分') + '，+' + p.score + ' 分）：' + POWERUP_DESC[p.key] + '</li>').join('');
    document.getElementById('helpBody').innerHTML =
      '<h3>操作方式</h3>' +
      '<ul><li>鼠标 / 触摸拖动，或 <b>← → / A D</b> 控制挡板</li>' +
      '<li>点击画面或按 <b>空格</b> 发球，<b>P</b> 暂停，<b>R</b> 重新开始</li></ul>' +
      '<h3>玩法</h3>' +
      '<ul><li>12 张手工关卡 + 13 关起无限随机地图，砖块碎裂会掉落胶囊道具，3 条命，一路挑战到最后 Boss 核心</li>' +
      '<li>打击感 8 招全部开启；最后一块砖命中后定格、拉近镜头并爆发</li></ul>' +
      '<h3>打击感 8 招（全开）</h3>' +
      '<div class="help-grid">' + effectCards + '</div>' +
      '<h3>砖块类型</h3><ul>' + brickList + '</ul>' +
      '<h3>胶囊道具</h3>' +
      '<p>接住下落的胶囊立即加分（受当前分数倍率影响），同组道具互斥，新道具会替换旧道具。缩窄与加速属于「风险换分数」的负面效果，但加分远高于增益道具，鼓励主动去接。</p>' +
      '<ul>' + powerupList + '</ul>' +
      '<h3>画面信息</h3>' +
      '<ul><li>画面左上角 <b>BUFF</b> 胶囊：限时道具的剩余秒数（多球等一次性道具不显示倒计时）</li>' +
      '<li>右上角 <b>COMBO</b>：连续命中数与连击升调；画布下方显示关卡、得分与生命</li></ul>';
  }
  buildHelp();

  const helpModal = document.getElementById('helpModal');
  function setHelpOpen(open) {
    helpModal.classList.toggle('show', open);
    helpModal.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  document.getElementById('btnHelp').addEventListener('click', () => setHelpOpen(true));
  document.getElementById('btnHelpClose').addEventListener('click', () => setHelpOpen(false));
  helpModal.addEventListener('click', e => { if (e.target === helpModal) setHelpOpen(false); });

  // ---- 分享海报：使用 Boss 关卡，固定分享内容（无实时战绩数据）----
  const POSTER_W = 720, POSTER_H = 900;
  const POSTER_QR_QUIET = 2;
  // 二维码模块矩阵（版本 3，29×29），内容：https://codejson.cn/games/breakout_feel/
  const POSTER_QR_MODULES = [
    '11111110010010110111001111111',
    '10000010001111110111101000001',
    '10111010111010010000101011101',
    '10111010011100110011001011101',
    '10111010001000110011001011101',
    '10000010010001111111101000001',
    '11111110101010101010101111111',
    '00000000111011101110100000000',
    '11101111101101010100111000100',
    '01000000101100011110111001001',
    '00010110110000001110000110111',
    '00000001000101011110111000010',
    '00011111100011100111111001011',
    '11010001010110001000001001001',
    '00000010001111000100101011011',
    '01001100100011111110101001010',
    '01010011100100100101111001011',
    '00011000000100001100111001101',
    '10000011010001000110010100011',
    '01101001110100001100001011010',
    '10000011001010011100111110000',
    '00000000100111001111100010111',
    '11111110100110100111101011011',
    '10000010110011100100100011010',
    '10111010101100111100111110000',
    '10111010010100101101100110111',
    '10111010111001000001000111001',
    '10000010111100010111101010010',
    '11111110100010001100100010011'
  ];

  function drawPosterQr(g, x, y, size) {
    const n = POSTER_QR_MODULES.length;
    const cell = size / (n + POSTER_QR_QUIET * 2);
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, size, size);
    g.fillStyle = '#141833';
    for (let r = 0; r < n; r++) {
      const row = POSTER_QR_MODULES[r];
      for (let c = 0; c < n; c++) {
        if (row.charAt(c) !== '1') continue;
        g.fillRect(x + (c + POSTER_QR_QUIET) * cell, y + (r + POSTER_QR_QUIET) * cell, cell + 0.6, cell + 0.6);
      }
    }
  }

  function buildSharePoster() {
    const F = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    const c = document.createElement('canvas');
    c.width = POSTER_W;
    c.height = POSTER_H;
    const g = c.getContext('2d');

    // 背景：与游戏界面一致的暗色霓虹渐变
    const bg = g.createLinearGradient(0, 0, 0, POSTER_H);
    bg.addColorStop(0, '#0a0e24');
    bg.addColorStop(1, '#140d29');
    g.fillStyle = bg;
    g.fillRect(0, 0, POSTER_W, POSTER_H);
    const glows = [
      [POSTER_W / 2, 30, 440, 'rgba(84,44,160,.42)'],
      [80, 700, 340, 'rgba(24,88,160,.20)'],
      [640, 720, 340, 'rgba(160,32,110,.22)']
    ];
    glows.forEach(([cx, cy, r, color]) => {
      const glow = g.createRadialGradient(cx, cy, 10, cx, cy, r);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, POSTER_W, POSTER_H);
    });

    // 顶部标识（固定内容）
    g.textAlign = 'left';
    g.fillStyle = '#ff7ab8';
    g.font = `700 14px ${F}`;
    g.fillText('BREAKOUT FEEL · 分享海报', 44, 54);
    g.textAlign = 'right';
    g.fillStyle = '#8c93b8';
    g.font = `400 14px ${F}`;
    g.fillText('codejson.cn', POSTER_W - 44, 54);
    g.textAlign = 'left';

    // 固定亮点卡片（对应 catch_the_cat 的成绩卡片位置）
    roundRect(g, 44, 76, POSTER_W - 88, 118, 18);
    g.fillStyle = 'rgba(23,27,58,.9)';
    g.fill();
    g.strokeStyle = 'rgba(150,140,255,.3)';
    g.lineWidth = 1.5;
    g.stroke();
    const highlights = [
      ['12 关', '手工关卡', '#ff6aa8'],
      ['Boss 核心', '终关挑战', '#ffc845'],
      ['8 招', '打击感全开', '#42d8f5'],
      ['8 种', '胶囊道具', '#eef1ff']
    ];
    highlights.forEach(([val, label, color], i) => {
      const cx = 44 + (POSTER_W - 88) * (i + 0.5) / 4;
      g.textAlign = 'center';
      g.fillStyle = color;
      g.font = `800 ${i === 1 ? 24 : 28}px ${F}`;
      g.fillText(val, cx, 136);
      g.fillStyle = '#9ba2c6';
      g.font = `400 13px ${F}`;
      g.fillText(label, cx, 168);
    });

    // BOSS 关卡快照卡片
    const boardTop = 216;
    roundRect(g, 44, boardTop, POSTER_W - 88, 480, 18);
    g.fillStyle = 'rgba(9,13,32,.95)';
    g.fill();
    g.strokeStyle = 'rgba(150,140,255,.3)';
    g.lineWidth = 1.5;
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#ffc845';
    g.font = `700 15px ${F}`;
    g.fillText('BOSS 关卡 · 第 12 关', POSTER_W / 2, boardTop + 32);

    // 用游戏自身的 Game 绘制 Boss 核心关卡（不干扰正在进行的对局）
    const bossCanvas = document.createElement('canvas');
    const bossGame = new Game(bossCanvas, ALL_ON, true);
    bossGame.reset(LEVELS.length - 1);
    bossGame.render();
    const dpr = bossGame.dpr;
    const cropY = 56, cropH = 340;
    const shotW = 380, shotH = shotW * cropH / W;
    const shotX = (POSTER_W - shotW) / 2, shotY = boardTop + 50;
    g.save();
    roundRect(g, shotX, shotY, shotW, shotH, 12);
    g.clip();
    g.drawImage(bossCanvas, 0, cropY * dpr, W * dpr, cropH * dpr, shotX, shotY, shotW, shotH);
    g.restore();
    roundRect(g, shotX, shotY, shotW, shotH, 12);
    g.strokeStyle = 'rgba(150,140,255,.35)';
    g.lineWidth = 1;
    g.stroke();

    // 页脚 + 二维码（左对齐与卡片左边缘 x=44 对齐）
    const footY = boardTop + 480 + 20;
    g.textAlign = 'left';
    g.fillStyle = '#eef1ff';
    g.font = `700 18px ${F}`;
    g.fillText('打砖块 · Boss核心', 44, footY + 28);
    g.fillStyle = '#9ba2c6';
    g.font = `400 13px ${F}`;
    g.fillText('12 关手工关卡，一路打到最后 Boss 核心', 44, footY + 52);
    g.fillText('顿帧 · 震屏 · 拉近镜头，8 招打击感全开', 44, footY + 72);
    g.fillStyle = '#ff7ab8';
    g.font = `700 15px ${F}`;
    g.fillText('不服你也来试试', 44, footY + 98);
    const qrSize = 116;
    const qrX = POSTER_W - 44 - 8 - qrSize;
    const qrY = footY + 10;
    roundRect(g, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
    g.fillStyle = '#ffffff';
    g.fill();
    g.strokeStyle = '#dbe4f5';
    g.stroke();
    drawPosterQr(g, qrX, qrY, qrSize);
    g.textAlign = 'center';
    g.fillStyle = '#ffc845';
    g.font = `600 12px ${F}`;
    g.fillText('扫码打开游戏', qrX + qrSize / 2, qrY + qrSize + 24);
    g.textAlign = 'left';

    return c;
  }

  const shareOverlay = document.getElementById('shareOverlay');
  const shareImg = document.getElementById('shareImg');
  const shareHint = document.getElementById('shareHint');
  const shareToast = document.getElementById('shareToast');
  const POSTER_FILE = '打砖块-Boss核心-分享海报.png';
  const POSTER_TEXT = '打砖块 · Boss核心关卡，8 招打击感全开，扫码来挑战！';
  let posterUrl = '';

  function showShareToast(msg) {
    shareToast.textContent = msg;
    shareToast.classList.add('show');
    clearTimeout(showShareToast._t);
    showShareToast._t = setTimeout(() => shareToast.classList.remove('show'), 2200);
  }
  function posterDataToBlob(url) {
    const parts = url.split(',');
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }
  function getPosterUrl() {
    if (!posterUrl) posterUrl = buildSharePoster().toDataURL('image/png');
    return posterUrl;
  }
  function setShareOpen(open) {
    if (open) {
      try { shareImg.src = getPosterUrl(); }
      catch (e) { showShareToast('海报生成失败'); return; }
      shareHint.classList.remove('show');
      shareHint.textContent = '';
      shareOverlay.classList.add('show');
      shareOverlay.setAttribute('aria-hidden', 'false');
    } else {
      shareOverlay.classList.remove('show');
      shareOverlay.setAttribute('aria-hidden', 'true');
    }
  }
  document.getElementById('btnShare').addEventListener('click', () => setShareOpen(true));
  document.getElementById('btnShareClose').addEventListener('click', () => setShareOpen(false));
  shareOverlay.addEventListener('click', e => { if (e.target === shareOverlay) setShareOpen(false); });
  document.getElementById('btnShareDownload').addEventListener('click', () => {
    if (!posterUrl) return;
    try {
      const link = document.createElement('a');
      link.download = POSTER_FILE;
      link.href = posterUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      showShareToast('海报图已保存');
    } catch (e) { showShareToast('保存失败'); }
  });
  document.getElementById('btnShareSystem').addEventListener('click', () => {
    if (!posterUrl) return;
    const fail = (msg) => { shareHint.textContent = msg; shareHint.classList.add('show'); };
    if (!navigator.share) { fail('当前浏览器不支持系统分享：可长按上方图片分享。'); return; }
    const pageUrl = /^https?:\/\//.test(location.href) ? location.href : '';
    const textPayload = { title: '打砖块 · 分享海报', text: POSTER_TEXT };
    if (pageUrl) textPayload.url = pageUrl; else textPayload.text += ' ' + location.href;

    let file = null;
    try { file = new File([posterDataToBlob(posterUrl)], POSTER_FILE, { type: 'image/png' }); } catch (e) { file = null; }
    let payload = textPayload;
    if (file) {
      try {
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          payload = { title: '打砖块 · 分享海报', text: POSTER_TEXT, files: [file] };
        }
      } catch (e) { /* 不支持带文件分享 */ }
    }
    const fallback = () => fail('系统分享未打开：可长按上方图片分享，或点浏览器右上角菜单分享。');
    const onFail = (err) => {
      if (err && err.name === 'AbortError') return;
      if (payload.files) {
        const retry = navigator.share(textPayload);
        if (retry && retry.catch) retry.catch((e2) => { if (e2 && e2.name === 'AbortError') return; fallback(); });
        return;
      }
      fallback();
    };
    try {
      const result = navigator.share(payload);
      if (result && result.catch) result.catch(onFail);
    } catch (e) { onFail(e); }
  });
  document.getElementById('btnShareCopy').addEventListener('click', () => {
    if (!posterUrl || !navigator.clipboard || !window.ClipboardItem) { showShareToast('暂不支持复制'); return; }
    try {
      const item = new ClipboardItem({ 'image/png': posterDataToBlob(posterUrl) });
      const result = navigator.clipboard.write([item]);
      if (result && result.then) {
        result.then(() => showShareToast('海报图已复制')).catch(err => {
          showShareToast(err && err.name === 'NotAllowedError' ? '浏览器未授权剪贴板，请改用下载' : '复制失败');
        });
      }
    } catch (e) { showShareToast('复制失败'); }
  });

  // 控制状态
  let paused = false;
  const keys = { left: false, right: false };

  function launchBall() {
    if (paused) return;
    Sound.unlock();
    games.forEach(g => g.launch());
  }

  canvasJuice.addEventListener('pointerdown', launchBall);

  function pointerToX(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * W;
  }
  // 监听整个窗口：鼠标 / 触摸离开画布区域时依然能控制挡板（坐标按画布水平范围换算并自动夹到边界）
  window.addEventListener('pointermove', e => {
    if (paused || shareOverlay.classList.contains('show') || helpModal.classList.contains('show')) return;
    juice.setPaddle(pointerToX(e, canvasJuice));
  });

  window.addEventListener('keydown', e => {
    if (e.target === levelSelect) return; // 下拉列表自身用方向键选关，不控制挡板
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === ' ') { e.preventDefault(); launchBall(); }
    if (e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === 'r' || e.key === 'R') restart();
    if (e.key === 'Escape') { setShareOpen(false); setHelpOpen(false); }
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  function syncPauseUI() {
    document.getElementById('btnStart').textContent = paused ? '⏸' : '▶';
    pauseMask.classList.toggle('show', paused);
  }
  function togglePause() {
    paused = !paused;
    syncPauseUI();
  }
  function restart() {
    juice.loadLevel(0, false);
    paused = false;
    syncPauseUI();
  }
  document.getElementById('btnStart').addEventListener('click', togglePause);
  document.getElementById('btnRestart').addEventListener('click', restart);
  document.getElementById('btnSound').addEventListener('click', function () {
    Sound.setMuted(!Sound.isMuted());
    this.textContent = Sound.isMuted() ? '🔇' : '🔊';
    if (!Sound.isMuted()) Sound.unlock();
  });
  // HUD 更新：左上角展示道具效果倒计时（BUFF 列表）
  function updateHUD() {
    const p = juice.powers;
    const buffs = [];
    for (const item of POWERUPS) {
      if (!item.duration || p.timers[item.key] <= 0) continue;
      const left = Math.ceil(p.timers[item.key]);
      buffs.push('<span class="chip buff" style="--c:' + item.color + '"><span class="dot"></span>' +
        item.name + ' ' + left + 's</span>');
    }
    const html = buffs.join('');
    // 仅在内容变化时写 DOM，避免每帧重排
    if (html !== updateHUD._lastHtml) { juiceStatus.innerHTML = html; updateHUD._lastHtml = html; }
    const combo = juice.effects.combo ? juice.combo : 0;
    const comboText = '×' + combo;
    if (comboText !== updateHUD._lastCombo) { comboJuice.textContent = comboText; updateHUD._lastCombo = comboText; }
    const showCombo = combo >= 2;
    if (showCombo !== updateHUD._lastShowCombo) {
      comboHud.classList.toggle('show', showCombo);
      updateHUD._lastShowCombo = showCombo;
    }
    const lv = getLevel(juice.levelIndex);
    const endless = juice.levelIndex >= LEVELS.length;
    const lvText = (endless
      ? '无限模式 · 第 ' + (juice.levelIndex + 1) + ' 关'
      : '第 ' + (juice.levelIndex + 1) + ' / ' + LEVELS.length + ' 关') +
      ' · ' + lv.name + ' · 得分 ' + juice.score;
    if (lvText !== updateHUD._lastLevel) { hudLevel.textContent = lvText; updateHUD._lastLevel = lvText; }
    if (endless) {
      const label = '无限模式 · 第 ' + (juice.levelIndex + 1) + ' 关';
      if (endlessOption.textContent !== label) endlessOption.textContent = label;
      if (levelSelect.value !== '') levelSelect.value = '';
    } else {
      const levelValue = String(juice.levelIndex);
      if (levelSelect.value !== levelValue) levelSelect.value = levelValue;
    }
    const hearts = '♥'.repeat(Math.max(0, juice.lives)) + '♡'.repeat(Math.max(0, 3 - juice.lives));
    if (hearts !== updateHUD._lastLives) { hudLives.textContent = hearts; updateHUD._lastLives = hearts; }
  }

  // 主循环
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!paused) {
      if (keys.left || keys.right) {
        const step = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        games.forEach(g => g.setPaddle(g.paddle.x + step * 420 * dt));
      }
      games.forEach(g => g.update(dt));
    }
    games.forEach(g => g.render());
    updateHUD();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
