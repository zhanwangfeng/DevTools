/* Deterministic seek controller for the 1080x1920 vertical promo recording (?promo=1). */
(function () {
  'use strict';
  if (location.search.indexOf('promo=1') < 0 || !window.PROMO_TIMELINE) return;
  var T = window.PROMO_TIMELINE;
  document.body.classList.add('promo-mode');

  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var ease = function (p) { p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 3); };
  var lerp = function (a, b, p) { return a + (b - a) * clamp(p, 0, 1); };

  // Overlay DOM
  var overlayHost = document.createElement('div');
  overlayHost.innerHTML =
    '<div id="promoHook" class="promo-overlay">' +
      '<div class="promo-content">' +
        '<div class="promo-kicker" id="hookKicker">B站 2026 年度报告</div>' +
        '<div class="promo-title" id="hookTitle"><span class="stone-dot"></span><span class="stone-dot white"></span>围棋思想家</div>' +
        '<div class="promo-report-frame" id="hookFrame"><div class="promo-report-cap">年度挚爱 · 371 小时</div></div>' +
        '<div class="promo-big-num" id="hookNum"><b>371</b><span>小时，都留给了它</span></div>' +
      '</div>' +
    '</div>' +
    '<div id="promoOutro" class="promo-overlay">' +
      '<div class="promo-content">' +
        '<div class="promo-kicker" id="outroKicker">用答题回看一整年</div>' +
        '<div class="promo-title promo-outro-title" id="outroTitle"><span class="stone-dot"></span><span class="stone-dot white"></span>围棋思想家 · 知识问答</div>' +
        '<div class="promo-outro-sub" id="outroSub">571 条视频 · 171 万字字幕 · 全部变成题目</div>' +
        '<div class="promo-pills">' +
          '<div class="promo-pill" data-pill="0"><em>766</em> 道趣味题，每次随机抽 20 题</div>' +
          '<div class="promo-pill" data-pill="1">单选 / 双选 / 三选，标注清晰</div>' +
          '<div class="promo-pill" data-pill="2">统计依据 + 字幕词频 + 原视频直达</div>' +
        '</div>' +
        '<div class="promo-cta" id="outroCta">链接见评论区，来挑战一下！</div>' +
      '</div>' +
    '</div>' +
    '<div id="promoChapter">01 · 年度回顾</div>' +
    '<div id="promoSub" class="empty"></div>' +
    '<div id="promoCursor"><div class="ring"></div>' +
      '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 2 L4 26 L10.5 20.5 L15 30 L19.5 27.8 L15 18.5 L24 18.5 Z" fill="#fffdf8" stroke="#2c2a26" stroke-width="2" stroke-linejoin="round"/></svg>' +
    '</div>';
  document.body.appendChild(overlayHost);

  var hook = $('promoHook'), outro = $('promoOutro');
  var sub = $('promoSub'), chapter = $('promoChapter'), cursor = $('promoCursor');
  var cursorRing = cursor.querySelector('.ring');

  // Initialize the real quiz with a seeded shuffle so that proverb question #2001 (「金角银边」) comes first.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var realRandom = Math.random, realFetch = window.fetch;
  window.fetch = function () { return new Promise(function () {}); };
  var seed = 0;
  for (var k = 1; k <= 20000; k++) {
    Math.random = mulberry32((k * 2654435761) >>> 0);
    $('startBtn').click();
    if ($('qBadges').textContent.indexOf('第 2001 题') >= 0 &&
        $('qText').textContent.indexOf('金角银边') >= 0) { seed = k; break; }
  }
  Math.random = realRandom;
  window.fetch = realFetch;
  window.__promoSeed = seed;

  var submitted = false;
  function submitIfNeeded() {
    if (submitted) return;
    var opts = $('qOptions').querySelectorAll('.opt');
    if (opts[0] && !opts[0].classList.contains('selected')) opts[0].click();
    if (!$('submitBtn').classList.contains('hidden')) $('submitBtn').click();
    submitted = true;
  }

  function showOnly(which) {
    $('viewStart').classList.toggle('hidden', which !== 'start');
    $('viewQuiz').classList.toggle('hidden', which !== 'quiz');
    $('viewResult').classList.add('hidden');
    hook.classList.toggle('active', which === 'hook');
    outro.classList.toggle('active', which === 'outro');
  }

  function scrollY() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  function goto(y) { window.scrollTo(0, Math.max(0, Math.round(y))); }
  function maxScroll() { return Math.max(0, document.documentElement.scrollHeight - 1920); }
  function elemTop(el) { return el.getBoundingClientRect().top + scrollY(); }
  function center(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function setCursor(el, p, press, fromEl) {
    if (!el) { cursor.style.opacity = '0'; return; }
    var to = center(el);
    var from = fromEl ? center(fromEl) : { x: to.x + 180, y: to.y + 200 };
    var x = lerp(from.x, to.x, ease(p));
    var y = lerp(from.y, to.y, ease(p));
    cursor.style.opacity = '1';
    cursor.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    cursorRing.style.opacity = press ? '1' : '0';
    cursorRing.style.transform = 'scale(' + (press ? '0.85' : '1.2') + ')';
  }
  function hideCursor() { cursor.style.opacity = '0'; }

  var CHAPTER = {
    hook: '01 · 年度回顾',
    report: '02 · 一份年度报告',
    stats: '03 · 数据从哪来',
    home: '04 · 开始答题',
    quiz: '05 · 现场试一题',
    answer: '05 · 现场试一题',
    feedback: '06 · 答案与依据',
    palette: '07 · 题卡回看',
    outro: '08 · 欢迎挑战'
  };

  function resetStartStyles() {
    var img = document.querySelector('.hero img');
    if (img) { img.style.transform = ''; img.style.boxShadow = ''; }
    document.querySelectorAll('.hero-stat').forEach(function (el) {
      el.style.opacity = ''; el.style.transform = ''; el.style.borderColor = ''; el.style.boxShadow = '';
    });
    $('startBtn').style.transform = '';
    $('startBtn').style.boxShadow = '';
  }
  function resetQuizStyles() {
    document.querySelectorAll('.opt').forEach(function (el) {
      el.style.opacity = ''; el.style.transform = '';
    });
    $('qText').style.opacity = ''; $('qBadges').style.opacity = '';
    $('qFeedback').style.boxShadow = '';
    var d = $('qFeedback').querySelector('details.insight');
    if (d) { d.style.borderColor = ''; }
    document.querySelectorAll('.palette-grid .pnum').forEach(function (el) {
      el.style.boxShadow = '';
    });
  }

  function sceneInfo(t) {
    var sc = T.scenes[0];
    for (var i = 0; i < T.scenes.length; i++) {
      if (t >= T.scenes[i].start && t < T.scenes[i].end) { sc = T.scenes[i]; break; }
      if (t >= T.scenes[i].end) sc = T.scenes[i];
    }
    return { name: sc.name, start: sc.start, end: sc.end,
             p: clamp((t - sc.start) / Math.max(0.001, sc.end - sc.start), 0, 1) };
  }

  function renderSubtitle(t) {
    var cue = null;
    for (var i = 0; i < T.subs.length; i++) {
      if (t >= T.subs[i].start && t < T.subs[i].end) { cue = T.subs[i]; break; }
    }
    if (cue) {
      sub.classList.remove('empty');
      sub.innerHTML = cue.text.split('\n').map(function (l) {
        return '<span class="line">' + l + '</span>';
      }).join('');
    } else sub.classList.add('empty');
  }

  function renderOutro(p) {
    if (p >= 0.99) p = 1;
    showOnly('outro');
    chapter.textContent = CHAPTER.outro;
    var ot = ease(p / 0.12);
    $('outroKicker').style.opacity = ot;
    $('outroTitle').style.opacity = ot;
    $('outroTitle').style.transform = 'translateY(' + lerp(24, 0, ot) + 'px)';
    $('outroSub').style.opacity = ease((p - 0.1) / 0.14);
    var pills = outro.querySelectorAll('.promo-pill');
    pills.forEach(function (el, i) {
      var q = ease((p - 0.18 - i * 0.1) / 0.12);
      el.style.opacity = q;
      el.style.transform = 'translateY(' + lerp(24, 0, q) + 'px)';
    });
    var ct = ease((p - 0.56) / 0.12);
    var pulse = ct > 0.9 && p < 1 ? 1 + 0.018 * Math.sin((p - 0.56) * 18) : 1;
    $('outroCta').style.opacity = ct;
    $('outroCta').style.transform = 'scale(' + (lerp(0.88, 1, ct) * pulse).toFixed(4) + ')';
  }

  function seek(t) {
    t = clamp(t, 0, T.duration);
    // Cover: the first frames show the exact content of the final frame.
    if (t < T.segments[0].start) {
      renderSubtitle(-1);
      hideCursor();
      goto(0);
      renderOutro(1);
      return;
    }
    var info = sceneInfo(t), name = info.name, p = info.p;
    chapter.textContent = CHAPTER[name] || '';
    renderSubtitle(t);
    hideCursor();

    var heroStats = document.querySelector('.hero-stats');
    var statsTarget = clamp(elemTop(heroStats) - 330, 0, maxScroll());

    if (name === 'hook') {
      showOnly('hook');
      var kt = ease(p / 0.16), hf = ease(p / 0.12), hn = ease((p - 0.34) / 0.16);
      $('hookKicker').style.opacity = kt;
      $('hookTitle').style.opacity = kt;
      $('hookTitle').style.transform = 'translateY(' + lerp(26, 0, kt) + 'px)';
      $('hookFrame').style.opacity = hf;
      $('hookFrame').style.transform = 'scale(' + lerp(1.09, 1.0, p) + ')';
      $('hookNum').style.opacity = hn;
      $('hookNum').style.transform = 'scale(' + lerp(0.82, 1.0, hn) + ')';
      return;
    }

    if (name === 'outro') {
      renderOutro(p);
      return;
    }

    if (name === 'report') {
      showOnly('start');
      resetStartStyles();
      goto(lerp(0, 70, ease(p)));
      var img = document.querySelector('.hero img');
      img.style.transform = 'scale(' + lerp(1.0, 1.035, p).toFixed(4) + ')';
      var glow = 0.55 + 0.45 * Math.sin(p * Math.PI);
      img.style.boxShadow = '0 16px 46px rgba(110,92,60,' + (0.12 + 0.26 * glow).toFixed(3) + '), 0 0 0 5px rgba(79,111,82,' + (0.35 * glow).toFixed(3) + ')';
      return;
    }

    if (name === 'stats') {
      showOnly('start');
      var y0 = scrollY();
      goto(lerp(Math.min(y0, 70), statsTarget, ease(p / 0.3)));
      var cards = document.querySelectorAll('.hero-stat');
      cards.forEach(function (el, i) {
        var q = ease((p - 0.08 - i * 0.055) / 0.14);
        el.style.opacity = q;
        el.style.transform = 'translateY(' + lerp(28, 0, q).toFixed(1) + 'px)';
        if (i < 3 && p > 0.62) {
          el.style.borderColor = '#4f6f52';
          el.style.boxShadow = '0 10px 28px rgba(79,111,82,.20)';
        }
      });
      return;
    }

    if (name === 'home') {
      showOnly('start');
      resetStartStyles();
      var startY = scrollY();
      goto(lerp(startY, 0, ease(p / 0.26)));
      var btn = $('startBtn');
      var pressed = p >= 0.86;
      btn.style.transform = pressed ? 'scale(0.96)' : '';
      btn.style.boxShadow = p > 0.5 ? '0 12px 30px rgba(79,111,82,' + (0.2 + 0.25 * p).toFixed(3) + ')' : '';
      if (p > 0.48) setCursor(btn, clamp((p - 0.48) / 0.36, 0, 1), pressed);
      return;
    }

    // Quiz scenes
    showOnly('quiz');
    resetQuizStyles();
    var opts = $('qOptions').querySelectorAll('.opt');

    if (name === 'quiz') {
      goto(0);
      $('qFeedback').classList.add('hidden');
      $('paletteBox').classList.add('hidden');
      var titleQ = ease(p / 0.14);
      $('qBadges').style.opacity = titleQ;
      $('qText').style.opacity = titleQ;
      opts.forEach(function (el, i) {
        var q = ease((p - 0.1 - i * 0.085) / 0.14);
        el.style.opacity = q;
        el.style.transform = 'translateY(' + lerp(20, 0, q).toFixed(1) + 'px)';
      });
      return;
    }

    if (name === 'answer') {
      goto(0);
      $('qFeedback').classList.add('hidden');
      $('paletteBox').classList.add('hidden');
      var d = opts[0];
      if (d && !d.classList.contains('selected') && !submitted) d.click();
      opts = $('qOptions').querySelectorAll('.opt');
      if (p < 0.82) setCursor(opts[0], clamp(p / 0.25, 0, 1), false);
      else setCursor($('submitBtn'), clamp((p - 0.45) / 0.35, 0, 1), p >= 0.78);
      if (p >= 0.86) submitIfNeeded();
      return;
    }

    if (name === 'feedback') {
      submitIfNeeded();
      $('qFeedback').classList.remove('hidden');
      $('paletteBox').classList.add('hidden');
      var details = $('qFeedback').querySelector('details.insight');
      if (details) {
        details.open = p > 0.36;
        details.style.borderColor = p > 0.44 ? '#4f6f52' : '';
      }
      var t1 = clamp(elemTop($('qFeedback')) - 620, 0, maxScroll());
      var t2 = clamp((details ? elemTop(details) : elemTop($('qFeedback'))) - 420, 0, maxScroll());
      var sy = p < 0.28 ? lerp(0, t1, ease(p / 0.28))
             : p < 0.52 ? t1
             : lerp(t1, t2, ease((p - 0.52) / 0.35));
      goto(sy);
      $('qFeedback').style.boxShadow = p < 0.6 ? '0 0 0 4px rgba(47,133,90,.25)' : '';
      return;
    }

    if (name === 'palette') {
      submitIfNeeded();
      $('qFeedback').classList.add('hidden');
      $('paletteBox').classList.remove('hidden');
      var palTop = clamp(elemTop($('paletteBox')) - 360, 0, maxScroll());
      goto(lerp(0, palTop, ease(p / 0.24)));
      if (p < 0.24) setCursor($('paletteBtn'), clamp(p / 0.16, 0, 1), p < 0.14);
      var cur = $('paletteBox').querySelector('.pnum.current');
      if (cur) cur.style.boxShadow = '0 0 0 6px rgba(79,111,82,.25)';
      var typeBadge = document.querySelector('.qtext .badge.type-single');
      if (typeBadge && p > 0.45) typeBadge.style.boxShadow = '0 0 0 4px rgba(43,95,158,.22)';
    }
  }

  window.__promoSeek = seek;
  seek(0);
})();
