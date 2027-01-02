/* 围棋思想家 · 知识问答 逻辑（随机抽题，题目与选项关联相关视频） */
(function () {
  'use strict';

  var VIDEO_MAP = window.GO_QUIZ_VIDEO_MAP || {};
  var optMap = window.GO_QUIZ_CLASSIC_OPTION_SOURCES || {};
  var missMap = window.GO_QUIZ_CLASSIC_OPTION_MISSING || {};
  // 所有题目合并为一个题库，统一随机抽题；ID 全局唯一（1–999、1001–1086、2001–2100），删题后 ID 不复用、保留题沿用原 ID
  var ALL = (window.GO_QUIZ_BANK_1000 || []).concat(
    (window.GO_QUIZ_QUESTIONS || []).map(function (q, i) {
      var src = q.source;
      if (src && src.bvid && VIDEO_MAP[src.bvid] && !src.title) {
        src = Object.assign({ title: VIDEO_MAP[src.bvid].title }, src);
      }
      return Object.assign({}, q, {
        id: q.runtimeId || (1001 + i), source: src,
        optionSources: optMap[String(q.id)] || null,
        optionMissing: missMap[String(q.id)] || null
      });
    })
  );
  var ROUND_SIZE = 20;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var BEST_KEY = 'go_quiz_best_random20';
  var MY_VOTES_KEY = 'go_quiz_my_votes';
  var PROGRESS_KEY = 'go_quiz_progress_v1';
  var BY_ID = {};
  ALL.forEach(function (q) { BY_ID[q.id] = q; });

  function loadMyVotes() {
    try { return JSON.parse(localStorage.getItem(MY_VOTES_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  var state = {
    list: [],
    idx: 0,
    selected: [],
    answers: [],       // {chosen:[], correct:bool}
    voteCounts: {},    // 服务器返回的赞/踩数量
    optionStats: {},   // 服务器返回的各选项选择累计数
    myVotes: loadMyVotes(), // 本机记录已赞/已踩的题目（仅服务器成功后写入）
    pendingVotes: {},  // 正在提交中的题目，防止通信期间重复点击
    lastReport: null,  // 成绩页成绩图数据
    startTime: 0,
    elapsedMs: 0,      // 累计作答时长（不含离开页面的时间）
    seconds: 0
  };

  // 进度持久化：跳出微信/浏览器后再回到本页，可接着答完同一轮 20 题
  function clearProgress() {
    try { localStorage.removeItem(PROGRESS_KEY); } catch (e) {}
  }

  function saveProgress() {
    if (!state.list.length) return;
    var now = Date.now();
    if (state.startTime) {
      state.elapsedMs += Math.max(0, now - state.startTime);
      state.startTime = now;
    }
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify({
        ids: state.list.map(function (q) { return q.id; }),
        idx: state.idx,
        selected: state.selected,
        answers: state.answers,
        elapsedMs: state.elapsedMs
      }));
    } catch (e) {}
  }

  function loadProgress() {
    var p;
    try { p = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null'); }
    catch (e) { clearProgress(); return null; }
    if (!p || !Array.isArray(p.ids) || p.ids.length !== ROUND_SIZE
      || !Array.isArray(p.answers) || p.answers.length !== ROUND_SIZE
      || !Array.isArray(p.selected) || !Number.isInteger(p.idx)
      || p.idx < 0 || p.idx >= ROUND_SIZE) {
      clearProgress();
      return null;
    }
    var list = [];
    for (var i = 0; i < p.ids.length; i++) {
      if (!BY_ID[p.ids[i]]) { clearProgress(); return null; }
      list.push(BY_ID[p.ids[i]]);
    }
    for (var j = 0; j < p.answers.length; j++) {
      var a = p.answers[j];
      if (a && (!Array.isArray(a.chosen) || typeof a.correct !== 'boolean')) {
        clearProgress();
        return null;
      }
    }
    return {
      list: list, idx: p.idx, selected: p.selected, answers: p.answers,
      elapsedMs: Math.max(0, Number(p.elapsedMs) || 0)
    };
  }

  var $ = function (id) { return document.getElementById(id); };

  function show(which) {
    $('viewStart').classList.toggle('hidden', which !== 'start');
    $('viewQuiz').classList.toggle('hidden', which !== 'quiz');
    $('viewResult').classList.toggle('hidden', which !== 'result');
  }

  function showTip(msg) {
    $('tipMsg').textContent = msg;
    $('tipModal').classList.remove('hidden');
    $('tipOkBtn').focus();
  }

  function hideTip() {
    $('tipModal').classList.add('hidden');
  }

  // 平滑滚动回顶部（easeOutCubic 动画，距离越远耗时略长）
  var scrollAnimId = 0;
  function scrollToTop() {
    var start = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (start <= 0) return;
    if (scrollAnimId) cancelAnimationFrame(scrollAnimId);
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, 0);
      return;
    }
    var begin = 0;
    var duration = Math.max(220, Math.min(520, start * 0.4));
    function step(ts) {
      if (!begin) begin = ts;
      var p = Math.min(1, (ts - begin) / duration);
      var ease = 1 - Math.pow(1 - p, 3);
      window.scrollTo(0, Math.round(start * (1 - ease)));
      if (p < 1) scrollAnimId = requestAnimationFrame(step);
      else scrollAnimId = 0;
    }
    scrollAnimId = requestAnimationFrame(step);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 同题干或同「选项+答案」视为重复题，一轮 20 题内只出现一次
  function questionSigs(q) {
    var text = titleParts(q).text.replace(/[\s，。？！：「」『』《》()（）【】、,?.!]/g, '');
    var opts = q.options.slice().sort().join('|');
    var ans = q.answer.slice().sort().join(',');
    return { text: text, opts: opts + '##' + ans };
  }

  function pickRound(pool, size) {
    var picked = [], seenText = {}, seenOpts = {};
    shuffle(pool).forEach(function (q) {
      if (picked.length >= size) return;
      var sig = questionSigs(q);
      if (seenText[sig.text] || seenOpts[sig.opts]) return;
      seenText[sig.text] = true;
      seenOpts[sig.opts] = true;
      picked.push(q);
    });
    return picked;
  }

  function unique(list) {
    var seen = {}, out = [];
    list.forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } });
    return out;
  }

  function videoAnchorHtml(src, prefix) {
    if (!src || !src.url) return '';
    var info = VIDEO_MAP[src.bvid] || {};
    var title = src.title || info.title || '';
    return '<a href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener">'
      + prefix + (title ? '：《' + escapeHtml(title) + '》' : '') + ' ↗</a>';
  }

  function videoLinkHtml(q) {
    if (!q.source || !q.source.url) return '';
    var label = q.source.match === 'representative' ? '代表视频' : '相关视频';
    var title = q.source.title || (VIDEO_MAP[q.source.bvid] || {}).title || '';
    return '<a class="video-link" href="' + escapeHtml(q.source.url) + '" target="_blank" rel="noopener">'
      + label + (title ? '：《' + escapeHtml(title) + '》' : '') + ' ↗</a>';
  }

  var MISSING_TEXT = '2026 年未发布此视频';
  var MISSING_TIP = '在「围棋思想家」2026 年 571 条视频中未找到对应视频';

  function optInfo(q, i) {
    if (q.optionSources && q.optionSources[i]) {
      return '<div class="opt-video">' + videoAnchorHtml(q.optionSources[i], '相关视频') + '</div>';
    }
    if (q.optionMissing && q.optionMissing[i]) {
      return '<div class="opt-missing" title="' + MISSING_TIP + '">' + MISSING_TEXT + '</div>';
    }
    return '';
  }

  function hasOptInfo(q) {
    return (q.optionSources && q.optionSources.some(Boolean))
      || (q.optionMissing && q.optionMissing.some(Boolean));
  }

  function optVideoRowsHtml(q) {
    if (!hasOptInfo(q)) return '';
    var rows = q.options.map(function (_, j) {
      var info = optInfo(q, j);
      return info ? '<div><span class="olabel">' + LETTERS[j] + '.</span>' + info + '</div>' : '';
    }).filter(Boolean);
    return rows.length ? '<div class="opt-videos">' + rows.join('') + '</div>' : '';
  }

  function srcHtml(q) {
    var parts = [];
    if (q.basis) parts.push('依据：' + escapeHtml(q.basis));
    var link = videoLinkHtml(q);
    if (link) parts.push(link);
    return parts.length ? '<div class="src">' + parts.join(' · ') + '</div>' : '';
  }

  var INSIGHTS = window.GO_QUIZ_INSIGHTS || {};
  var TERM_COUNTS = window.GO_QUIZ_TERM_COUNTS || {};

  // 按题干里实际出现的「词」动态生成对照统计，避免展示无关的静态榜单
  function dynamicInsightHtml(q) {
    var t = String(q.question || '');
    var matches = t.match(/「([^」]+)」/g) || [];
    var terms = unique(matches.map(function (s) { return s.slice(1, -1); }));
    if (terms.length < 2 && /出现次数最多|出现得最多|哪个.*最多/.test(t) && q.options && q.options.length
      && q.options.every(function (o) { return /^「[^」]+」$/.test(String(o).trim()); })) {
      terms = unique(q.options.map(function (o) { return String(o).trim().slice(1, -1); }));
    }
    if (!terms.length || /合集|一共发布|播放量|点赞|投币|收藏|评论|转发|弹幕/.test(t)) return '';
    var multi = terms.length >= 2 && /哪个|哪句|哪词|更多|更勤|更常|多于|少于|相比|排序|分别|还是|最多/.test(t);
    var single = terms.length === 1 && /出现多少次|出现得|多少条.*字幕/.test(t);
    if (!multi && !single) return '';

    var domain, title;
    if (/标题/.test(t)) {
      domain = /更多条|多少条/.test(t) ? 'titleVideos' : 'title';
      title = domain === 'titleVideos' ? '相关词出现在多少条标题里' : '标题中相关字／词出现次数';
    } else if (/出现在更多条视频|更多条视频的字幕/.test(t)) {
      domain = 'subVideos'; title = '相关词出现在多少条视频的字幕里';
    } else if (/整行|整句/.test(t)) {
      domain = 'line'; title = '字幕整行出现次数';
    } else {
      domain = 'sub'; title = '字幕中相关字／词出现次数（子串统计）';
    }
    var map = TERM_COUNTS[domain] || {};
    var rows = terms.map(function (term) { return [term, map[term] || 0]; })
      .filter(function (r) { return r[1] > 0; })
      .sort(function (a, b) { return b[1] - a[1]; });
    if (!rows.length) return '';
    return insightTableHtml('', q, title,
      ['词', domain === 'titleVideos' || domain === 'subVideos' ? '视频条数' : '出现次数'], rows,
      (q.answer || []).map(function (i) { return normTerm(q.options[i]); }), true);
  }

  function insightKeysFor(q) {
    var t = String(q.question || '');
    var keys = [];
    function add(k) { if (INSIGHTS[k] && keys.indexOf(k) < 0) keys.push(k); }

    if (/标题/.test(t) && /最长|字数|长度/.test(t)) add('top_title_len');

    var metrics = [
      [/播放量|播放榜|均播放/, 'top_view'],
      [/点赞/, 'top_like'],
      [/投币/, 'top_coin'],
      [/收藏/, 'top_favorite'],
      [/评论/, 'top_reply'],
      [/转发/, 'top_share'],
      [/弹幕/, 'top_danmaku'],
      [/时长|多少秒|超过 \d+ 分钟/, 'top_duration'],
      [/字幕行数|多少行/, 'top_sub_lines'],
      [/字幕字数|多少个字|多少字/, 'top_sub_chars'],
      [/标题字数|标题.*字数/, 'top_title_len']
    ];
    metrics.forEach(function (m) { if (m[0].test(t)) add(m[1]); });

    var hasCollection = /合集|规模排第|收录条数/.test(t);
    var hasSlot = /点档|时段|小时档/.test(t);
    if (hasCollection && hasSlot) { add('hour_collections'); add('collections'); }
    else if (hasCollection) add('collections');
    else if (hasSlot) add('hours');

    if (/分钟|时刻|20:35|14:25/.test(t)) add('minutes');
    if (/月|季度|上半年|下半年|一共|总计|全年.*多少条/.test(t)) add('months');
    if (/星期|周[一二三四五六日]|单日|连续更新|停更|更新日|最早|最晚|首条|末条/.test(t)) add('daily');
    if (/星期|周[一二三四五六日]/.test(t)) add('weekdays');

    if (/标题/.test(t) && !/字幕|口播|台词/.test(t) && keys.indexOf('top_title_len') < 0) add('title_keywords');
    if (/整行|台词|口播|固定|仪式|片尾/.test(t)) add('subtitle_lines_phrases');
    if (/字幕|口诀|术语|口头禅|出现次数|出现得|说得|提到/.test(t)) { add('subtitle_keywords'); add('subtitle_lines_phrases'); }
    if (/首句|开场|打招呼|片尾|仪式/.test(t)) add('opening');
    if (/AI 字幕|字幕语言|字幕覆盖/.test(t)) add('subtitle_coverage');
    if (/腾讯.*级/.test(t)) add('series_opening');

    if (!keys.length) {
      var tc = String(q.typeCode || '').toUpperCase();
      if (tc === 'T1') { add('months'); add('hours'); }
      else if (tc === 'T2') { add('collections'); add('top_view'); }
      else if (tc === 'T3') { add('subtitle_keywords'); }
      else if (tc === 'T5') { add('hours'); add('months'); }
      else if (tc === 'T6') { add('hour_collections'); add('collections'); }
      else if (tc === 'T8' || tc === 'T14') { add('subtitle_lines_phrases'); }
      else if (tc === 'T9' || tc === 'T10') { add('collections'); add('months'); }
      else if (tc === 'T15') { add('subtitle_keywords'); }
      else if (tc === 'T16') { add('top_view'); add('collections'); }
      else if (tc === 'T17') { add('months'); add('hours'); }
      else { add('collections'); add('hours'); }
    }
    return keys.slice(0, 2);
  }

  function normTerm(s) {
    return String(s == null ? '' : s).replace(/[\s《》「」【】()（）]/g, '');
  }

  function insightTableHtml(key, q, title, cols, rows, customAnswers, exact) {
    var t = INSIGHTS[key] || {};
    title = title || t.title;
    cols = cols || t.cols || [];
    rows = rows || t.rows || [];
    var answers = (customAnswers || (q.answer || []).map(function (i) { return normTerm(q.options[i]); }))
      .filter(function (a) { return a.length >= (customAnswers ? 1 : 2); });
    var head = '<tr>' + cols.map(function (c) { return '<th>' + escapeHtml(c) + '</th>'; }).join('') + '</tr>';
    var body = rows.map(function (r) {
      var joined = normTerm(r.join(''));
      var hit = exact ? answers.some(function (a) { return normTerm(r[0]) === a; })
        : answers.some(function (a) { return joined.indexOf(a) >= 0; })
          || answers.some(function (a) {
            var m = a.match(/^(\d+(?:\.\d+)?)/);
            return m && r.some(function (c) { return normTerm(c) === m[1]; });
          });
      return '<tr' + (hit ? ' class="hit"' : '') + '>'
        + r.map(function (c) { return '<td>' + escapeHtml(c) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="insight-block"><div class="insight-title">' + escapeHtml(title) + '</div>'
      + '<table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  function insightsHtml(q, open) {
    var dyn = dynamicInsightHtml(q);
    var keys = dyn ? [] : insightKeysFor(q);
    var blocks = dyn ? [dyn] : keys.map(function (k) { return insightTableHtml(k, q); });
    if (!blocks.length) return '';
    return '<details class="insight"' + (open ? ' open' : '') + '><summary>相关统计</summary>'
      + blocks.join('') + '</details>';
  }

  function voteCountsOf(q) {
    return state.voteCounts[String(q.id)] || state.voteCounts[q.id] || { up: 0, down: 0 };
  }

  function voteBarHtml(q) {
    var key = String(q.id);
    var v = voteCountsOf(q);
    var mine = state.myVotes[key];
    var pending = !!state.pendingVotes[key];
    var disabled = (mine || pending) ? ' disabled' : '';
    var status = mine ? (mine === 'up' ? '已赞过' : '已踩过') : (pending ? '提交中…' : '');
    return '<div class="vote-bar" data-qid="' + q.id + '">'
      + '<span>这题怎么样？</span>'
      + '<button type="button" class="vote-btn' + (mine === 'up' ? ' active' : '') + '" data-vote="up"' + disabled + '>赞 <span class="vc">' + v.up + '</span></button>'
      + '<button type="button" class="vote-btn' + (mine === 'down' ? ' active' : '') + '" data-vote="down"' + disabled + '>踩 <span class="vc">' + v.down + '</span></button>'
      + '<span class="vote-status">' + status + '</span>'
      + '</div>';
  }

  function updateVoteBar() {
    var box = $('qFeedback').querySelector('.vote-bar');
    if (!box) return;
    var v = voteCountsOf(current());
    var btns = box.querySelectorAll('.vote-btn');
    if (btns[0]) btns[0].querySelector('.vc').textContent = v.up;
    if (btns[1]) btns[1].querySelector('.vc').textContent = v.down;
  }

  function loadVoteCounts() {
    var ids = state.list.map(function (q) { return q.id; }).join(',');
    fetch('api/feedback.php?ids=' + ids + '&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (res) {
      if (res && res.ok) {
        if (res.votes) {
          state.voteCounts = res.votes;
          updateVoteBar();
        }
        if (res.optionStats) {
          state.optionStats = res.optionStats;
          applyOptionStats(current());
        }
      }
    }).catch(function () {});
  }

  function applyOptionStats(q) {
    var stats = state.optionStats[String(q.id)];
    if (!stats || !q || !state.answers[state.idx] || current().id !== q.id) return;
    var box = $('qOptions');
    var total = 0;
    q.options.forEach(function (_, i) { total += Number(stats[i]) || 0; });
    q.options.forEach(function (_, i) {
      var div = box.children[i];
      if (!div) return;
      var cnt = Number(stats[i]) || 0;
      var pct = total ? (cnt / total * 100).toFixed(1) : '0';
      var fill = div.querySelector('.opt-fill');
      var label = div.querySelector('.opt-count');
      if (fill) fill.style.width = pct + '%';
      if (label) label.textContent = cnt + ' 人';
    });
  }

  // 静默上传本轮所选选项，成功/失败均不提示用户
  function uploadOptionStats(q, chosen) {
    fetch('api/feedback.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'options', id: q.id, selected: chosen })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (res) {
      if (res && res.ok && res.options) {
        state.optionStats[String(q.id)] = res.options;
        applyOptionStats(q);
      }
    }).catch(function () {});
  }

  function sendVote(box, vote) {
    var qid = parseInt(box.dataset.qid, 10);
    var key = String(qid);
    // 已投过或正在提交中，直接忽略重复点击
    if (state.myVotes[key] || state.pendingVotes[key]) return;
    state.pendingVotes[key] = true;
    var btns = box.querySelectorAll('.vote-btn');
    var status = box.querySelector('.vote-status');
    btns.forEach(function (b) {
      b.disabled = true;
      if (b.dataset.vote === vote) b.classList.add('active');
    });
    if (status) status.textContent = '提交中…';
    fetch('api/feedback.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: qid, vote: vote })
    }).then(function (r) {
      if (!r.ok) throw new Error('http_error');
      return r.json();
    }).then(function (res) {
      delete state.pendingVotes[key];
      if (res && res.ok) {
        state.voteCounts[key] = { up: res.up, down: res.down };
        state.myVotes[key] = vote; // 仅服务器返回成功后记录
        try { localStorage.setItem(MY_VOTES_KEY, JSON.stringify(state.myVotes)); } catch (e) {}
        if (btns[0]) btns[0].querySelector('.vc').textContent = res.up;
        if (btns[1]) btns[1].querySelector('.vc').textContent = res.down;
        if (status) status.textContent = '已反馈，谢谢！';
      } else {
        btns.forEach(function (b) {
          b.disabled = false;
          b.classList.remove('active');
        });
        if (status) status.textContent = '反馈失败，请稍后再试';
      }
    }).catch(function () {
      delete state.pendingVotes[key];
      btns.forEach(function (b) {
        b.disabled = false;
        b.classList.remove('active');
      });
      if (status) status.textContent = '反馈失败，请稍后再试';
    });
  }

  var savedProgress = null;
  function renderStart() {
    savedProgress = loadProgress();
    $('startBtn').textContent = savedProgress
      ? '继续答题（第 ' + (savedProgress.idx + 1) + ' / ' + ROUND_SIZE + ' 题）'
      : '开始答题';
    show('start');
    scrollToTop();
  }

  function startQuiz() {
    state.list = pickRound(ALL, ROUND_SIZE);
    state.idx = 0;
    state.selected = [];
    state.answers = new Array(state.list.length).fill(null);
    state.startTime = Date.now();
    state.elapsedMs = 0;
    state.seconds = 0;
    saveProgress();
    show('quiz');
    renderQuestion();
    scrollToTop();
    loadVoteCounts();
  }

  function resumeQuiz(p) {
    state.list = p.list;
    state.idx = p.idx;
    state.selected = p.selected;
    state.answers = p.answers;
    state.elapsedMs = p.elapsedMs;
    state.startTime = Date.now();
    state.seconds = 0;
    show('quiz');
    renderQuestion();
    scrollToTop();
    loadVoteCounts();
  }

  function current() { return state.list[state.idx]; }

  function isCorrect(chosen, q) {
    return chosen.slice().sort().join(',') === q.answer.slice().sort().join(',');
  }

  function selectKind(q) {
    var n = q.answer.length;
    return n === 1 ? 'single' : n === 2 ? 'double' : n === 3 ? 'triple' : 'multiple';
  }

  function typeTagHtml(q) {
    var k = selectKind(q);
    var label = k === 'single' ? '[单选]' : k === 'double' ? '[双选]'
      : k === 'triple' ? '[三选]' : '[多选]';
    return '<span class="badge type-' + k + '">' + label + '</span>';
  }

  // 题干末尾的括号说明（如「（发布与时段类）」「（第 1 组）」）拆成独立标签
  function titleParts(q) {
    var raw = String(q.question || '');
    var m = raw.match(/^(.*?)[（(【]([^（(【）)】]+)[）)】]\s*$/);
    return m ? { text: m[1].trim(), tag: m[2].trim() } : { text: raw, tag: '' };
  }

  function subTagHtml(q) {
    var tag = titleParts(q).tag;
    return tag ? '<span class="badge sub-tag">' + escapeHtml(tag) + '</span>' : '';
  }

  function questionTitleHtml(q) {
    return typeTagHtml(q) + '<span>' + escapeHtml(titleParts(q).text) + '</span>';
  }

  function renderQuestion() {
    var q = current();
    var ans = state.answers[state.idx];
    var total = state.list.length;
    var done = state.answers.filter(Boolean).length;
    var right = state.answers.filter(function (x) { return x && x.correct; }).length;

    $('qProgress').innerHTML = '第 <strong>' + (state.idx + 1) + '</strong> / ' + total + ' 题'
      + '<span>已答 ' + done + ' 题</span>';
    $('qScore').textContent = '答对 ' + right + ' 题';
    $('barFill').style.width = (done / total * 100).toFixed(1) + '%';

    $('qBadges').innerHTML = subTagHtml(q)
      + '<span class="badge">' + escapeHtml(q.category) + '</span>'
      + '<span class="badge diff-' + q.difficulty + '">' + escapeHtml(q.difficulty) + '</span>'
      + '<span class="badge">第 ' + q.id + ' 题</span>';
    $('qText').innerHTML = questionTitleHtml(q);

    var chosen = ans ? ans.chosen : state.selected;
    $('qOptions').innerHTML = '';
    q.options.forEach(function (opt, i) {
      var div = document.createElement('div');
      var cls = 'opt';
      if (ans) {
        cls += ' disabled';
        var isRight = q.answer.indexOf(i) >= 0;
        var isPicked = chosen.indexOf(i) >= 0;
        if (isRight) cls += ' correct';
        else if (isPicked) cls += ' wrong';
      } else if (chosen.indexOf(i) >= 0) {
        cls += ' selected';
      }
      div.className = cls;
      div.innerHTML = (ans ? '<div class="opt-fill"></div>' : '')
        + '<span class="opt-mark' + (selectKind(q) !== 'single' ? ' square' : '') + '">' + LETTERS[i] + '</span>'
        + '<div class="opt-body"><div class="opt-line"><span>' + escapeHtml(opt) + '</span>'
        + (ans ? '<span class="opt-count">0 人</span>' : '')
        + '</div>'
        + (ans ? optInfo(q, i) : '') + '</div>';
      if (!ans) {
        div.onclick = function () { toggleOption(i); };
      }
      $('qOptions').appendChild(div);
    });
    if (ans) {
      requestAnimationFrame(function () { applyOptionStats(q); });
    }

    var fb = $('qFeedback');
    if (ans) {
      var ok = ans.correct;
      fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
      fb.innerHTML = '<strong>' + (ok ? '✓ 回答正确' : '✗ 回答错误') + '</strong>　正确答案：'
        + q.answer.map(function (i) { return LETTERS[i]; }).join('、')
        + (ans.chosen.length ? '（你的选择：' + ans.chosen.map(function (i) { return LETTERS[i]; }).join('、') + '）' : '（未作答）')
        + '<div class="exp">' + escapeHtml(q.explanation) + '</div>'
        + srcHtml(q)
        + insightsHtml(q, true)
        + voteBarHtml(q);
    } else {
      fb.className = 'hidden';
      fb.innerHTML = '';
    }

    $('submitBtn').classList.toggle('hidden', !!ans);
    $('nextBtn').classList.toggle('hidden', !ans);
    $('nextBtn').textContent = state.idx === total - 1 ? '查看成绩 →' : '下一题 →';
    $('prevBtn').disabled = state.idx === 0;
    renderPalette();
  }

  function toggleOption(i) {
    var q = current();
    if (state.answers[state.idx] || i >= q.options.length) return;
    if (q.type === 'single') state.selected = [i];
    else {
      var p = state.selected.indexOf(i);
      if (p >= 0) state.selected.splice(p, 1);
      else state.selected.push(i);
    }
    saveProgress();
    renderQuestion();
  }

  function submit() {
    var q = current();
    if (state.answers[state.idx]) return;
    var need = q.answer.length;
    var got = state.selected.length;
    if (got !== need) {
      var k = selectKind(q);
      var label = k === 'single' ? '单选题' : k === 'double' ? '双选题'
        : k === 'triple' ? '三选题' : '多选题';
      showTip('本题为' + label + '，需选择 ' + need + ' 个选项，当前已选 ' + got + ' 个，请调整后再确认。');
      return;
    }
    state.answers[state.idx] = {
      chosen: state.selected.slice(),
      correct: isCorrect(state.selected, q)
    };
    var chosen = state.selected.slice();
    state.selected = [];
    saveProgress();
    renderQuestion();
    uploadOptionStats(q, chosen);
  }

  function next() {
    if (!state.answers[state.idx]) return;
    if (state.idx === state.list.length - 1) { finish(); return; }
    state.idx++;
    state.selected = [];
    saveProgress();
    renderQuestion();
    scrollToTop();
  }

  function prev() {
    if (state.idx === 0) return;
    state.idx--;
    state.selected = [];
    saveProgress();
    renderQuestion();
    scrollToTop();
  }

  function renderPalette() {
    var grid = $('paletteGrid');
    grid.innerHTML = '';
    var firstUnanswered = state.answers.findIndex(function (a) { return !a; });
    state.list.forEach(function (q, i) {
      var b = document.createElement('button');
      b.className = 'pnum';
      var a = state.answers[i];
      var unlocked = !!a || i === firstUnanswered;
      if (a) b.className += a.correct ? ' ok' : ' bad';
      if (!unlocked) {
        b.className += ' locked';
        b.disabled = true;
      }
      if (i === state.idx) b.className += ' current';
      b.textContent = i + 1;
      b.title = '第 ' + (i + 1) + ' 题 · ' + q.category + ' · ' + q.type
        + (unlocked ? '' : '（需先完成前面的题目）');
      if (unlocked) {
        b.onclick = function () {
          state.idx = i;
          state.selected = [];
          saveProgress();
          renderQuestion();
          scrollToTop();
        };
      }
      grid.appendChild(b);
    });
  }

  function finish() {
    state.seconds = Math.round(((state.elapsedMs || 0) + (state.startTime ? Date.now() - state.startTime : 0)) / 1000);
    clearProgress();
    var total = state.list.length;
    var right = state.answers.filter(function (x) { return x && x.correct; }).length;
    var score = Math.round(right / total * 100);
    var singleList = state.list.filter(function (q) { return q.type === 'single'; });
    var multiList = state.list.filter(function (q) { return q.type === 'multiple'; });
    var singleRight = singleList.filter(function (q) {
      return state.answers[state.list.indexOf(q)] && state.answers[state.list.indexOf(q)].correct;
    }).length;
    var multiRight = multiList.filter(function (q) {
      return state.answers[state.list.indexOf(q)] && state.answers[state.list.indexOf(q)].correct;
    }).length;

    var prevBest = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
    if (score > prevBest) localStorage.setItem(BEST_KEY, String(score));

    $('rScore').innerHTML = score + '<small> / 100 分</small>';
    $('rSub').textContent = '答对 ' + right + ' / ' + total + ' 题 · 用时 ' + Math.floor(state.seconds / 60)
      + ' 分 ' + (state.seconds % 60) + ' 秒' + (score > prevBest ? ' · 新纪录！' : '');
    $('rStats').innerHTML =
      statHtml('单选题', singleRight + ' / ' + singleList.length, singleList.length ? Math.round(singleRight / singleList.length * 100) + '%' : '—')
      + statHtml('多选题', multiRight + ' / ' + multiList.length, multiList.length ? Math.round(multiRight / multiList.length * 100) + '%' : '—')
      + statHtml('未答对', (total - right) + ' 题', '含未作答')
      + statHtml('历史最佳', Math.max(prevBest, score) + ' 分', '随机 20 题');

    var catStats = unique(state.list.map(function (q) { return q.category; })).map(function (c) {
      var qs = state.list.filter(function (q) { return q.category === c; });
      var r = qs.filter(function (q) {
        return state.answers[state.list.indexOf(q)] && state.answers[state.list.indexOf(q)].correct;
      }).length;
      return { name: c, right: r, total: qs.length, pct: qs.length ? Math.round(r / qs.length * 100) : 0 };
    });
    $('rCats').innerHTML = catStats.map(function (x) {
      return '<div class="cat-row"><span>' + escapeHtml(x.name) + '</span><div class="cat-bar"><i style="width:' + x.pct + '%"></i></div>'
        + '<span style="text-align:right">' + x.right + '/' + x.total + '</span></div>';
    }).join('');

    var wrap = $('rReviewWrap');
    var wrongs = state.list.filter(function (q, i) { return !state.answers[i] || !state.answers[i].correct; });
    if (wrongs.length) {
      var html = '<div class="review-title">未答对题目回顾（' + wrongs.length + ' 题）</div>';
      state.list.forEach(function (q, i) {
        var a = state.answers[i];
        if (a && a.correct) return;
        var chosen = a ? a.chosen : [];
        var optRows = optVideoRowsHtml(q);
        html += '<div class="review-item">'
          + '<div class="rmeta">' + subTagHtml(q) + '<span class="badge">' + escapeHtml(q.category) + '</span><span class="badge">第 ' + q.id + ' 题</span></div>'
          + '<div class="rq">' + questionTitleHtml(q) + '</div>'
          + '<div><span class="rw">你的选择：' + (chosen.length ? chosen.map(function (j) { return LETTERS[j]; }).join('、') : '未作答')
          + '</span>　<span class="ra">正确答案：' + q.answer.map(function (j) { return LETTERS[j]; }).join('、') + '</span></div>'
          + '<div class="rexp">' + escapeHtml(q.explanation) + '</div>'
          + optRows
          + srcHtml(q)
          + insightsHtml(q, false)
          + '</div>';
      });
      wrap.innerHTML = html;
    } else {
      wrap.innerHTML = '<div class="review-title">全部答对，没有错题！</div>';
    }
    state.lastReport = {
      score: score,
      right: right,
      total: total,
      seconds: state.seconds,
      prevBest: prevBest,
      isNewBest: score > prevBest,
      catStats: catStats
    };
    show('result');
    scrollToTop();
    // 答题结束后自动生成成绩图
    if (window.GO_QUIZ_REPORT) window.GO_QUIZ_REPORT.open(state.lastReport);
  }

  function statHtml(label, val, sub) {
    return '<div class="stat"><div class="label">' + label + '</div><div class="val">' + val + '</div>'
      + '<div class="label">' + sub + '</div></div>';
  }

  // 事件绑定
  $('qFeedback').addEventListener('click', function (e) {
    var btn = e.target;
    while (btn && btn !== this && !btn.classList.contains('vote-btn')) btn = btn.parentNode;
    if (!btn || btn === this || btn.disabled) return;
    var box = btn.parentNode;
    while (box && !box.classList.contains('vote-bar')) box = box.parentNode;
    if (box) sendVote(box, btn.dataset.vote);
  });
  $('startBtn').onclick = function () {
    if (savedProgress) resumeQuiz(savedProgress); else startQuiz();
  };
  $('submitBtn').onclick = submit;
  $('nextBtn').onclick = next;
  $('prevBtn').onclick = prev;
  $('paletteBtn').onclick = function () { $('paletteBox').classList.toggle('hidden'); };
  $('retryBtn').onclick = startQuiz;
  $('backBtn').onclick = renderStart;
  $('reportBtn').onclick = function () {
    if (state.lastReport && window.GO_QUIZ_REPORT) window.GO_QUIZ_REPORT.open(state.lastReport);
  };
  $('tipOkBtn').onclick = hideTip;
  $('tipModal').addEventListener('click', function (e) { if (e.target === this) hideTip(); });

  document.addEventListener('keydown', function (e) {
    if (!$('tipModal').classList.contains('hidden')) {
      if (e.key === 'Escape' || e.key === 'Enter') { hideTip(); e.preventDefault(); }
      return;
    }
    if (!$('viewQuiz').classList.contains('hidden')) {
      if (e.key >= '1' && e.key <= '4') {
        toggleOption(parseInt(e.key, 10) - 1);
      } else if (e.key === 'Enter') {
        if (state.answers[state.idx]) next(); else submit();
      } else if (e.key === 'ArrowRight') {
        if (state.answers[state.idx]) next();
      } else if (e.key === 'ArrowLeft') {
        prev();
      }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') saveProgress();
    else if (state.startTime) state.startTime = Date.now();
  });
  window.addEventListener('pagehide', saveProgress);

  renderStart();
})();
