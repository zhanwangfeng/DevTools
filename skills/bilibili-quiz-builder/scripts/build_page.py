#!/usr/bin/env python3
"""从模板与数据一键生成 B 站 UP 主趣味问答网页目录。

用法:
    python3 build_page.py --out-dir games/go_quiz --up-name "围棋思想家" --year 2026 \
        --data-dir data/bilibili-go-2026 --js questions.js questions_1000.js \
        --hero-img annual-report.jpg
"""

import argparse
import datetime as dt
import json
import os
import re
import shutil
import sys

SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(SKILL_DIR, 'assets')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_insights import load_videos, build_tables  # noqa: E402


def fmt_wan(n, unit=''):
    n = int(n or 0)
    return f'{n / 10000:.1f} 万{unit}' if n >= 10000 else f'{n:,}{unit}'


def hero_stats(rows):
    total = len(rows)
    dur = sum(int(r.get('duration') or 0) for r in rows)
    lines = sum(int(r.get('subtitle_line_count') or 0) for r in rows)
    chars = sum(int(r.get('subtitle_char_count') or 0) for r in rows)
    s = lambda k: sum(int((r.get('stat') or {}).get(k) or 0) for r in rows)
    items = [
        (f'{total:,}', '条视频'),
        (f'{dur / 3600:.1f} 小时', '累计时长'),
        (fmt_wan(chars, '字'), '字幕字数'),
        (fmt_wan(lines, '行'), '字幕行数'),
        (fmt_wan(s('view')), '总播放'),
        (f'{s("like"):,}', '总获赞'),
        (f'{s("coin"):,}', '总投币'),
        (f'{s("favorite"):,}', '总收藏'),
    ]
    return '\n        '.join(
        f'<div class="hero-stat"><div class="v">{v}</div><div class="k">{k}</div></div>'
        for v, k in items)


