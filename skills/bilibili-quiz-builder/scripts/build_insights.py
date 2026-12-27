#!/usr/bin/env python3
"""从视频 JSONL 与题库 JS 生成 insights.js。

生成两个全局变量：
  window.GO_QUIZ_INSIGHTS    排序/统计表（排序类只保留前 3 行）
  window.GO_QUIZ_TERM_COUNTS 题库中所有「词」在标题/字幕多维度的真实计数
"""

import argparse
import ast
import collections
import datetime as dt
import json
import re


def parse_obj(v):
    if isinstance(v, str):
        try:
            return ast.literal_eval(v) if v.strip().startswith(('{', '[')) else None
        except (ValueError, SyntaxError):
            return None
    return v


def load_videos(jsonl_path):
    rows = []
    with open(jsonl_path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    for r in rows:
        r['_s'] = parse_obj(r.get('stat')) or {}
        s = parse_obj(r.get('season')) or {}
        r['_season'] = s.get('season_title') or '无合集'
        r['_lines'] = parse_obj(r.get('subtitle_lines')) or []
        r['_text'] = r.get('subtitle_text') or ''
        r['_hour'] = (r.get('publish_time') or '')[11:13]
        r['_minute'] = (r.get('publish_time') or '')[11:16]
        r['_month'] = (r.get('publish_time') or '')[5:7]
    return rows


def avg(vals):
    return str(round(sum(vals) / len(vals))) if vals else '0'


def build_tables(rows):
    T = {}

    def add(key, title, cols, data):
        T[key] = {'title': title, 'cols': cols, 'rows': [[str(x) for x in r] for r in data]}

    # 合集规模排行（前 3，无合集不计入并附注）
    col = collections.defaultdict(list)
    for r in rows:
        col[r['_season']].append(r)
    ranked = sorted(((k, v) for k, v in col.items() if k != '无合集'), key=lambda kv: -len(kv[1]))[:3]
    crows = [(k, len(v), avg([x['_s'].get('view', 0) for x in v])) for k, v in ranked]
    if '无合集' in col:
        v = col['无合集']
        crows.append(('无合集（不计入排名）', len(v), avg([x['_s'].get('view', 0) for x in v])))
    add('collections', '合集规模排行（前 3）', ['合集', '条数', '平均播放'], crows)

    # 月份 / 小时档 / 星期：按发布条数取前 3
    for key, title, bucket, label_fn in [
        ('months', '发布条数最多的月份（前 3）', lambda r: r['_month'], lambda m: str(int(m)) + ' 月'),
        ('hours', '发布条数最多的小时档（前 3）', lambda r: r['_hour'], lambda h: h + ' 点档'),
    ]:
        g = collections.defaultdict(list)
        for r in rows:
            g[bucket(r)].append(r)
        top = sorted(g.items(), key=lambda kv: -len(kv[1]))[:3]
        if key == 'months':
            add(key, title, ['月份', '发布条数', '平均播放', '平均点赞'],
                [(label_fn(k), len(v), avg([x['_s'].get('view', 0) for x in v]),
                  avg([x['_s'].get('like', 0) for x in v])) for k, v in top])
        else:
            add(key, title, ['时段', '发布条数', '占全年', '平均播放'],
                [(label_fn(k), len(v), f'{len(v) / len(rows) * 100:.1f}%',
                  avg([x['_s'].get('view', 0) for x in v])) for k, v in top])

    wd = collections.defaultdict(list)
    for r in rows:
        try:
            d = dt.date.fromisoformat((r.get('publish_time') or '')[:10]).weekday()
        except ValueError:
            continue
        wd[d].append(r)
    add('weekdays', '发布条数最多的星期（前 3）', ['星期', '发布条数', '平均播放'],
        [('周' + '一二三四五六日'[d], len(wd[d]), avg([x['_s'].get('view', 0) for x in wd[d]]))
         for d in sorted(wd, key=lambda d: -len(wd[d]))[:3]])

    # 发布日期规律
    dates = [(r.get('publish_time') or '')[:10] for r in rows if r.get('publish_time')]
    sd = sorted(set(dates))
    dc = collections.Counter(dates)
    maxrun = cur = 1
    for a, b in zip(sd, sd[1:]):
        try:
            cur = cur + 1 if (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days == 1 else 1
        except ValueError:
            cur = 1
        maxrun = max(maxrun, cur)
    add('daily', '发布日期规律', ['项目', '数值'], [
        ('更新日数', f'{len(sd)} 天'),
        ('单日发 1 条', f'{sum(1 for v in dc.values() if v == 1)} 天'),
        ('单日发 2 条', f'{sum(1 for v in dc.values() if v == 2)} 天'),
        ('单日发 3 条', f'{sum(1 for v in dc.values() if v == 3)} 天'),
        ('最长连续更新', f'{maxrun} 天'),
        ('最早发布时刻', min((r['publish_time'][11:19] for r in rows if r.get('publish_time')), default='')),
        ('最晚发布时刻', max((r['publish_time'][11:19] for r in rows if r.get('publish_time')), default='')),
    ])

    mc = collections.Counter(r['_minute'] for r in rows if r['_minute'])
    add('minutes', '高频发布分钟 Top 3', ['分钟', '发布条数'], mc.most_common(3))

    # 各指标榜单 Top 3
    for k, label in [('view', '播放量'), ('like', '点赞数'), ('coin', '投币数'),
                     ('favorite', '收藏数'), ('reply', '评论数'), ('share', '转发数'), ('danmaku', '弹幕数')]:
        top = sorted(rows, key=lambda r: -(r['_s'].get(k) or 0))[:3]
        add('top_' + k, label + '排行榜 Top 3', ['排名', '视频', label],
            [(i + 1, r['title'], r['_s'].get(k, 0)) for i, r in enumerate(top)])
    for key, label, fn in [
        ('top_duration', '视频时长 Top 3', lambda r: int(r.get('duration') or 0)),
        ('top_sub_lines', '字幕行数 Top 3', lambda r: int(r.get('subtitle_line_count') or 0)),
        ('top_sub_chars', '字幕字数 Top 3', lambda r: int(r.get('subtitle_char_count') or 0)),
        ('top_title_len', '标题字数 Top 3', lambda r: len(r.get('title') or '')),
    ]:
        top = sorted(rows, key=lambda r: -fn(r))[:3]
        add(key, label, ['排名', '视频', '数值'], [(i + 1, r['title'], fn(r)) for i, r in enumerate(top)])

    # 字幕整行高频台词
    lc = collections.Counter()
    for r in rows:
        for ln in r['_lines']:
            c = (ln.get('content') or '').strip()
            if c:
                lc[c] += 1
    add('subtitle_lines_phrases', '高频整行台词 Top 3', ['台词', '出现行数'], lc.most_common(3))

    # 时段—合集分布（前 3 时段，每时段列前 3 合集）
    slots = [('9—12 点档', lambda h: h in ('09', '10', '11', '12')),
             ('13—15 点档', lambda h: h in ('13', '14', '15')),
             ('16—19 点档', lambda h: h in ('16', '17', '18', '19')),
             ('20—21 点档', lambda h: h in ('20', '21')),
             ('22—23 点档', lambda h: h in ('22', '23'))]
    hc = []
    for name, fn in slots:
        sub = [r for r in rows if fn(r['_hour'])]
        if not sub:
            continue
        cc = collections.Counter(r['_season'] for r in sub)
        hc.append((name, f'{len(sub)} 条', '、'.join(f'{k} {v}' for k, v in cc.most_common(3))))
    add('hour_collections', '主要时段合集分布（前 3）', ['时段', '条数', '主要合集'], hc[:3])

    # 字幕覆盖
    cov = collections.Counter(r.get('subtitle_status') for r in rows)
    add('subtitle_coverage', '字幕覆盖情况', ['项目', '视频条数'],
        [('字幕状态正常', cov.get('ok', 0)), ('无字幕', cov.get('no_subtitle', 0))])
    return T


def build_term_counts(rows, js_files):
    text = '\n'.join(open(p, encoding='utf-8').read() for p in js_files)
    terms = set(re.findall(r'「([^」]+)」', text))
    terms = {t for t in terms if 0 < len(t) <= 20}
    titles = [r.get('title') or '' for r in rows]
    texts = [r['_text'] for r in rows]
    full = '\n'.join(texts)
    lines = collections.Counter()
    for r in rows:
        for ln in r['_lines']:
            c = (ln.get('content') or '').strip()
            if c:
                lines[c] += 1
    return {
        'title': {t: sum(x.count(t) for x in titles) for t in terms},
        'titleVideos': {t: sum(1 for x in titles if t in x) for t in terms},
        'sub': {t: full.count(t) for t in terms},
        'line': {t: lines.get(t, 0) for t in terms},
        'subVideos': {t: sum(1 for x in texts if t in x) for t in terms},
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--jsonl', required=True)
    ap.add_argument('--js', nargs='+', required=True, help='题库 JS 文件，用于提取题干词条')
    ap.add_argument('--out', required=True, help='输出 insights.js 路径')
    args = ap.parse_args()

    rows = load_videos(args.jsonl)
    T = build_tables(rows)
    # 动态补充：字幕高频词、标题关键词、首句（按实际数据取前 3）
    full = '\n'.join(r['_text'] for r in rows)
    cands = set(re.findall(r'「([^」]+)」', '\n'.join(open(p, encoding='utf-8').read() for p in args.js)))
    kw = sorted(((c, full.count(c)) for c in cands if len(c) >= 2 and full.count(c) >= 20), key=lambda x: -x[1])[:3]
    T['subtitle_keywords'] = {'title': '字幕高频词／口播 Top 3', 'cols': ['词／短语', '出现次数'],
                              'rows': [[k, str(v)] for k, v in kw]}
    titles = '\n'.join(r.get('title') or '' for r in rows)
    tkw = sorted(((c, titles.count(c)) for c in cands if len(c) >= 2 and titles.count(c) >= 5), key=lambda x: -x[1])[:3]
    T['title_keywords'] = {'title': '标题关键词出现次数 Top 3', 'cols': ['关键词', '出现标题数'],
                           'rows': [[k, str(v)] for k, v in tkw]}
    op = collections.Counter()
    for r in rows:
        if r['_lines']:
            op[(r['_lines'][0].get('content') or '').strip()] += 1
    T['opening'] = {'title': '视频首句字幕 Top 3', 'cols': ['首句', '视频条数'],
                    'rows': [[k or '(空)', str(v)] for k, v in op.most_common(3)]}
    T['series_opening'] = {'title': '开场级别分布（前 3）', 'cols': ['级别', '条数'], 'rows': []}

    term_counts = build_term_counts(rows, args.js)
    with open(args.out, 'w', encoding='utf-8') as f:
        f.write('window.GO_QUIZ_INSIGHTS = ' + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('window.GO_QUIZ_TERM_COUNTS = ' + json.dumps(term_counts, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(f'已生成 {args.out}：{len(T)} 张统计表，{len(term_counts["title"])} 个词条', flush=True)


if __name__ == '__main__':
    main()
