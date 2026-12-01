(function () {
  'use strict';

  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const wishForm = document.getElementById('wishForm');
  const wishInput = document.getElementById('wishInput');
  const charCount = document.getElementById('charCount');
  const submitLabel = document.getElementById('submitLabel');
  const submitBtn = document.querySelector('.submit-btn');
  const wishDone = document.getElementById('wishDone');
  const dailyText = document.getElementById('dailyText');
  const dailyDetail = document.getElementById('dailyDetail');
  const todayDate = document.getElementById('todayDate');
  const currentTime = document.getElementById('currentTime');
  const locationBtn = document.getElementById('locationBtn');
  const locationText = document.getElementById('locationText');
  const weatherItem = document.getElementById('weatherItem');
  const weatherIcon = document.getElementById('weatherIcon');
  const weatherText = document.getElementById('weatherText');
  const debugToggle = document.getElementById('debugToggle');
  const debugPanel = document.getElementById('debugPanel');
  const debugTime = document.getElementById('debugTime');
  const debugWeather = document.getElementById('debugWeather');
  const debugReset = document.getElementById('debugReset');
  const drawer = document.getElementById('drawer');
  const wishList = document.getElementById('wishList');
  const wallEmpty = document.getElementById('wallEmpty');
  const cabinetGrid = document.getElementById('cabinetGrid');
  const cabinetCycle = document.getElementById('cabinetCycle');
  const cabStreak = document.getElementById('cabStreak');
  const cabProgress = document.getElementById('cabProgress');
  const cabTotal = document.getElementById('cabTotal');
  const cardAlbum = document.getElementById('cardAlbum');
  const cardCount = document.getElementById('cardCount');
  const cardStar = document.getElementById('cardStar');
  const cardGold = document.getElementById('cardGold');
  const reveal = document.getElementById('reveal');
  const revealStage = document.getElementById('revealStage');
  const revealRarity = document.getElementById('revealRarity');
  const floatLayer = document.getElementById('floatLayer');
  const tooltip = document.getElementById('coinTooltip');
  const coinHint = document.getElementById('coinHint');
  const coinHintTitle = document.getElementById('coinHintTitle');
  const coinHintDesc = document.getElementById('coinHintDesc');
  const coinHintRecycle = document.getElementById('coinHintRecycle');
  const shareModal = document.getElementById('shareModal');
  const sharePreview = document.getElementById('sharePreview');
  const shareHint = document.getElementById('shareHint');
  const toastEl = document.getElementById('toast');
  const soundBtn = document.getElementById('soundToggle');
  const welcomeModal = document.getElementById('welcomeModal');
  const welcomeConfirm = document.getElementById('welcomeConfirm');

  const WISH_KEY = 'wishpond.wishes.v3';
  const DAY_KEY = 'wishpond.days.v3';
  const CARD_KEY = 'wishpond.cards.v3';
  const USER_KEY = 'wishpond.user.v1';
  const SAVED_SHARE_KEY = 'wishpond.share.saved.v1';
  const SOUND_KEY = 'wishpond.sound.v1';
  const BG_SOURCES = Array.from({ length: 10 }, function (_, i) {
    return 'assets/bgmusic/bgmusic-' + String(i + 1).padStart(2, '0') + '.mp3';
  });
  const DING_SRC = 'assets/audio/coin-ding.mp3';
  const SPLASH_SRC = 'assets/coin-splash.wav';
  const IP_GEO_URLS = [
    'https://ipwho.is/',
    'https://get.geojs.io/v1/ip/geo.json',
    'https://ipinfo.io/json',
    'https://myip.ipip.net/json'
  ];
  const MUSIC_VOLUME = 0.34;
  const MUSIC_RATE = 1;
  const MUSIC_FADE_MS = 3000;
  const MUSIC_GAP_MS = 10000;
  const EPOCH = new Date(2026, 0, 15);
  const CYCLE = 12;

  const RARITIES = {
    copper: { id: 'copper', name: '铜币', label: '普通', color: '#c98f63' },
    silver: { id: 'silver', name: '银币', label: '稀有', color: '#d3e2ee' },
    gold: { id: 'gold', name: '金币', label: '珍贵', color: '#f4c96b' },
    star: { id: 'star', name: '星币', label: '传说', color: '#bfa8ff' }
  };

  const WORDS = [
    '今天适合把一件事，轻轻地放下。',
    '你心里那个反复出现的念头，值得被认真对待。',
    '不必急着实现，先让它被听见。',
    '有些愿望说出来，就已经完成了一半。',
    '把目光放软一点，机会会更容易看见你。',
    '你正在等待的，也在向你走来。',
    '今天许的愿，留给未来的自己拆开。',
    '如果只能选一个，选那个让你眼睛发亮的。',
    '慢一点没关系，水会替你记着。',
    '别小看一个微小的念头，它常常是变化的开始。',
    '愿你今天遇见一个不期而遇的好消息。',
    '把焦虑留在岸上，带着希望下水。',
    '有些门，敲第三次才会开。',
    '你比昨天的自己，又靠近了一点。',
    '愿望不需要宏大，真实就好。',
    '今天，允许自己贪心一点。',
    '心里那句没说出口的话，就写在这里吧。',
    '水流很慢，但从不回头。',
    '你值得一个好结果，也值得等待。',
    '把名字写给水，把结果交给时间。',
    '此刻的平静，本身就是一种实现。',
    '你想要的，或许正在路上堵车。',
    '今天适合重新开始一件小事。',
    '把愿望投进水里，把脚步留给明天。',
    '月亮见过很多愿望，也包括你的。',
    '认真许愿的人，运气都不会太差。'
  ];

  const CARD_FAMILIES = [
    {
      id: 'zodiac', name: '生肖',
      glyphs: ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'],
      names: ['子鼠', '丑牛', '寅虎', '卯兔', '辰龙', '巳蛇', '午马', '未羊', '申猴', '酉鸡', '戌狗', '亥猪'],
      fortunes: [
        '慢慢来，踏实的一步胜过十次空想。', '今天适合把一件事坚持到底。',
        '勇气不是不怕，而是怕也往前一步。', '温和的你，自有你的力量。',
        '别把灵感留在心里，今天就去试试。', '安静一点，答案会浮上来。',
        '你正在奔向一个更好的自己。', '照顾好身边的人，也照顾好自己。',
        '机灵一点，机会就藏在转角。', '把想说的话，认真说出口。',
        '忠诚于自己的选择，时间会证明。', '新的一天，适合重新开始。'
      ]
    },
    {
      id: 'tarot', name: '塔罗',
      glyphs: ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'],
      names: ['愚者', '魔术师', '女祭司', '皇后', '皇帝', '教皇', '恋人', '战车', '力量', '隐者', '命运之轮', '正义'],
      fortunes: [
        '空白不是缺失，是新的可能。', '你手里已经有改变的工具。',
        '相信直觉，它比你以为的更准。', '好好滋养自己，才会开花。',
        '为自己定一个边界，也是一种温柔。', '找到值得坚持的那件事。',
        '心里的选择，其实早已有了答案。', '方向对了，慢一点也没关系。',
        '温柔也是一种强大。', '独处的时间，不是浪费。',
        '转角的东西，正在向你靠近。', '公平会来，但先做好自己那一份。'
      ]
    },
    {
      id: 'astro', name: '星座',
      glyphs: ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'],
      names: ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座'],
      fortunes: [
        '先行动，答案会在路上出现。', '稳定和坚持，是你的好运。',
        '今天多听一个人把话说完。', '你的敏感，是珍贵的天赋。',
        '被看见之前，先好好照亮自己。', '别苛求完美，完成就很好。',
        '平衡不是妥协，是清醒。', '放下执念，才能看见真相。',
        '远方值得去，眼下也值得珍惜。', '再坚持一下，你比想象中近。',
        '你的独特，不需要解释。', '允许自己偶尔漂一会儿。'
      ]
    }
  ];

  const CARD_POOL = [];
  CARD_FAMILIES.forEach(function (family) {
    family.names.forEach(function (name, i) {
      CARD_POOL.push({
        family: family.id,
        familyName: family.name,
        name: name,
        glyph: family.glyphs[i],
        fortune: family.fortunes[i]
      });
    });
  });

  // 36 种牌型 × 4 种品质 = 144 个卡册槽位
  const RARITY_ORDER = ['copper', 'silver', 'gold', 'star'];
  const CARD_SLOTS = [];
  CARD_POOL.forEach(function (template) {
    RARITY_ORDER.forEach(function (rarityId) {
      CARD_SLOTS.push(Object.assign({}, template, { rarity: rarityId }));
    });
  });

  const BLESSINGS = [
    '愿你今天被温柔以待', '希望你期待的事如期而至', '愿你的努力都有回响',
    '今天也要好好吃饭', '愿你遇见一个好消息', '希望这场雨快点停',
    '愿你心里的人平安喜乐', '所有等待都会值得', '愿你少一点内耗，多一点开心',
    '愿你拥有说走就走的勇气', '希望你的猫今晚也睡得很香', '愿你的坚持被看见',
    '今天允许自己慢一点', '愿你下班路上有好看的晚霞', '希望你不再为小事为难自己',
    '愿你存下一点小确幸', '希望你的心事有人听', '愿你今天不用假装坚强',
    '愿你种下的东西会开花', '希望明天的你更喜欢今天的自己', '愿你被世界轻轻接住',
    '希望你的电话来自好消息', '愿你今晚做个好梦', '希望你找回丢失的灵感',
    '愿你和想念的人早日见面', '希望你的疲惫被治愈', '愿你今天有意外之喜',
    '希望你敢于开始那件小事', '愿你所念皆如愿', '希望你的日子慢慢变好',
    '愿你始终保有好奇心', '希望你的付出都有人记得'
  ];

  const STRANGERS = ['一位路人', '晚风', '小满', '阿禾', '匿名的人', '路过的人', '月亮', '一只猫'];
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  const WEATHER_ICONS = {
    sun: '<circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" />',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 9.5 4.25 4.25 0 0 0 7 18Z" />',
    rain: '<path d="M7 17h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8.5 4.25 4.25 0 0 0 7 17ZM8 20l-1 2.5M12 20l-1 2.5M16 20l-1 2.5" />',
    snow: '<path d="M7 17h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8.5 4.25 4.25 0 0 0 7 17ZM8 20v3M6.5 21.5h3M12 20v3M10.5 21.5h3M16 20v3M14.5 21.5h3" />',
    fog: '<path d="M7 13h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 4.5 4.25 4.25 0 0 0 7 13ZM4 17h16M7 21h10" />',
    storm: '<path d="M7 16h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 7.5 4.25 4.25 0 0 0 7 16ZM13 17l-3 4h3l-2 3" />'
  };

  const TIME_THEMES = {
    deepNight: { top: [2, 7, 19], mid: [7, 18, 41], bottom: [18, 43, 69], star: 1, celestial: { x: 0.78, y: 0.12, color: [246, 240, 214], glow: 0.34 }, horizon: [140, 200, 225, 0.10] },
    dawn: { top: [7, 17, 43], mid: [49, 54, 94], bottom: [217, 141, 114], star: 0.25, celestial: { x: 0.82, y: 0.42, color: [255, 216, 168], glow: 0.30 }, horizon: [255, 180, 130, 0.28] },
    morning: { top: [42, 95, 138], mid: [122, 169, 184], bottom: [216, 230, 210], star: 0, celestial: { x: 0.72, y: 0.32, color: [255, 241, 201], glow: 0.28 }, horizon: [255, 240, 200, 0.22] },
    day: { top: [22, 90, 134], mid: [61, 143, 176], bottom: [159, 208, 206], star: 0, celestial: { x: 0.78, y: 0.18, color: [255, 248, 223], glow: 0.30 }, horizon: [200, 235, 235, 0.18] },
    dusk: { top: [27, 29, 70], mid: [107, 63, 105], bottom: [224, 138, 86], star: 0.35, celestial: { x: 0.82, y: 0.46, color: [255, 192, 122], glow: 0.36 }, horizon: [255, 150, 90, 0.32] },
    night: { top: [5, 10, 26], mid: [11, 23, 48], bottom: [27, 53, 80], star: 0.85, celestial: { x: 0.78, y: 0.14, color: [255, 246, 216], glow: 0.32 }, horizon: [140, 200, 225, 0.11] }
  };
  const TIME_BANDS = [
    { key: 'dawn', start: 5 }, { key: 'morning', start: 7 }, { key: 'day', start: 10 },
    { key: 'dusk', start: 17 }, { key: 'night', start: 20 }, { key: 'deepNight', start: 23 }
  ];
  const WEATHER_SCENES = {
    none: { clouds: 0, cloudAlpha: 0, cloudColor: [130, 145, 165], rain: 0, rainLen: 1, snow: 0, fog: 0, star: 1, celestial: 1, glow: 1, desat: 0 },
    clear: { clouds: 0, cloudAlpha: 0, cloudColor: [130, 145, 165], rain: 0, rainLen: 1, snow: 0, fog: 0, star: 1, celestial: 1.15, glow: 1.2, desat: 0 },
    overcast: { clouds: 1, cloudAlpha: 0.55, cloudColor: [120, 135, 150], rain: 0, rainLen: 1, snow: 0, fog: 0.1, star: 0, celestial: 0.15, glow: 0.4, desat: 0.3 },
    lightRain: { clouds: 0.9, cloudAlpha: 0.38, cloudColor: [110, 125, 145], rain: 0.375, rainLen: 0.5, snow: 0, fog: 0.15, star: 0, celestial: 0.12, glow: 0.3, desat: 0.15 },
    heavyRain: { clouds: 1, cloudAlpha: 0.62, cloudColor: [90, 105, 125], rain: 1, rainLen: 1, snow: 0, fog: 0.2, star: 0, celestial: 0.05, glow: 0.2, desat: 0.25 },
    snow: { clouds: 0.95, cloudAlpha: 0.5, cloudColor: [175, 188, 205], rain: 0, rainLen: 1, snow: 1, fog: 0.12, star: 0, celestial: 0.15, glow: 0.35, desat: 0.1 }
  };
  const SCENE_FADE_MS = 2500;

  let W = 0;
  let H = 0;
  let DPR = 1;
  let horizon = 0;
  let stars = [];
  let clouds = [];
  let rainDrops = [];
  let snowFlakes = [];
  let actualWeatherScene = 'none';
  let sceneTimeKey = '';
  let sceneWeatherKey = 'none';
  let sceneFrom = null;
  let sceneChangedAt = 0;
  let ripples = [];
  let coins = [];
  let splashes = [];
  let settled = [];
  let wishes = loadJSON(WISH_KEY, []);
  let dayMap = loadJSON(DAY_KEY, {});
  let cards = loadJSON(CARD_KEY, []);
  let ambientWishes = [];
  let pendingWish = false;
  let currentDayKey = '';
  let soundOn = true;
  let soundGestureWait = false;
  let music = null;
  let musicFade = 0;
  let musicTimer = null;
  let musicCycleToken = 0;
  let lastMusicIndex = -1;
  let todayCoin = null;
  let userId = '';
  let coinHintOpen = false;
  let activeHintCoin = null;
  let locationRequestId = 0;
  let shareDataUrl = '';
  let shareFileName = '';
  let savedShareName = '';
  let toastTimer = null;

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (err) {
      // localStorage 不可用时退化为内存数据
    }
    return fallback;
  }

  function saveAll() {
    try {
      localStorage.setItem(WISH_KEY, JSON.stringify(wishes));
      localStorage.setItem(DAY_KEY, JSON.stringify(dayMap));
      localStorage.setItem(CARD_KEY, JSON.stringify(cards));
    } catch (err) {
      // 忽略写入失败
    }
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h;
  }

  // 纯前端 MD5：用于把「用户 id + 日期」稳定地映射成同一张卡
  function md5Hex(message) {
    const bytes = new TextEncoder().encode(message);
    const bitLen = bytes.length * 8;
    const size = (Math.floor((bytes.length + 9) / 64) + 1) * 64;
    const buf = new ArrayBuffer(size);
    const bytesView = new Uint8Array(buf);
    const view = new DataView(buf);
    bytesView.set(bytes);
    bytesView[bytes.length] = 0x80;
    view.setUint32(size - 8, bitLen >>> 0, true);
    view.setUint32(size - 4, Math.floor(bitLen / 4294967296), true);

    const shift = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
      5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
      4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
      6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    const k = new Uint32Array(64);
    for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;

    let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
    const words = new Uint32Array(16);
    for (let off = 0; off < size; off += 64) {
      for (let j = 0; j < 16; j++) words[j] = view.getUint32(off + j * 4, true);
      let A = a, B = b, C = c, D = d;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (B & C) | (~B & D); g = i; }
        else if (i < 32) { f = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { f = C ^ (B | ~D); g = (7 * i) % 16; }
        const sum = (A + f + k[i] + words[g]) >>> 0;
        const rotated = (sum << shift[i]) | (sum >>> (32 - shift[i]));
        A = D; D = C; C = B;
        B = (B + rotated) >>> 0;
      }
      a = (a + A) >>> 0; b = (b + B) >>> 0; c = (c + C) >>> 0; d = (d + D) >>> 0;
    }
    return [a, b, c, d].map(function (word) {
      let out = '';
      for (let i = 0; i < 4; i++) out += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0');
      return out;
    }).join('');
  }

  function getUserId() {
    let id = '';
    try { id = localStorage.getItem(USER_KEY) || ''; } catch (err) { /* 忽略 */ }
    if (!id) {
      id = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : 'u-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(USER_KEY, id); } catch (err) { /* 忽略 */ }
    }
    return id;
  }

  // md5(用户 id + 年月日) → 前 8 位定位卡牌，后 8 位定位品质；同一天结果恒定
  function cardForDay(key) {
    const digest = md5Hex(userId + key);
    const cardIndex = parseInt(digest.slice(0, 8), 16) >>> 0;
    const quality = parseInt(digest.slice(8, 16), 16) >>> 0;
    const roll = quality % 100;
    const r = roll < 4 ? RARITIES.star
      : (roll < 17 ? RARITIES.gold : (roll < 45 ? RARITIES.silver : RARITIES.copper));
    return Object.assign({}, CARD_POOL[cardIndex % CARD_POOL.length], {
      id: 'day-' + key,
      rarity: r.id,
      day: key,
      time: Date.now()
    });
  }

  function dateKeyOf(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function todayKey() {
    return dateKeyOf(new Date());
  }

  function dateFromKey(key) {
    const p = key.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  function dayNumber(key) {
    const d = dateFromKey(key);
    const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const b = Date.UTC(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate());
    return Math.round((a - b) / 86400000);
  }

  function rarityFor(key) {
    const n = hashString('coin:' + key) % 100;
    if (n < 4) return RARITIES.star;
    if (n < 17) return RARITIES.gold;
    if (n < 45) return RARITIES.silver;
    return RARITIES.copper;
  }

  function seedDemo() {
    try {
      if (localStorage.getItem(WISH_KEY) || localStorage.getItem(DAY_KEY)) return;
    } catch (err) {
      return;
    }
    const now = new Date();
    const samples = [
      '愿家人平安，四季无忧',
      '希望下次旅行能看到海',
      '愿所有的等待都有回应',
      '想变成一个更勇敢的人',
      '愿世界温柔待你'
    ];
    for (let i = 5; i >= 1; i--) {
      if (i === 3) continue;
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = dateKeyOf(d);
      const r = rarityFor(key);
      const time = d.getTime() + 20 * 3600000;
      dayMap[key] = { claimed: true, time: time, rarity: r.id, count: 1 };
      wishes.push({ id: 'seed-' + i, text: samples[(5 - i) % samples.length], time: time, day: key, rarity: r.id });
    }
    wishes.sort(function (a, b) { return b.time - a.time; });
    [2, 13, 26].forEach(function (idx, n) {
      const r = n === 1 ? RARITIES.gold : RARITIES.copper;
      cards.push(Object.assign({}, CARD_POOL[idx], {
        id: 'seed-card-' + n,
        rarity: r.id,
        time: Date.now() - (n + 1) * 86400000
      }));
    });
    saveAll();
  }

  function calcStreak() {
    let streak = 0;
    const d = new Date();
    const today = dayMap[todayKey()];
    if (!today || !today.claimed) d.setDate(d.getDate() - 1);
    while (true) {
      const rec = dayMap[dateKeyOf(d)];
      if (rec && rec.claimed) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 604800000) return Math.floor(diff / 86400000) + ' 天前';
    const d = new Date(ts);
    return d.getMonth() + 1 + '月' + d.getDate() + '日';
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  function cycleSlots() {
    const tn = dayNumber(todayKey());
    const ci = Math.floor(tn / CYCLE);
    const slots = [];
    for (let s = 0; s < CYCLE; s++) {
      const dn = ci * CYCLE + s;
      const d = new Date(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate() + dn);
      const key = dateKeyOf(d);
      const num = dayNumber(key);
      const rec = dayMap[key];
      let status;
      if (num > tn) status = 'locked';
      else if (rec && rec.claimed) status = 'claimed';
      else if (num === tn) status = 'today';
      else status = 'missed';
      slots.push({ key: key, date: d, num: num, status: status, rarity: rarityFor(key), rec: rec });
    }
    return { index: ci, slots: slots, claimed: slots.filter(function (s) { return s.status === 'claimed'; }).length };
  }

  function setFormLocked(locked) {
    wishInput.disabled = locked;
    submitBtn.disabled = locked;
    wishInput.placeholder = locked ? '明日再来许愿吧' : '写下今天的心愿…';
    submitLabel.textContent = locked ? '今日已许愿' : '投币许愿';
    // 今日已许愿：隐藏输入框与投币按钮，只留一行状态说明
    wishForm.hidden = locked;
    wishDone.hidden = !locked;
  }

  function renderDaily() {
    const key = todayKey();
    dailyText.textContent = WORDS[hashString('word:' + key) % WORDS.length];
    const claimed = !!(dayMap[key] && dayMap[key].claimed);
    setFormLocked(claimed || pendingWish);
  }

  function updateTip() {
    const key = todayKey();
    const r = rarityFor(key);
    const claimed = !!(dayMap[key] && dayMap[key].claimed);
    if (claimed) {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const diff = Math.max(0, next - now);
      const hh = String(Math.floor(diff / 3600000)).padStart(2, '0');
      const mm = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
      const ss = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
      dailyDetail.textContent = '今日 ' + r.name + ' · 已领取 · 距明日 ' + hh + ':' + mm + ':' + ss;
    } else {
      dailyDetail.textContent = '今日 ' + r.name + ' · ' + r.label + ' · 尚未领取';
    }
  }

  function updateClock() {
    const now = new Date();
    todayDate.textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() +
      '日 星期' + WEEKDAYS[now.getDay()];
    currentTime.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(function (n) { return String(n).padStart(2, '0'); }).join(':');
    applyScene();
  }

  function timeKeyForHour(hour) {
    let key = 'deepNight';
    TIME_BANDS.forEach(function (band) { if (hour >= band.start) key = band.key; });
    return key;
  }

  function mix(a, b, p) { return a + (b - a) * p; }
  function mixColor(a, b, p) {
    return [mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p)];
  }
  function colorStr(c, alpha) {
    const rgb = Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]);
    return alpha == null ? 'rgb(' + rgb + ')' : 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')';
  }
  function desatColor(c, amount) {
    const gray = (c[0] + c[1] + c[2]) / 3;
    return [mix(c[0], gray, amount), mix(c[1], gray, amount), mix(c[2], gray, amount)];
  }

  function applyScene() {
    const nextTime = debugTime.value === 'auto' ? timeKeyForHour(new Date().getHours()) : debugTime.value;
    const nextWeather = debugWeather.value === 'auto' ? actualWeatherScene : debugWeather.value;
    if (nextTime === sceneTimeKey && nextWeather === sceneWeatherKey) return;
    sceneFrom = sceneTimeKey ? { time: sceneTimeKey, weather: sceneWeatherKey } : null;
    sceneTimeKey = nextTime;
    sceneWeatherKey = nextWeather;
    sceneChangedAt = performance.now();
  }

  function resolvedScene(now) {
    const p = sceneFrom ? Math.min(1, (now - sceneChangedAt) / SCENE_FADE_MS) : 1;
    const fromT = TIME_THEMES[sceneFrom ? sceneFrom.time : sceneTimeKey];
    const toT = TIME_THEMES[sceneTimeKey];
    const fromW = WEATHER_SCENES[sceneFrom ? sceneFrom.weather : sceneWeatherKey];
    const toW = WEATHER_SCENES[sceneWeatherKey];
    const desat = mix(fromW.desat, toW.desat, p);
    const scene = {
      top: desatColor(mixColor(fromT.top, toT.top, p), desat),
      mid: desatColor(mixColor(fromT.mid, toT.mid, p), desat),
      bottom: desatColor(mixColor(fromT.bottom, toT.bottom, p), desat),
      star: mix(fromT.star * fromW.star, toT.star * toW.star, p),
      horizonColor: [
        mix(fromT.horizon[0], toT.horizon[0], p),
        mix(fromT.horizon[1], toT.horizon[1], p),
        mix(fromT.horizon[2], toT.horizon[2], p)
      ],
      horizonAlpha: mix(fromT.horizon[3], toT.horizon[3], p),
      celX: mix(fromT.celestial.x, toT.celestial.x, p),
      celY: mix(fromT.celestial.y, toT.celestial.y, p),
      celColor: mixColor(fromT.celestial.color, toT.celestial.color, p),
      celGlow: mix(fromT.celestial.glow * fromW.glow, toT.celestial.glow * toW.glow, p),
      celAlpha: mix(fromW.celestial, toW.celestial, p),
      clouds: mix(fromW.clouds, toW.clouds, p),
      cloudAlpha: mix(fromW.cloudAlpha, toW.cloudAlpha, p),
      cloudColor: mixColor(fromW.cloudColor, toW.cloudColor, p),
      rain: mix(fromW.rain, toW.rain, p),
      rainLen: mix(fromW.rainLen, toW.rainLen, p),
      snow: mix(fromW.snow, toW.snow, p),
      fog: mix(fromW.fog, toW.fog, p)
    };
    if (p >= 1 && sceneFrom) sceneFrom = null;
    return scene;
  }

  function buildWeatherParticles() {
    clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({
        x: Math.random() * W,
        y: 24 + Math.random() * horizon * 0.55,
        w: 90 + Math.random() * 130,
        h: 16 + Math.random() * 22,
        speed: 0.004 + Math.random() * 0.006,
        phase: Math.random() * Math.PI * 2
      });
    }
    rainDrops = [];
    for (let i = 0; i < 120; i++) {
      const depth = Math.random();
      rainDrops.push({
        x: Math.random() * W,
        y: Math.random() * horizon,
        depth: depth,
        len: 10 + depth * 12,
        width: 0.5 + depth * 0.35,
        alpha: 0.28 + depth * 0.32,
        speed: 0.38 + depth * 0.32
      });
    }
    snowFlakes = [];
    for (let i = 0; i < 80; i++) {
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * horizon,
        r: 1.4 + Math.random() * 1.6,
        speed: 0.02 + Math.random() * 0.025,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function updateWeather(dt, now) {
    clouds.forEach(function (c) {
      c.x += c.speed * dt;
      if (c.x - c.w > W) c.x = -c.w * 0.6;
    });
    rainDrops.forEach(function (d) {
      d.y += d.speed * dt;
      d.x += d.speed * 0.22 * dt;
      if (d.y > horizon) { d.y = -d.len; d.x = Math.random() * W; }
    });
    snowFlakes.forEach(function (f) {
      f.y += f.speed * dt;
      f.x += Math.sin(now * 0.001 + f.phase) * 0.012 * dt;
      if (f.y > horizon) { f.y = -4; f.x = Math.random() * W; }
    });
  }

  function hideWeather() {
    weatherItem.hidden = true;
    weatherText.textContent = '';
    actualWeatherScene = 'none';
    applyScene();
  }

  function weatherInfo(code) {
    if (code === 0 || code === 1 || code === 2) {
      return { label: code === 0 ? '晴' : (code === 1 ? '晴间多云' : '多云'), icon: code === 2 ? 'cloud' : 'sun', scene: 'clear' };
    }
    if (code === 3 || code === 45 || code === 48) {
      return { label: code === 3 ? '阴' : '雾', icon: code === 3 ? 'cloud' : 'fog', scene: 'overcast' };
    }
    if (code >= 51 && code <= 64) return { label: code <= 57 ? '毛毛雨' : '雨', icon: 'rain', scene: 'lightRain' };
    if (code >= 65 && code <= 67) return { label: code === 65 ? '大雨' : '冻雨', icon: 'rain', scene: code === 65 ? 'heavyRain' : 'lightRain' };
    if (code >= 71 && code <= 77) return { label: '雪', icon: 'snow', scene: 'snow' };
    if (code === 80 || code === 81) return { label: '阵雨', icon: 'rain', scene: 'lightRain' };
    if (code === 82) return { label: '暴雨', icon: 'rain', scene: 'heavyRain' };
    if (code === 85 || code === 86) return { label: '阵雪', icon: 'snow', scene: 'snow' };
    if (code === 95 || code === 96 || code === 99) return { label: '雷阵雨', icon: 'storm', scene: 'heavyRain' };
    return { label: '天气多变', icon: 'cloud', scene: 'overcast' };
  }

  function fetchJson(url, timeoutMs) {
    if (!window.fetch) return Promise.reject(new Error('fetch unavailable'));
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 9000) : null;
    return fetch(url, controller ? { signal: controller.signal } : undefined)
      .then(function (res) {
        if (!res.ok) throw new Error('request failed');
        return res.json();
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        return data;
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  function parseOpenMeteo(data) {
    const current = data && data.current;
    if (!current || typeof current.temperature_2m !== 'number' || typeof current.weather_code !== 'number') return null;
    return { temp: current.temperature_2m, info: weatherInfo(current.weather_code) };
  }

  function parseMetNo(data) {
    const ts = data && data.properties && data.properties.timeseries && data.properties.timeseries[0];
    if (!ts || !ts.data || !ts.data.instant || !ts.data.instant.details) return null;
    const details = ts.data.instant.details;
    if (typeof details.air_temperature !== 'number') return null;
    const next = ts.data.next_1_hours && ts.data.next_1_hours.details;
    const precip = next && typeof next.precipitation_amount === 'number' ? next.precipitation_amount : 0;
    const cloud = typeof details.cloud_area_fraction === 'number' ? details.cloud_area_fraction : 0;
    let info;
    if (precip >= 4) info = { label: '大雨', icon: 'rain', scene: 'heavyRain' };
    else if (precip >= 0.5) info = { label: '雨', icon: 'rain', scene: 'lightRain' };
    else if (cloud >= 85) info = { label: '阴', icon: 'cloud', scene: 'overcast' };
    else if (cloud >= 40) info = { label: '多云', icon: 'cloud', scene: 'clear' };
    else info = { label: '晴', icon: 'sun', scene: 'clear' };
    return { temp: details.air_temperature, info: info };
  }

  function parseWttr(data) {
    const current = data && data.current_condition && data.current_condition[0];
    if (!current) return null;
    const temp = parseFloat(current.temp_C);
    const code = parseInt(current.weatherCode, 10);
    if (!isFinite(temp) || !isFinite(code)) return null;
    let info = weatherInfo(code);
    if (code === 149 || code === 248) info = { label: '雾', icon: 'fog', scene: 'overcast' };
    return { temp: temp, info: info };
  }

  function showWeather(result) {
    weatherIcon.innerHTML = WEATHER_ICONS[result.info.icon] || WEATHER_ICONS.sun;
    weatherText.textContent = result.info.label + ' ' + Math.round(result.temp) + '°';
    weatherItem.hidden = false;
    actualWeatherScene = result.info.scene || 'none';
    applyScene();
  }

  function loadWeather(lat, lon, token) {
    if (!window.fetch) return;
    const la = lat.toFixed(4);
    const lo = lon.toFixed(4);
    const sources = [
      { url: 'https://api.open-meteo.com/v1/forecast?latitude=' + la +
          '&longitude=' + lo + '&current=temperature_2m,weather_code&timezone=auto', parse: parseOpenMeteo },
      { url: 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + la + '&lon=' + lo, parse: parseMetNo },
      { url: 'https://wttr.in/' + la + ',' + lo + '?format=j1', parse: parseWttr }
    ];
    let index = 0;
    function next() {
      if (index >= sources.length || token !== locationRequestId) return;
      const source = sources[index++];
      fetchJson(source.url, 9000).then(function (data) {
        const result = source.parse(data);
        if (!result) throw new Error('weather data missing');
        if (token === locationRequestId) showWeather(result);
      }).catch(function () {
        if (token !== locationRequestId) return;
        if (index >= sources.length) hideWeather();
        else next();
      });
    }
    next();
  }

  function formatCoords(lat, lon) {
    return Math.abs(lat).toFixed(2) + '°' + (lat >= 0 ? 'N' : 'S') + ' ' +
      Math.abs(lon).toFixed(2) + '°' + (lon >= 0 ? 'E' : 'W');
  }

  function reverseGeocode(lat, lon, token) {
    if (!window.fetch) return;
    const url = 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat.toFixed(4) +
      '&longitude=' + lon.toFixed(4) + '&localityLanguage=zh';
    fetch(url).then(function (res) {
      if (!res.ok) throw new Error('geocode request failed');
      return res.json();
    }).then(function (data) {
      if (token !== locationRequestId) return;
      const name = data && (data.city || data.locality || data.principalSubdivision || '');
      if (name) locationText.textContent = name;
    }).catch(function () {
      // 反向解析失败时保留经纬度作为位置
    });
  }

  function loadWeatherByCity(city, token) {
    fetchJson('https://wttr.in/' + encodeURIComponent(city) + '?format=j1', 10000)
      .then(function (data) {
        if (token !== locationRequestId) return;
        const result = parseWttr(data);
        if (result) showWeather(result);
        else hideWeather();
      })
      .catch(function () { if (token === locationRequestId) hideWeather(); });
  }

  // 设备定位不可用时，用网络定位兜底获取天气
  function loadWeatherByIp(token) {
    if (!window.fetch) return;
    let index = 0;
    function tryNext() {
      if (index >= IP_GEO_URLS.length || token !== locationRequestId) return;
      const url = IP_GEO_URLS[index++];
      fetchJson(url, 9000).then(function (data) {
        if (!data || data.success === false || token !== locationRequestId) { tryNext(); return; }
        let lat = parseFloat(data.latitude);
        let lon = parseFloat(data.longitude);
        if ((!isFinite(lat) || !isFinite(lon)) && typeof data.loc === 'string') {
          const parts = data.loc.split(',');
          lat = parseFloat(parts[0]);
          lon = parseFloat(parts[1]);
        }
        const locData = data.data && data.data.location ? data.data.location : data.location;
        if ((!isFinite(lat) || !isFinite(lon)) && locData && locData.length) {
          const city = locData[1] || locData[0];
          if (city) {
            locationText.textContent = city;
            locationBtn.setAttribute('aria-label', '重新获取位置');
            loadWeatherByCity(city, token);
            return;
          }
        }
        if (!isFinite(lat) || !isFinite(lon)) { tryNext(); return; }
        locationText.textContent = data.city || data.region || '按网络位置';
        locationBtn.setAttribute('aria-label', '重新获取位置');
        loadWeather(lat, lon, token);
      }).catch(function () { tryNext(); });
    }
    tryNext();
  }

  function requestLocation() {
    const token = ++locationRequestId;
    if (!navigator.geolocation) {
      locationText.textContent = '设备不支持定位';
      hideWeather();
      loadWeatherByIp(token);
      return;
    }
    if (!window.isSecureContext) {
      locationText.textContent = '需 https 才能定位';
      hideWeather();
      loadWeatherByIp(token);
      return;
    }
    locationText.textContent = '正在定位…';
    hideWeather();
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (token !== locationRequestId) return;
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      locationText.textContent = formatCoords(lat, lon);
      locationBtn.setAttribute('aria-label', '重新获取位置');
      reverseGeocode(lat, lon, token);
      loadWeather(lat, lon, token);
    }, function (err) {
      if (token !== locationRequestId) return;
      const code = err && err.code;
      locationText.textContent = code === 1 ? '位置未授权' : (code === 3 ? '定位超时' : '定位失败');
      hideWeather();
      loadWeatherByIp(token);
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function renderWishes() {
    wishList.replaceChildren();
    wishes.forEach(function (wish) {
      const r = RARITIES[wish.rarity] || RARITIES.copper;
      const li = document.createElement('li');
      li.className = 'wish-item';
      li.style.setProperty('--coin-color', r.color);

      const p = document.createElement('p');
      p.textContent = wish.text;
      const meta = document.createElement('div');
      meta.className = 'wish-meta';
      const time = document.createElement('time');
      time.textContent = timeAgo(wish.time);
      const tag = document.createElement('span');
      tag.className = 'rarity-tag';
      tag.textContent = r.name + ' · ' + r.label;
      meta.append(time, tag);
      li.append(p, meta);
      wishList.appendChild(li);
    });
    wallEmpty.classList.toggle('hidden', wishes.length > 0);
  }

  function renderCabinet() {
    const cycle = cycleSlots();
    cabinetCycle.textContent = '第 ' + (cycle.index + 1) + ' 轮 · 每天一枚，错过不可补';
    cabinetGrid.replaceChildren();

    cycle.slots.forEach(function (slot) {
      const cell = document.createElement('div');
      cell.className = 'cabinet-cell ' + slot.status;
      cell.style.setProperty('--coin-color', slot.rarity.color);

      const coin = document.createElement('div');
      coin.className = 'cabinet-coin';
      coin.textContent = slot.status === 'claimed' ? slot.rarity.name.charAt(0) : (slot.status === 'today' ? '?' : '·');
      const day = document.createElement('div');
      day.className = 'cabinet-day';
      day.textContent = slot.date.getMonth() + 1 + '/' + slot.date.getDate();
      cell.append(coin, day);
      cabinetGrid.appendChild(cell);
    });

    const streak = calcStreak();
    cabStreak.textContent = String(streak);
    cabProgress.textContent = cycle.claimed + '/' + CYCLE;
    cabTotal.textContent = String(wishes.length);
  }

  function cardFace(card, mini) {
    const r = RARITIES[card.rarity] || RARITIES.copper;
    const el = document.createElement('div');
    el.className = 'card-face';
    el.style.setProperty('--card-color', r.color);

    const family = document.createElement('div');
    family.className = 'card-family';
    family.textContent = card.familyName;
    const glyph = document.createElement('div');
    glyph.className = 'card-glyph';
    glyph.textContent = card.glyph;
    const name = document.createElement('div');
    name.className = 'card-name';
    name.textContent = card.name;
    el.append(family, glyph, name);

    if (mini) {
      const tail = document.createElement('div');
      tail.className = 'card-tail';
      tail.textContent = r.name.charAt(0);
      el.appendChild(tail);
    } else {
      el.classList.add('rarity-' + r.id);
      const fortune = document.createElement('div');
      fortune.className = 'card-fortune';
      fortune.textContent = card.fortune;
      const tail = document.createElement('div');
      tail.className = 'card-tail';
      tail.textContent = r.label + ' · ' + r.name.charAt(0) + '卡';
      el.append(fortune, tail);
    }
    return el;
  }

  function collectedMap() {
    const map = new Map();
    cards.forEach(function (c) {
      const key = c.family + '|' + c.name + '|' + (c.rarity || 'copper');
      if (!map.has(key)) map.set(key, c);
    });
    return map;
  }

  function renderCards() {
    const owned = collectedMap();
    cardAlbum.replaceChildren();
    CARD_SLOTS.forEach(function (template) {
      const card = owned.get(template.family + '|' + template.name + '|' + template.rarity);
      if (!card) {
        const slot = document.createElement('div');
        slot.className = 'album-slot empty';
        slot.textContent = '?';
        cardAlbum.appendChild(slot);
        return;
      }
      const wrap = document.createElement('div');
      wrap.className = 'album-slot';
      wrap.title = card.fortune;
      wrap.appendChild(cardFace(card, true));
      cardAlbum.appendChild(wrap);
    });

    let star = 0;
    let gold = 0;
    owned.forEach(function (c) {
      if (c.rarity === 'star') star++;
      if (c.rarity === 'gold') gold++;
    });
    cardCount.textContent = owned.size + '/' + CARD_SLOTS.length;
    cardStar.textContent = String(star);
    cardGold.textContent = String(gold);
  }

  function giveCard() {
    const card = cardForDay(todayKey());
    if (!cards.some(function (c) { return c.id === card.id; })) {
      cards.unshift(card);
      cards = cards.slice(0, 200);
      saveAll();
      renderCards();
    }
    return card;
  }

  function showReveal(card) {
    const r = RARITIES[card.rarity] || RARITIES.copper;
    revealStage.replaceChildren(cardFace(card, false));
    revealRarity.textContent = r.label + ' · ' + r.name.charAt(0) + '卡 · ' + card.familyName;
    reveal.classList.add('open');
    reveal.setAttribute('aria-hidden', 'false');
  }

  function closeReveal() {
    reveal.classList.remove('open');
    reveal.setAttribute('aria-hidden', 'true');
  }

  function renderAll() {
    renderDaily();
    renderWishes();
    renderCabinet();
    renderCards();
    updateTip();
    buildSettled();
  }

  /* ---------- 画布场景 ---------- */

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    horizon = H * 0.55;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildStars();
    buildSettled();
    buildWeatherParticles();
    if (coinHintOpen) positionCoinHint();
  }

  function buildStars() {
    stars = [];
    const count = Math.min(220, Math.floor((W * horizon) / 6500));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * horizon * 0.94,
        r: Math.random() * 1.15 + 0.35,
        base: Math.random() * 0.45 + 0.25,
        speed: Math.random() * 0.0016 + 0.0004,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function makeSettled(w, kind, author) {
    const h1 = hashString(w.id);
    const h2 = hashString(w.text);
    const r = RARITIES[w.rarity] || RARITIES.copper;
    if (typeof w.fx !== 'number') {
      w.fx = typeof w.x === 'number' ? w.x : 26 + (h1 % 1000) / 1000 * Math.max(1, W - 52);
    }
    if (typeof w.fy !== 'number') {
      w.fy = typeof w.y === 'number' ? w.y : horizon + 42 + (h2 % 1000) / 1000 * Math.max(30, H - horizon - 72);
    }
    if (typeof w.driftSpeed !== 'number') {
      const base = (0.012 + (h1 % 20) / 1000) * 0.2;
      w.driftSpeed = w.rarity === 'star' ? base * 0.45 : base;
    }
    return {
      wish: w,
      kind: kind,
      author: author,
      r: r,
      x: w.fx,
      y: w.fy,
      alpha: 1,
      starSharp: 0,
      starTarget: 0,
      starTimer: Math.random() * 1600,
      phase: (h1 % 628) / 100
    };
  }

  function buildSettled() {
    const mine = wishes.map(function (w) { return makeSettled(w, 'mine', '我的心愿'); });
    const others = ambientWishes.map(function (w) { return makeSettled(w, 'ambient', w.name || '一位路人'); });
    settled = mine.concat(others);
  }

  function updateSettled(dt, now) {
    const top = horizon + 10;
    const bottom = H - 10;
    settled.forEach(function (c) {
      const w = c.wish;
      w.fy -= w.driftSpeed * dt;
      w.fx += Math.sin(now * 0.0006 + c.phase) * 0.0008 * dt;

      if (w.fy < top) {
        w.fy = bottom + Math.random() * 24;
        w.fx = 24 + Math.random() * Math.max(1, W - 48);
        if (c.kind === 'ambient') {
          const n = Math.floor(Math.random() * 100);
          w.rarity = n < 4 ? RARITIES.star.id : (n < 17 ? RARITIES.gold.id : (n < 45 ? RARITIES.silver.id : RARITIES.copper.id));
          w.text = BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)];
          w.name = STRANGERS[Math.floor(Math.random() * STRANGERS.length)];
          w.time = Date.now();
          c.author = w.name;
          c.r = RARITIES[w.rarity];
        }
        const base = (0.012 + Math.random() * 0.02) * 0.2;
        w.driftSpeed = w.rarity === 'star' ? base * 0.45 : base;
      }

      if (c.r.id === 'star') {
        c.starTimer -= dt;
        if (c.starTimer <= 0) {
          c.starTarget = Math.random() < 0.6 ? 0.35 + Math.random() * 0.25 : 0;
          c.starTimer = 500 + Math.random() * 1600;
        }
        c.starSharp += (c.starTarget - c.starSharp) * Math.min(1, dt * 0.005);
      }

      c.x = w.fx;
      c.y = w.fy;
      const progress = Math.max(0, Math.min(1, (w.fy - top) / Math.max(1, bottom - top)));
      c.alpha = Math.min(1, progress * 5) * Math.min(1, (1 - progress) * 8 + 0.2);
    });
  }

  function drawSky(t, s) {
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, colorStr(s.top));
    sky.addColorStop(0.58, colorStr(s.mid));
    sky.addColorStop(1, colorStr(s.bottom));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    if (s.star > 0.01) {
      stars.forEach(function (star) {
        const alpha = star.base * (0.65 + 0.35 * Math.sin(t * star.speed + star.phase)) * s.star;
        ctx.fillStyle = 'rgba(255,250,230,' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const horizonGlow = ctx.createLinearGradient(0, horizon - 96, 0, horizon);
    horizonGlow.addColorStop(0, colorStr(s.horizonColor, 0));
    horizonGlow.addColorStop(1, colorStr(s.horizonColor, s.horizonAlpha));
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, horizon - 96, W, 96);

    if (s.celAlpha > 0.01) {
      const mx = W * s.celX;
      const my = H * s.celY;
      const mr = Math.max(18, Math.min(W, H) * 0.038);
      const glow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 6);
      glow.addColorStop(0, colorStr(s.celColor, s.celGlow));
      glow.addColorStop(0.4, colorStr(s.celColor, s.celGlow * 0.25));
      glow.addColorStop(1, colorStr(s.celColor, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, s.celAlpha);
      ctx.fillStyle = colorStr(s.celColor);
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (s.cloudAlpha > 0.01) {
      const count = Math.round(clouds.length * s.clouds);
      for (let i = 0; i < count; i++) {
        const c = clouds[i];
        const alpha = s.cloudAlpha * (0.72 + 0.28 * Math.sin(t * 0.0004 + c.phase));
        ctx.fillStyle = colorStr(s.cloudColor, alpha);
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(c.x + c.w * 0.22, c.y + c.h * 0.18, c.w * 0.32, c.h * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (s.rain > 0.01) {
      const count = Math.round(rainDrops.length * s.rain);
      ctx.strokeStyle = 'rgba(205,225,240,1)';
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const d = rainDrops[i];
        ctx.globalAlpha = d.alpha * (0.6 + 0.4 * s.rain);
        ctx.lineWidth = d.width;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        const len = d.len * s.rainLen;
        ctx.lineTo(d.x + len * 0.22, d.y + len);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }

    if (s.snow > 0.01) {
      const count = Math.round(snowFlakes.length * s.snow);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.65 * s.snow + 0.2).toFixed(3) + ')';
      for (let i = 0; i < count; i++) {
        const f = snowFlakes[i];
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (s.fog > 0.01) {
      ctx.fillStyle = 'rgba(220,230,235,' + (s.fog * 0.18).toFixed(3) + ')';
      for (let i = 0; i < 3; i++) {
        const y = horizon * (0.28 + i * 0.22);
        ctx.fillRect(0, y, W, horizon * 0.16);
      }
    }
  }

  function drawWater(t, s) {
    const water = ctx.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, '#123b52');
    water.addColorStop(0.35, '#0b2a3e');
    water.addColorStop(1, '#04121f');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizon, W, H - horizon);

    const glow = ctx.createLinearGradient(0, horizon - 16, 0, horizon + 70);
    glow.addColorStop(0, 'rgba(140,200,225,0)');
    glow.addColorStop(0.45, 'rgba(140,200,225,0.11)');
    glow.addColorStop(1, 'rgba(140,200,225,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, horizon - 16, W, 86);

    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = '#bfe2f2';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = horizon + 26 + i * ((H - horizon - 40) / 12);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const wave = Math.sin(x * 0.012 + t * 0.0009 + i) * 2.2;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
    ctx.restore();

    const mx = W * s.celX;
    const reflAlpha = 0.2 * s.celAlpha;
    ctx.lineWidth = 1;
    for (let y = horizon + 8; y < H; y += 9) {
      const p = (y - horizon) / (H - horizon);
      const width = (12 + p * 120) * (0.65 + 0.35 * Math.sin(t * 0.0022 + y * 0.06));
      ctx.strokeStyle = colorStr(s.celColor, reflAlpha * (1 - p));
      ctx.beginPath();
      ctx.moveTo(mx - width / 2, y);
      ctx.lineTo(mx + width / 2, y);
      ctx.stroke();
    }
  }

  function drawSettled(t) {
    settled.forEach(function (c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.fillStyle = c.r.color;
      ctx.shadowColor = c.r.color;
      ctx.shadowBlur = c.r.id === 'star' ? 16 : 8;
      ctx.globalAlpha = 0.78 * c.alpha;
      const sharp = c.r.id === 'star' ? c.starSharp : 0;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * Math.PI * 2;
        const rad = 3.4 * (1 + sharp * Math.cos(4 * a));
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.53;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function spawnRipple(x, y) {
    for (let i = 0; i < 3; i++) {
      ripples.push({ x: x, y: y, r: 6 + i * 13, maxR: 110 + i * 22, alpha: 0.5 - i * 0.1, speed: 0.045 + i * 0.005 });
    }
  }

  function spawnSplash(x, y) {
    for (let i = 0; i < 12; i++) {
      splashes.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(Math.random() * 0.26 + 0.08),
        life: 1, r: Math.random() * 1.4 + 0.5
      });
    }
  }

  function drawRipples(dt) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += r.speed * dt;
      if (r.r > r.maxR) { ripples.splice(i, 1); continue; }
      const p = r.r / r.maxR;
      ctx.strokeStyle = 'rgba(190,232,255,' + (r.alpha * (1 - p)).toFixed(3) + ')';
      ctx.lineWidth = 1.6 * (1 - p) + 0.3;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawSplashes(dt) {
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.00065 * dt;
      s.life -= 0.0016 * dt;
      if (s.life <= 0) { splashes.splice(i, 1); continue; }
      ctx.fillStyle = 'rgba(220,242,255,' + (s.life * 0.7).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCoinBody(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    const flat = Math.abs(Math.cos(c.rot));
    ctx.fillStyle = c.color;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 * flat + 1, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTodayCoin(c, now) {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.0035);
    c.y = c.targetY + Math.sin(now * 0.0022 + c.phase) * 3;
    c.rot = Math.sin(now * 0.0012 + c.phase) * 0.06;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.strokeStyle = 'rgba(244,201,107,' + (0.3 + pulse * 0.55).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15 + pulse * 5, 9 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowColor = '#f4c96b';
    ctx.shadowBlur = 16 + pulse * 16;
    ctx.fillStyle = '#f4c96b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(9,22,36,0.85)';
    ctx.font = '600 9px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('愿', 0, 0.5);
    ctx.restore();
  }

  function drawCoins(dt, now) {
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      if (c.resting) {
        drawTodayCoin(c, now);
        continue;
      }
      c.vy += 0.00055 * dt;
      c.y += c.vy * dt;
      c.rot += 0.012 * dt;

      if (c.y >= c.targetY) {
        spawnRipple(c.x, c.targetY);
        spawnSplash(c.x, c.targetY);
        if (!c.ambient) playSplash();
        if (c.ambient) {
          addAmbient(c.ambient, c.x, c.targetY);
          createFloat(c.ambient.text, { x: c.x, y: c.targetY }, true);
        } else if (c.wish) {
          addWish(c.wish, c.firstToday);
          pendingWish = false;
          setFormLocked(true);
          createFloat(c.wish);
          c.y = c.targetY;
          c.rot = 0;
          c.resting = true;
          c.phase = (hashString(String(c.wish) + '|' + c.x) % 628) / 100;
          todayCoin = c;
          showToast('今日心愿币已沉入水中');
          setTimeout(function () { showReveal(giveCard()); }, 900);
        }
        if (!c.resting) coins.splice(i, 1);
        continue;
      }
      drawCoinBody(c);
    }
  }

  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(now - lastFrame, 50);
    lastFrame = now;
    ctx.clearRect(0, 0, W, H);
    const scene = resolvedScene(now);
    updateWeather(dt, now);
    drawSky(now, scene);
    drawWater(now, scene);
    updateSettled(dt, now);
    drawSettled(now);
    drawRipples(dt);
    drawSplashes(dt);
    drawCoins(dt, now);
    checkCoinHintAlive();
    requestAnimationFrame(frame);
  }

  /* ---------- 交互 ---------- */

  function tossCoin(x, y, wish, firstToday) {
    playDing();
    const targetY = Math.min(Math.max(y, horizon + 20), H - 20);
    const r = rarityFor(todayKey());
    coins.push({
      x: x,
      y: horizon - 30 - Math.random() * 24,
      targetY: targetY,
      vy: 0.05 + Math.random() * 0.04,
      rot: Math.random() * Math.PI,
      color: r.color,
      wish: wish || null,
      firstToday: !!firstToday
    });
  }

  function addAmbient(data, x, y) {
    ambientWishes.unshift({
      id: data.id,
      text: data.text,
      name: data.name,
      rarity: data.rarity,
      x: x,
      y: y,
      time: Date.now()
    });
    ambientWishes = ambientWishes.slice(0, 10);
    buildSettled();
  }

  function tossAmbient() {
    const n = Math.floor(Math.random() * 100);
    const rarity = n < 4 ? 'star' : (n < 17 ? 'gold' : (n < 45 ? 'silver' : 'copper'));
    const x = 40 + Math.random() * Math.max(1, W - 80);
    const y = horizon + 36 + Math.random() * Math.max(40, H - horizon - 88);
    coins.push({
      x: x,
      y: horizon - 30 - Math.random() * 24,
      targetY: y,
      vy: 0.05 + Math.random() * 0.04,
      rot: Math.random() * Math.PI,
      color: RARITIES[rarity].color,
      ambient: {
        id: 'ambient-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        text: BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)],
        name: STRANGERS[Math.floor(Math.random() * STRANGERS.length)],
        rarity: rarity
      }
    });
  }

  function scheduleAmbient() {
    setTimeout(function () {
      tossAmbient();
      scheduleAmbient();
    }, 10000 + Math.random() * 50000);
  }

  function seedAmbient() {
    for (let i = 0; i < 4; i++) {
      ambientWishes.push({
        id: 'ambient-seed-' + i,
        text: BLESSINGS[(i * 7 + 3) % BLESSINGS.length],
        name: STRANGERS[i % STRANGERS.length],
        rarity: RARITIES.copper.id,
        time: Date.now() - (i + 1) * 60000
      });
    }
  }

  function addWish(text, firstToday) {
    const key = todayKey();
    const r = rarityFor(key);
    wishes.unshift({ id: String(Date.now()), text: text, time: Date.now(), day: key, rarity: r.id });
    wishes = wishes.slice(0, 60);
    if (firstToday) {
      dayMap[key] = { claimed: true, time: Date.now(), rarity: r.id, count: 1 };
    } else if (dayMap[key]) {
      dayMap[key].count = (dayMap[key].count || 0) + 1;
    }
    saveAll();
    renderAll();
  }

  function recycleTodayCoin() {
    if (!todayCoin) return;
    hideCoinHint();
    const coin = todayCoin;
    const key = coin.wish.day || todayKey();
    todayCoin = null;
    coins = coins.filter(function (c) { return c !== coin; });
    wishes = wishes.filter(function (w) { return w.day !== key; });
    delete dayMap[key];
    pendingWish = false;
    setFormLocked(false);
    saveAll();
    buildSettled();
    renderAll();
    wishInput.focus();
    showToast('心愿币已回收');
    playDing();
  }

  function restoreTodayCoin() {
    const key = todayKey();
    const rec = dayMap[key];
    if (!rec || !rec.claimed || todayCoin) return;
    const r = rarityFor(key);
    const wish = wishes.find(function (w) { return w.day === key; }) ||
      { id: 'today-' + key, text: '', day: key, rarity: r.id };
    const h = hashString(wish.id);
    const coin = {
      x: 24 + (h % 1000) / 1000 * Math.max(1, W - 48),
      y: horizon + 50,
      targetY: horizon + 50 + ((h >>> 10) % 1000) / 1000 * Math.max(30, H - horizon - 140),
      vy: 0,
      rot: 0,
      color: r.color,
      wish: wish,
      firstToday: false,
      resting: true,
      phase: (h % 628) / 100
    };
    coins.push(coin);
    todayCoin = coin;
  }

  function createFloat(text, origin, ambient) {
    const el = document.createElement('div');
    el.className = 'wish-float' + (ambient ? ' ambient' : '');
    el.textContent = text;
    el.style.left = (origin ? origin.x : W / 2 + (Math.random() * 140 - 70)) + 'px';
    el.style.top = (origin ? origin.y - 12 : horizon + 70) + 'px';
    el.style.setProperty('--drift', Math.random() * 140 - 70 + 'px');
    floatLayer.appendChild(el);
    setTimeout(function () { el.remove(); }, 7200);
  }

  function playSfx(src, volume) {
    if (!soundOn) return;
    const sfx = new Audio(src);
    sfx.volume = volume;
    const playing = sfx.play();
    if (playing && playing.catch) playing.catch(function () { /* 浏览器阻止时静默 */ });
  }

  function playDing() { playSfx(DING_SRC, 0.6); }
  function playSplash() { playSfx(SPLASH_SRC, 0.65); }

  function updateSoundButton() {
    soundBtn.classList.toggle('active', soundOn);
    soundBtn.setAttribute('aria-label', soundOn ? '关闭背景音乐' : '开启背景音乐');
    soundBtn.setAttribute('aria-pressed', String(soundOn));
  }

  function loadSoundSetting() {
    let saved = null;
    try { saved = localStorage.getItem(SOUND_KEY); } catch (err) { /* 忽略 */ }
    soundOn = saved === null ? true : saved === '1';
    updateSoundButton();
  }

  function saveSoundSetting() {
    try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (err) { /* 忽略 */ }
  }

  function clearSoundGestureWait() {
    if (!soundGestureWait) return;
    soundGestureWait = false;
    document.removeEventListener('pointerdown', onSoundGesture);
    document.removeEventListener('keydown', onSoundGesture);
  }

  function onSoundGesture() {
    clearSoundGestureWait();
    if (soundOn) startAmbience();
  }

  function waitForSoundGesture() {
    if (soundGestureWait || !soundOn) return;
    soundGestureWait = true;
    document.addEventListener('pointerdown', onSoundGesture, { once: true });
    document.addEventListener('keydown', onSoundGesture, { once: true });
  }

  function fadeMusic(target, duration, done) {
    if (!music) return;
    const token = ++musicFade;
    const from = music.volume;
    const start = performance.now();
    function step(now) {
      if (token !== musicFade || !music) return;
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      music.volume = from + (target - from) * p;
      if (p < 1) requestAnimationFrame(step);
      else if (done) done();
    }
    requestAnimationFrame(step);
  }

  function playNextSegment() {
    const token = ++musicCycleToken;
    let index = Math.floor(Math.random() * BG_SOURCES.length);
    if (BG_SOURCES.length > 1 && index === lastMusicIndex) index = (index + 1) % BG_SOURCES.length;
    lastMusicIndex = index;

    if (music) music.pause();
    const next = new Audio(BG_SOURCES[index]);
    next.preload = 'auto';
    next.playbackRate = MUSIC_RATE;
    next.volume = 0;
    music = next;

    let fadedOut = false;
    next.addEventListener('timeupdate', function () {
      if (token !== musicCycleToken || fadedOut || !next.duration) return;
      if (next.duration - next.currentTime <= MUSIC_FADE_MS / 1000) {
        fadedOut = true;
        fadeMusic(0, MUSIC_FADE_MS);
      }
    });
    next.addEventListener('ended', function () {
      if (token !== musicCycleToken) return;
      musicTimer = setTimeout(function () {
        if (token === musicCycleToken) playNextSegment();
      }, MUSIC_GAP_MS);
    });

    const playing = next.play();
    if (playing && playing.catch) playing.catch(function () {
      if (token !== musicCycleToken) return;
      waitForSoundGesture();
    });
    fadeMusic(MUSIC_VOLUME, MUSIC_FADE_MS);
  }

  function startAmbience() {
    clearTimeout(musicTimer);
    playNextSegment();
  }

  function stopAmbience() {
    ++musicCycleToken;
    clearTimeout(musicTimer);
    const current = music;
    if (!current) return;
    fadeMusic(0, MUSIC_FADE_MS, function () {
      if (music === current) current.pause();
    });
  }

  const TIME_LABELS = {
    deepNight: '深夜', dawn: '拂晓', morning: '清晨', day: '白昼', dusk: '黄昏', night: '晚间'
  };

  function shareScene() {
    const t = TIME_THEMES[sceneTimeKey] || TIME_THEMES.night;
    const w = WEATHER_SCENES[sceneWeatherKey] || WEATHER_SCENES.none;
    return {
      top: t.top, mid: t.mid, bottom: t.bottom,
      star: t.star * w.star,
      horizonColor: [t.horizon[0], t.horizon[1], t.horizon[2]],
      horizonAlpha: t.horizon[3],
      celX: t.celestial.x, celY: t.celestial.y,
      celColor: t.celestial.color,
      celGlow: t.celestial.glow * w.glow,
      celAlpha: w.celestial,
      clouds: w.clouds, cloudAlpha: w.cloudAlpha, cloudColor: w.cloudColor,
      rain: w.rain, snow: w.snow, fog: w.fog
    };
  }

  // 二维码模块矩阵（版本 3，29×29），内容：https://codejson.cn/games/wishing_well/
  // 直接用矢量方块绘制，避免加载外部图片把 canvas 标记为跨源
  const QR_MODULES = [
    '11111110001011110111001111111',
    '10000010000010110110101000001',
    '10111010011000000100001011101',
    '10111010011000110011001011101',
    '10111010000000111010001011101',
    '10000010101101011011001000001',
    '11111110101010101010101111111',
    '00000000010100000111100000000',
    '10010110101001000000010100000',
    '11111001101100001110111001001',
    '11110010111110001111001111110',
    '10100101000011001010011100110',
    '00010010000110110111111001011',
    '11101001101001010001000000000',
    '00010010100101100000001111111',
    '01001100010110001110101001010',
    '11011011110001000100110000010',
    '00001000110101101010011101001',
    '10110111110110101100010100011',
    '00000000010110100111000010011',
    '10011111110100011000111110100',
    '00000000101000101001100010111',
    '11111110000110001010101010010',
    '10000010101000110010100011101',
    '10111010001110011100111110011',
    '10111010111001000110101111110',
    '10111010010100101011100011101',
    '10000010011000110111101010010',
    '11111110111011010101101011010'
  ];
  const QR_QUIET = 2;

  function drawQrCode(g, x, y, size) {
    const n = QR_MODULES.length;
    const total = n + QR_QUIET * 2;
    const cell = size / total;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, size, size);
    g.fillStyle = '#0b1a26';
    for (let r = 0; r < n; r++) {
      const row = QR_MODULES[r];
      for (let c = 0; c < n; c++) {
        if (row.charAt(c) !== '1') continue;
        g.fillRect(x + (c + QR_QUIET) * cell, y + (r + QR_QUIET) * cell, cell + 0.6, cell + 0.6);
      }
    }
  }

  function roundRectPath(g, x, y, w, h, r) {
    if (g.roundRect) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      return;
    }
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function fitText(g, text, maxWidth) {
    const s = String(text == null ? '' : text);
    if (g.measureText(s).width <= maxWidth) return s;
    let out = s;
    while (out.length > 1 && g.measureText(out + '…').width > maxWidth) out = out.slice(0, -1);
    return out + '…';
  }

  function wrapLines(g, text, maxWidth, maxLines) {
    const chars = String(text == null ? '' : text);
    const lines = [];
    let line = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (line && g.measureText(line + ch).width > maxWidth) {
        lines.push(line);
        line = ch;
        if (lines.length === maxLines) {
          lines[maxLines - 1] = fitText(g, lines[maxLines - 1] + chars.slice(i), maxWidth);
          return lines;
        }
      } else {
        line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // 上半部分：按当前时段与天气绘制天空
  function drawShareScene(g, scene, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, colorStr(scene.top));
    sky.addColorStop(0.58, colorStr(scene.mid));
    sky.addColorStop(1, colorStr(scene.bottom));
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    if (scene.star > 0.02) {
      for (let i = 0; i < 90; i++) {
        const hh = hashString('share' + i);
        const x = hh % w;
        const y = (hh >>> 10) % Math.round(h * 0.92);
        const alpha = 0.14 + ((hh >>> 20) % 46) / 100;
        g.fillStyle = 'rgba(255,250,230,' + (alpha * scene.star).toFixed(3) + ')';
        g.beginPath();
        g.arc(x, y, ((hh >>> 16) % 12) / 10 + 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }

    if (scene.clouds > 0.05) {
      for (let i = 0; i < 6; i++) {
        const hh = hashString('cloud' + i);
        const x = ((hh % 1000) / 1000) * w;
        const y = 16 + ((hh >>> 10) % 70) / 100 * h * 0.55;
        const cw = 130 + ((hh >>> 20) % 140);
        const ch = 26 + ((hh >>> 6) % 22);
        g.fillStyle = colorStr(scene.cloudColor, 0.5 * scene.cloudAlpha * scene.clouds);
        g.beginPath();
        g.ellipse(x, y, cw / 2, ch / 2, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    if (scene.celAlpha > 0.02) {
      const cx = scene.celX * w;
      const cy = Math.min(scene.celY * h * 0.9, h - 46);
      const glow = g.createRadialGradient(cx, cy, 10, cx, cy, 130);
      glow.addColorStop(0, colorStr(scene.celColor, 0.42 * scene.celGlow));
      glow.addColorStop(1, colorStr(scene.celColor, 0));
      g.fillStyle = glow;
      g.beginPath();
      g.arc(cx, cy, 130, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = colorStr(scene.celColor, scene.celAlpha);
      g.beginPath();
      g.arc(cx, cy, 32, 0, Math.PI * 2);
      g.fill();
    }

    if (scene.rain > 0.05) {
      g.strokeStyle = 'rgba(196,220,240,' + (0.26 * scene.rain).toFixed(3) + ')';
      g.lineWidth = 1.3;
      for (let i = 0; i < 120; i++) {
        const hh = hashString('rain' + i);
        const x = hh % w;
        const y = (hh >>> 10) % h;
        const len = 14 + ((hh >>> 20) % 18);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - len * 0.32, y + len);
        g.stroke();
      }
    }

    if (scene.snow > 0.05) {
      g.fillStyle = 'rgba(240,248,255,' + (0.5 * scene.snow).toFixed(3) + ')';
      for (let i = 0; i < 110; i++) {
        const hh = hashString('snow' + i);
        g.beginPath();
        g.arc(hh % w, (hh >>> 10) % h, 1 + ((hh >>> 20) % 16) / 10, 0, Math.PI * 2);
        g.fill();
      }
    }

    if (scene.fog > 0.02) {
      const fog = g.createLinearGradient(0, h * 0.45, 0, h);
      fog.addColorStop(0, 'rgba(210,220,230,0)');
      fog.addColorStop(1, 'rgba(210,220,230,' + (0.22 * scene.fog).toFixed(3) + ')');
      g.fillStyle = fog;
      g.fillRect(0, h * 0.45, w, h * 0.55);
    }

    const hz = g.createLinearGradient(0, h - 70, 0, h);
    hz.addColorStop(0, colorStr(scene.horizonColor, 0));
    hz.addColorStop(1, colorStr(scene.horizonColor, scene.horizonAlpha));
    g.fillStyle = hz;
    g.fillRect(0, h - 70, w, 70);

    // 左侧文字遮罩 + 底部过渡，保证文字可读
    const scrim = g.createLinearGradient(0, 0, w * 0.75, 0);
    scrim.addColorStop(0, 'rgba(3,10,20,0.62)');
    scrim.addColorStop(0.6, 'rgba(3,10,20,0.14)');
    scrim.addColorStop(1, 'rgba(3,10,20,0)');
    g.fillStyle = scrim;
    g.fillRect(0, 0, w, h);
    const fade = g.createLinearGradient(0, h - 60, 0, h);
    fade.addColorStop(0, 'rgba(5,16,29,0)');
    fade.addColorStop(1, 'rgba(5,16,29,0.95)');
    g.fillStyle = fade;
    g.fillRect(0, h - 60, w, 60);
  }

  // 卡牌按 2:3 比例绘制，与卡册中的卡面一致
  function drawShareCard(g, card, x, y, w, h) {
    const r = RARITIES[card.rarity] || RARITIES.copper;
    g.save();
    const bg = g.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, 'rgba(28,48,68,0.96)');
    bg.addColorStop(1, 'rgba(8,20,35,0.98)');
    g.fillStyle = bg;
    roundRectPath(g, x, y, w, h, 12);
    g.fill();
    g.strokeStyle = r.color;
    g.lineWidth = 2;
    roundRectPath(g, x, y, w, h, 12);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    roundRectPath(g, x + 8, y + 8, w - 16, h - 16, 6);
    g.stroke();

    const cx = x + w / 2;
    g.textAlign = 'center';
    g.fillStyle = 'rgba(238,245,250,0.42)';
    g.font = '400 13px -apple-system, "PingFang SC", sans-serif';
    g.fillText(fitText(g, card.familyName, w - 26), cx, y + 36);

    g.fillStyle = r.color;
    g.shadowColor = r.color;
    g.shadowBlur = 20;
    g.font = '400 86px "Songti SC", "Noto Serif SC", serif';
    g.fillText(card.glyph, cx, y + 134);
    g.shadowBlur = 0;

    g.fillStyle = '#fff4dd';
    g.font = '400 23px -apple-system, "PingFang SC", sans-serif';
    g.fillText(fitText(g, card.name, w - 24), cx, y + 170);

    g.fillStyle = 'rgba(255,248,232,0.68)';
    g.font = '400 13px -apple-system, "PingFang SC", sans-serif';
    wrapLines(g, card.fortune, w - 30, 2).forEach(function (line, i) {
      g.fillText(line, cx, y + 202 + i * 19);
    });

    g.fillStyle = r.color;
    g.font = '400 14px -apple-system, "PingFang SC", sans-serif';
    g.fillText(r.label + ' · ' + r.name.charAt(0) + '卡', cx, y + h - 20);
    g.restore();
    g.textAlign = 'left';
  }

  function buildShareCanvas() {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 720;
    const g = c.getContext('2d');
    const SCENE_H = 300;

    drawShareScene(g, shareScene(), 1080, SCENE_H);

    g.fillStyle = '#f4c96b';
    g.font = '13px -apple-system, "PingFang SC", sans-serif';
    g.fillText('WISH POND · 每天一次的心愿仪式', 72, 84);
    g.fillStyle = '#fff8e8';
    g.font = '400 54px "Songti SC", "Noto Serif SC", serif';
    g.fillText('我的许愿池', 72, 156);

    const meta = [TIME_LABELS[sceneTimeKey] || '', weatherItem.hidden ? '' : (weatherText.textContent || '')]
      .filter(Boolean).join(' · ');
    if (meta) {
      g.fillStyle = 'rgba(238,245,250,0.74)';
      g.font = '400 18px -apple-system, "PingFang SC", sans-serif';
      g.fillText(meta, 72, 198);
    }

    const cycle = cycleSlots();
    const streak = calcStreak();
    const stats = [
      { v: String(streak), l: '连续天数' },
      { v: cycle.claimed + '/12', l: '本轮收集' },
      { v: collectedMap().size + '/' + CARD_SLOTS.length, l: '心愿卡' }
    ];
    stats.forEach(function (s, i) {
      const x = 72 + i * 190;
      g.fillStyle = '#ffe6a8';
      g.font = '600 34px -apple-system, "PingFang SC", sans-serif';
      g.fillText(s.v, x, 252);
      g.fillStyle = 'rgba(238,245,250,0.5)';
      g.font = '15px -apple-system, "PingFang SC", sans-serif';
      g.fillText(s.l, x, 278);
    });

    // 下半部分：信息面板
    const panel = g.createLinearGradient(0, SCENE_H, 0, 720);
    panel.addColorStop(0, 'rgba(6,18,31,0.97)');
    panel.addColorStop(1, 'rgba(4,13,24,0.99)');
    g.fillStyle = panel;
    g.fillRect(0, SCENE_H, 1080, 720 - SCENE_H);
    g.fillStyle = 'rgba(244,201,107,0.3)';
    g.fillRect(0, SCENE_H, 1080, 1);

    cycle.slots.forEach(function (slot, i) {
      const x = 72 + (i % 6) * 74;
      const y = 356 + Math.floor(i / 6) * 92;
      g.beginPath();
      g.arc(x + 22, y + 22, 22, 0, Math.PI * 2);
      if (slot.status === 'claimed') {
        g.fillStyle = slot.rarity.color;
        g.shadowColor = slot.rarity.color;
        g.shadowBlur = 18;
      } else {
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.shadowBlur = 0;
      }
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = slot.status === 'claimed' ? 'rgba(8,20,34,0.8)' : 'rgba(238,245,250,0.28)';
      g.font = '600 15px -apple-system, "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(slot.status === 'claimed' ? slot.rarity.name.charAt(0) : (slot.status === 'today' ? '?' : '·'), x + 22, y + 28);
      g.textAlign = 'left';
    });

    const latest = cards.find(function (c) { return c.id === 'day-' + todayKey(); }) || cards[0] || null;
    if (latest) {
      const cardW = 196;
      const cardH = Math.round(cardW * 3 / 2);
      drawShareCard(g, latest, 530, 352, cardW, cardH);
    }

    // 右下角二维码（与卡牌等高，文案置于二维码下方）
    {
      const size = 231;
      const x = 1016 - size;
      const y = 352;
      drawQrCode(g, x, y, size);
      g.textAlign = 'center';
      g.fillStyle = 'rgba(244,201,107,0.92)';
      g.font = '400 16px -apple-system, "PingFang SC", sans-serif';
      g.fillText('扫码许愿', x + size / 2, 617);
      g.fillStyle = 'rgba(238,245,250,0.45)';
      g.font = '13px -apple-system, "PingFang SC", sans-serif';
      g.fillText('codejson.cn', x + size / 2, 640);
      g.textAlign = 'left';
    }

    g.fillStyle = 'rgba(255,248,232,0.86)';
    g.font = '400 22px "Songti SC", "Noto Serif SC", serif';
    const msg = WORDS[hashString('word:' + todayKey()) % WORDS.length];
    g.fillText('今日池语 · ' + msg.slice(0, 22), 72, 596);
    g.fillStyle = 'rgba(238,245,250,0.32)';
    g.font = '14px -apple-system, "PingFang SC", sans-serif';
    g.fillText('许愿池 · 每次许愿，水都会回赠一张卡', 72, 638);

    return c;
  }

  function dataUrlToBlob(url) {
    const parts = url.split(',');
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }

  function openSharePreview() {
    const rec = dayMap[todayKey()];
    if (!rec || !rec.claimed) {
      showToast('今天还没有许愿，先写下心愿再分享');
      return;
    }
    shareDataUrl = buildShareCanvas().toDataURL('image/png');
    sharePreview.src = shareDataUrl;
    const fingerprint = hashString(shareDataUrl).toString(16).padStart(8, '0').slice(0, 6);
    shareFileName = '我的许愿池-' + todayKey() + '-' + fingerprint + '.png';
    shareModal.classList.add('open');
    shareModal.setAttribute('aria-hidden', 'false');
    shareHint.hidden = true;
  }

  function closeSharePreview() {
    shareModal.classList.remove('open');
    shareModal.setAttribute('aria-hidden', 'true');
  }

  function ensureShareSaved() {
    if (!shareDataUrl || !shareFileName) return false;
    if (savedShareName === shareFileName) {
      showToast('图片已保存');
      return false;
    }
    try {
      const link = document.createElement('a');
      link.download = shareFileName;
      link.href = shareDataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      showToast('保存失败');
      return false;
    }
    savedShareName = shareFileName;
    try { localStorage.setItem(SAVED_SHARE_KEY, savedShareName); } catch (err) { /* 忽略 */ }
    showToast('图片已保存');
    return true;
  }

  function downloadShareImage() {
    ensureShareSaved();
  }

  function shareImage() {
    if (!shareDataUrl) return;
    if (!navigator.share) {
      shareHint.textContent = '当前浏览器不支持系统分享：可长按上方图片分享。';
      shareHint.hidden = false;
      return;
    }
    // 系统分享必须在点击手势内直接调用，提前触发下载会消耗用户激活状态
    const title = '我的许愿池';
    const text = '每天一次的心愿仪式';
    const pageUrl = /^https?:\/\//.test(location.href) ? location.href : '';
    const textPayload = { title: title, text: text };
    if (pageUrl) textPayload.url = pageUrl; else textPayload.text += ' ' + location.href;

    let file = null;
    try {
      file = new File([dataUrlToBlob(shareDataUrl)], shareFileName, { type: 'image/png' });
    } catch (err) { file = null; }
    let payload = textPayload;
    if (file) {
      try {
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          payload = { title: title, text: text, files: [file] };
        }
      } catch (err) { /* 不支持带文件分享，改用链接 */ }
    }

    function shareFailed(err) {
      if (err && err.name === 'AbortError') return; // 用户主动取消
      if (payload.files) {
        // 部分浏览器 canShare 判断不准，去掉图片再拉一次系统分享
        payload = textPayload;
        try {
          const retry = navigator.share(payload);
          if (retry && retry.catch) retry.catch(function (err2) {
            if (err2 && err2.name === 'AbortError') return;
            showShareFallbackHint();
          });
          return;
        } catch (err2) { /* 继续降级 */ }
      }
      showShareFallbackHint();
    }
    function showShareFallbackHint() {
      shareHint.textContent = '系统分享未打开：可长按上方图片分享，或点浏览器右上角菜单分享。';
      shareHint.hidden = false;
    }

    try {
      const result = navigator.share(payload);
      if (result && result.catch) result.catch(shareFailed);
    } catch (err) {
      shareFailed(err);
    }
  }

  function copyShareImage() {
    if (!shareDataUrl || !navigator.clipboard || !window.ClipboardItem) {
      showToast('暂不支持复制');
      return;
    }
    try {
      const item = new ClipboardItem({ 'image/png': dataUrlToBlob(shareDataUrl) });
      const result = navigator.clipboard.write([item]);
      if (result && result.then) {
        result.then(function () { showToast('图片已复制'); })
          .catch(function () { showToast('复制失败'); });
      }
    } catch (err) {
      showToast('复制失败');
    }
  }

  wishInput.addEventListener('input', function () {
    charCount.textContent = wishInput.value.length + '/60';
  });

  wishForm.addEventListener('submit', function (e) {
    e.preventDefault();
    const text = wishInput.value.trim();
    if (!text) {
      wishForm.classList.remove('shake');
      void wishForm.offsetWidth;
      wishForm.classList.add('shake');
      wishInput.focus();
      return;
    }
    const key = todayKey();
    if (pendingWish || (dayMap[key] && dayMap[key].claimed)) {
      setFormLocked(true);
      showToast('今日已许愿，明日再来');
      return;
    }
    pendingWish = true;
    setFormLocked(true);
    wishInput.value = '';
    charCount.textContent = '0/60';
    const firstToday = true;
    tossCoin(
      W / 2 + (Math.random() * 120 - 60),
      horizon + 60 + Math.random() * Math.max(40, H - horizon - 140),
      text,
      firstToday
    );
  });

  function distanceTo(c, e) {
    const dx = c.x - e.clientX;
    const dy = c.y - e.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function findClickableCoin(e) {
    if (todayCoin && distanceTo(todayCoin, e) < 26) return { kind: 'today', coin: todayCoin };
    let found = null;
    let best = 20;
    settled.forEach(function (c) {
      const d = distanceTo(c, e);
      if (d < best) { best = d; found = c; }
    });
    if (found) return { kind: 'settled', coin: found };
    found = null;
    best = 20;
    coins.forEach(function (c) {
      if (c === todayCoin || c.resting) return;
      const d = distanceTo(c, e);
      if (d < best) { best = d; found = c; }
    });
    return found ? { kind: 'flying', coin: found } : null;
  }

  function hintContentFor(kind, c) {
    if (kind === 'today') {
      const key = todayKey();
      const w = (c.wish && typeof c.wish === 'object' && c.wish.text)
        ? c.wish
        : wishes.find(function (item) { return item.day === key; });
      const text = (w && w.text) || (typeof c.wish === 'string' ? c.wish : '');
      const r = RARITIES[(w && w.rarity) || rarityFor(key).id] || RARITIES.copper;
      const when = w && w.time ? timeAgo(w.time) : '刚刚';
      return { title: '今日心愿币', desc: [text, r.name, when].filter(Boolean).join(' · ') };
    }
    if (kind === 'settled') {
      return {
        title: c.kind === 'ambient' ? '来自「' + c.author + '」的祝福' : '我的心愿',
        desc: c.wish.text + ' · ' + c.r.name + ' · ' + timeAgo(c.wish.time)
      };
    }
    if (c.ambient) return { title: '来自「' + c.ambient.name + '」的祝福', desc: c.ambient.text + ' · 正在落水' };
    if (c.wish) return { title: '我的心愿', desc: c.wish + ' · 正在落水' };
    return { title: '一枚心愿币', desc: '正在落入水中' };
  }

  function showCoinTip(title, detail, e) {
    tooltip.replaceChildren();
    const p = document.createElement('div');
    p.textContent = title;
    const small = document.createElement('small');
    small.textContent = detail;
    tooltip.append(p, small);
    // 约束在可视区域内，避免贴边时被裁掉
    var margin = 10;
    var tw = tooltip.offsetWidth || 200;
    var th = tooltip.offsetHeight || 40;
    var left = Math.min(Math.max(e.clientX, margin + tw / 2), W - margin - tw / 2);
    var top = e.clientY;
    if (top - 10 - th < margin) top = margin + 10 + th;
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
    tooltip.classList.add('show');
    canvas.style.cursor = 'pointer';
  }

  function coinHintAlive() {
    return !!activeHintCoin && (activeHintCoin === todayCoin ||
      coins.indexOf(activeHintCoin) >= 0 || settled.indexOf(activeHintCoin) >= 0);
  }

  function positionCoinHint() {
    if (!coinHintOpen || !coinHintAlive()) {
      if (coinHintOpen) hideCoinHint();
      return;
    }
    var coin = activeHintCoin;
    var margin = 12;
    var cardW = coinHint.offsetWidth || 220;
    var cardH = coinHint.offsetHeight || 110;
    var half = cardW / 2;

    // 水平：卡片以硬币为轴居中，但左右都不超出可视区域
    var minLeft = margin + half;
    var maxLeft = W - margin - half;
    var left = maxLeft < minLeft ? W / 2 : Math.min(Math.max(coin.x, minLeft), maxLeft);
    coinHint.style.left = left + 'px';

    // 竖直：默认落在硬币上方；上方空间不够时翻到硬币下方
    var below = false;
    var top = coin.y - 18;
    if (top - cardH < margin) {
      below = true;
      top = coin.y + 18;
      if (top + cardH > H - margin) top = Math.max(margin, H - margin - cardH);
    }
    coinHint.style.top = top + 'px';
    coinHint.classList.toggle('below', below);
    // 小箭头始终指回硬币
    var arrowX = Math.round(coin.x - left + half);
    arrowX = Math.min(Math.max(arrowX, 14), cardW - 14);
    coinHint.style.setProperty('--arrow-x', arrowX + 'px');
  }

  function checkCoinHintAlive() {
    if (coinHintOpen && !coinHintAlive()) hideCoinHint();
  }

  function showCoinHint(kind, coin) {
    if (!coin) return;
    activeHintCoin = coin;
    const content = hintContentFor(kind, coin);
    coinHintTitle.textContent = content.title;
    coinHintDesc.textContent = content.desc;
    coinHintDesc.hidden = !content.desc;
    coinHintRecycle.hidden = kind !== 'today';
    coinHintOpen = true;
    tooltip.classList.remove('show');
    coinHint.classList.add('open');
    coinHint.setAttribute('aria-hidden', 'false');
    positionCoinHint();
  }

  function hideCoinHint() {
    coinHintOpen = false;
    activeHintCoin = null;
    coinHint.classList.remove('open');
    coinHint.setAttribute('aria-hidden', 'true');
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      return;
    }
    const hit = findClickableCoin(e);
    if (hit) {
      showCoinHint(hit.kind, hit.coin);
      return;
    }
    const y = e.clientY >= horizon ? e.clientY : horizon + 40 + Math.random() * Math.max(30, H - horizon - 90);
    tossCoin(e.clientX, y, null, false);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (coinHintOpen) {
      tooltip.classList.remove('show');
      canvas.style.cursor = 'default';
      return;
    }
    const hit = findClickableCoin(e);
    if (!hit) {
      tooltip.classList.remove('show');
      canvas.style.cursor = 'default';
      return;
    }
    const content = hintContentFor(hit.kind, hit.coin);
    const detail = '点击查看';
    showCoinTip(content.title, detail, e);
  });

  document.getElementById('drawerToggle').addEventListener('click', function () {
    drawer.classList.add('open');
  });
  document.getElementById('closeDrawer').addEventListener('click', function () {
    drawer.classList.remove('open');
  });
  locationBtn.addEventListener('click', requestLocation);
  debugToggle.addEventListener('click', function () {
    debugPanel.classList.toggle('hidden');
  });
  debugTime.addEventListener('change', applyScene);
  debugWeather.addEventListener('change', applyScene);
  debugReset.addEventListener('click', function () {
    debugTime.value = 'auto';
    debugWeather.value = 'auto';
    applyScene();
  });
  document.getElementById('shareBtn').addEventListener('click', openSharePreview);
  document.getElementById('mainShareBtn').addEventListener('click', openSharePreview);
  document.getElementById('shareClose').addEventListener('click', closeSharePreview);
  document.getElementById('shareBackdrop').addEventListener('click', closeSharePreview);
  document.getElementById('downloadShare').addEventListener('click', downloadShareImage);
  document.getElementById('systemShare').addEventListener('click', shareImage);
  document.getElementById('copyShare').addEventListener('click', copyShareImage);
  document.getElementById('coinHintClose').addEventListener('click', hideCoinHint);
  document.getElementById('coinHintRecycle').addEventListener('click', recycleTodayCoin);
  document.getElementById('claimCard').addEventListener('click', function () {
    closeReveal();
    drawer.classList.add('open');
    switchTab('cards');
    showToast('心愿卡已收进卡册');
  });
  document.querySelector('.reveal-backdrop').addEventListener('click', closeReveal);

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) {
      const active = t.dataset.tab === name;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    document.getElementById('panelWishes').classList.toggle('hidden', name !== 'wishes');
    document.getElementById('panelCabinet').classList.toggle('hidden', name !== 'cabinet');
    document.getElementById('panelCards').classList.toggle('hidden', name !== 'cards');
  }

  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { switchTab(tab.dataset.tab); });
  });

  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    saveSoundSetting();
    updateSoundButton();
    clearSoundGestureWait();
    if (soundOn) {
      startAmbience();
      playDing();
    } else {
      stopAmbience();
    }
  });

  welcomeConfirm.addEventListener('click', function () {
    welcomeModal.classList.add('hidden');
    welcomeModal.setAttribute('aria-hidden', 'true');
    clearSoundGestureWait();
    if (soundOn) startAmbience();
    requestLocation();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!welcomeModal.classList.contains('hidden')) return;
    if (shareModal.classList.contains('open')) closeSharePreview();
    else if (coinHintOpen) hideCoinHint();
    else if (reveal.classList.contains('open')) closeReveal();
    else drawer.classList.remove('open');
  });

  window.addEventListener('resize', resize);

  userId = getUserId();
  try { savedShareName = localStorage.getItem(SAVED_SHARE_KEY) || ''; } catch (err) { /* 忽略 */ }
  loadSoundSetting();
  seedDemo();
  seedAmbient();
  currentDayKey = todayKey();
  resize();
  restoreTodayCoin();
  renderAll();
  updateClock();
  setInterval(function () {
    const key = todayKey();
    if (key !== currentDayKey) {
      currentDayKey = key;
      pendingWish = false;
      hideCoinHint();
      if (todayCoin) {
        coins = coins.filter(function (c) { return c !== todayCoin; });
        todayCoin = null;
      }
      renderAll();
    }
    updateClock();
    updateTip();
  }, 1000);
  scheduleAmbient();
  requestAnimationFrame(frame);
})();