def next_version(out_dir):
    p = os.path.join(out_dir, 'index.html')
    if not os.path.exists(p):
        return '1.0'
    m = re.search(r'v(\d+)\.(\d+)\s*·', open(p, encoding='utf-8').read())
    if not m:
        return '1.0'
    major, minor = int(m.group(1)), int(m.group(2))
    # 取所有脚本 query 的最大版本
    vers = re.findall(r'\?v=(\d+)\.(\d+)', open(p, encoding='utf-8').read())
    for a, b in vers:
        if (int(a), int(b)) > (major, minor):
            major, minor = int(a), int(b)
    return f'{major}.{minor + 1}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out-dir', required=True)
    ap.add_argument('--up-name', required=True)
    ap.add_argument('--year', required=True)
    ap.add_argument('--data-dir', required=True)
    ap.add_argument('--tag', help='数据文件标签，默认 --year')
    ap.add_argument('--js', nargs='+', required=True, help='题库 JS 文件')
    ap.add_argument('--hero-img', help='头图文件路径（复制到输出目录）')
    ap.add_argument('--site-name', default='codejson.cn')
    ap.add_argument('--intro', help='首页简介，默认自动生成')
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    tag = args.tag or str(args.year)
    jsonl = os.path.join(args.data_dir, f'videos_{tag}.jsonl')
    rows = load_videos(jsonl)
    if not rows:
        raise RuntimeError(f'无视频数据: {jsonl}')

    # 生成 insights.js
    import build_insights
    term_counts = build_insights.build_term_counts(rows, args.js)
    tables = build_tables(rows)
    full = '\n'.join(r['_text'] for r in rows)
    cands = set(re.findall(r'「([^」]+)」', '\n'.join(open(p, encoding='utf-8').read() for p in args.js)))
    kw = sorted(((c, full.count(c)) for c in cands if len(c) >= 2 and full.count(c) >= 20), key=lambda x: -x[1])[:3]
    tables['subtitle_keywords'] = {'title': '字幕高频词／口播 Top 3', 'cols': ['词／短语', '出现次数'],
                                   'rows': [[k, str(v)] for k, v in kw]}
    titles = '\n'.join(r.get('title') or '' for r in rows)
    tkw = sorted(((c, titles.count(c)) for c in cands if len(c) >= 2 and titles.count(c) >= 5), key=lambda x: -x[1])[:3]
    tables['title_keywords'] = {'title': '标题关键词出现次数 Top 3', 'cols': ['关键词', '出现标题数'],
                                'rows': [[k, str(v)] for k, v in tkw]}
    opc = __import__('collections').Counter()
    for r in rows:
        if r['_lines']:
            opc[(r['_lines'][0].get('content') or '').strip()] += 1
    tables['opening'] = {'title': '视频首句字幕 Top 3', 'cols': ['首句', '视频条数'],
                         'rows': [[k or '(空)', str(v)] for k, v in opc.most_common(3)]}
    tables['series_opening'] = {'title': '开场级别分布（前 3）', 'cols': ['级别', '条数'], 'rows': []}
    js_dir = os.path.join(args.out_dir, 'assets', 'js')
    tex_dir = os.path.join(args.out_dir, 'assets', 'texture')
    css_dir = os.path.join(args.out_dir, 'css')
    api_dir = os.path.join(args.out_dir, 'api')
    for d in (js_dir, tex_dir, css_dir, api_dir, os.path.join(args.out_dir, 'storage')):
        os.makedirs(d, exist_ok=True)

    with open(os.path.join(js_dir, 'insights.js'), 'w', encoding='utf-8') as f:
        f.write('window.GO_QUIZ_INSIGHTS = ' + json.dumps(tables, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('window.GO_QUIZ_TERM_COUNTS = ' + json.dumps(term_counts, ensure_ascii=False, separators=(',', ':')) + ';\n')

    # 复制题库与通用前端到新目录结构
    for p in args.js:
        shutil.copy2(p, os.path.join(js_dir, os.path.basename(p)))
    shutil.copy2(os.path.join(ASSETS, 'css', 'style.css'), os.path.join(css_dir, 'style.css'))
    shutil.copy2(os.path.join(ASSETS, 'api', 'feedback.php'), os.path.join(api_dir, 'feedback.php'))

    hero_name = 'hero.jpg'
    if args.hero_img:
        hero_name = os.path.basename(args.hero_img).split('?')[0]
        shutil.copy2(args.hero_img, os.path.join(tex_dir, hero_name))

    # 渲染 index.html / assets/js/quiz.js
    ver = next_version(args.out_dir)
    intro = args.intro or (
        f'统计了 UP 主「{args.up_name}」{args.year} 年发布的 {len(rows)} 条视频与全部字幕，'
        f'把其中的趣味规律整理成知识问答：说得最多的口头禅、一般几点发视频、哪一期最受欢迎……'
        f'每次随机抽 20 题，单选 / 双选 / 三选标注清晰；提交后显示统计依据和相关视频链接。')
    script_names = [os.path.basename(p) for p in args.js] + ['insights.js', 'quiz.js']
    script_tags = '\n'.join(f'<script src="assets/js/{n}?v={ver}"></script>' for n in script_names)
    repl = {
        '{{UP_NAME}}': args.up_name,
        '{{YEAR}}': str(args.year),
        '{{SITE_NAME}}': args.site_name,
        '{{VERSION}}': ver,
        '{{SCRIPT_TAGS}}': script_tags,
        '{{HERO_IMG}}': hero_name,
        '{{HERO_ALT}}': f'{args.up_name} {args.year} 年 B站年度报告',
        '{{INTRO}}': intro,
        '{{HERO_STATS}}': hero_stats(rows),
        '{{TOTAL_VIDEOS}}': str(len(rows)),
    }
    for src, dst in [('index.html', os.path.join(args.out_dir, 'index.html')),
                     ('js/quiz.js', os.path.join(js_dir, 'quiz.js'))]:
        txt = open(os.path.join(ASSETS, src), encoding='utf-8').read()
        for k, v in repl.items():
            txt = txt.replace(k, v)
        with open(dst, 'w', encoding='utf-8') as f:
            f.write(txt)

    print(f'已生成网页目录 {args.out_dir}（v{ver}，{len(rows)} 条视频，{len(tables)} 张统计表）', flush=True)


if __name__ == '__main__':
    main()
