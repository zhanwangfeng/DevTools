#!/usr/bin/env python3
"""抓取指定 B 站 UP 主某时间段的视频元数据与中文 AI 字幕。

用法:
    python3 fetch_bili.py --name "围棋思想家" --year 2026 --out-dir data/bilibili-go-2026
    python3 fetch_bili.py --mid 518286441 --start 2026-01-01 --end 2026-12-31 --out-dir data/xxx
    python3 fetch_bili.py --out-dir data/xxx --rebuild-only

依赖: B 站登录 Cookie（默认 /tmp/bili_decoded_cookies.json，可用 BILI_COOKIES_JSON 覆盖）。
阶段 A: 通过 x/space/wbi/arc/search 拉取时间段内视频列表 -> videos_<tag>_list.json
阶段 B: 逐条抓详情/字幕 -> videos_<tag>.jsonl（断点续传），并重建 CSV / 字幕 TXT
"""

import argparse
import csv
import datetime as dt
import hashlib
import http.cookiejar
import json
import os
import random
import re
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request

UA = ('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
MIXIN_TAB = [46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
             27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
             37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
             22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52]
RISK_CODES = {-352, -412, -509, -799, -1200, 412, 503, -403}
CTX = ssl._create_unverified_context()
TZ8 = dt.timezone(dt.timedelta(hours=8))


def load_cookies():
    path = os.environ.get('BILI_COOKIES_JSON', '/tmp/bili_decoded_cookies.json')
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    jar = http.cookiejar.CookieJar()
    for name, value in data.items():
        jar.set_cookie(http.cookiejar.Cookie(
            0, name, value, None, False, '.bilibili.com', True, True,
            '/', True, False, None, False, None, None, {}))
    return jar


JAR = load_cookies()
OPENER = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(JAR),
    urllib.request.HTTPSHandler(context=CTX),
)
OPENER.addheaders = [
    ('User-Agent', UA),
    ('Referer', 'https://www.bilibili.com/'),
    ('Accept', 'application/json, text/plain, */*'),
]
MIXIN_KEY = None


def request_json(url, referer=None):
    headers = {'Referer': referer} if referer else {}
    req = urllib.request.Request(url, headers=headers)
    with OPENER.open(req, timeout=25) as resp:
        return json.loads(resp.read().decode('utf-8'))


def refresh_mixin_key():
    global MIXIN_KEY
    nav = request_json('https://api.bilibili.com/x/web-interface/nav')
    w = nav['data']['wbi_img']
    raw = (w['img_url'].split('/')[-1].split('.')[0]
           + w['sub_url'].split('/')[-1].split('.')[0])
    MIXIN_KEY = ''.join(raw[i] for i in MIXIN_TAB)[:32]
    return MIXIN_KEY


def sign(params):
    if MIXIN_KEY is None:
        refresh_mixin_key()
    p = dict(params)
    p['wts'] = int(time.time())
    pairs = []
    for k, v in sorted(p.items()):
        v = ''.join(c for c in str(v) if c not in "!'()*")
        pairs.append(f'{urllib.parse.quote(str(k), safe="")}={urllib.parse.quote(v, safe="")}')
    p['w_rid'] = hashlib.md5(('&'.join(pairs) + MIXIN_KEY).encode()).hexdigest()
    return p


def wbi_get(path, params, referer=None):
    url = 'https://api.bilibili.com' + path + '?' + urllib.parse.urlencode(sign(params))
    return request_json(url, referer=referer)


def call_with_retry(fn, *args, **kwargs):
    delay = 2.0
    last_err = None
    for _ in range(5):
        try:
            r = fn(*args, **kwargs)
            code = r.get('code', 0)
            if code == 0:
                return r, None
            last_err = f'code={code} {r.get("message")}'
            if code not in RISK_CODES:
                return r, last_err
        except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError) as e:
            last_err = f'{type(e).__name__}: {e}'
        refresh_mixin_key()
        time.sleep(delay + random.uniform(0, 0.5))
        delay = min(delay * 2, 20)
    return None, last_err


def fetch_subtitle_json(url):
    delay = 2.0
    last_err = None
    for _ in range(4):
        try:
            req = urllib.request.Request(url, headers={'Referer': 'https://www.bilibili.com/'})
            with OPENER.open(req, timeout=25) as resp:
                return json.loads(resp.read().decode('utf-8')), None
        except (urllib.error.HTTPError, urllib.error.URLError, OSError, ValueError) as e:
            last_err = f'{type(e).__name__}: {e}'
            time.sleep(delay + random.uniform(0, 0.5))
            delay = min(delay * 2, 12)
    return None, last_err


def resolve_mid(name):
    r, err = call_with_retry(wbi_get, '/x/web-interface/search/type',
                             {'search_type': 'uploader', 'keyword': name})
    if err or not r or not r.get('data'):
        raise RuntimeError(f'解析 UP 主失败: {err}')
    results = (r['data'].get('result') or [])
    exact = [x for x in results if x.get('uname') == name]
    cands = exact or results
    if not cands:
        raise RuntimeError(f'未找到 UP 主: {name}')
    if len(cands) > 1 and not exact:
        print('候选 UP 主：', flush=True)
        for c in cands[:8]:
            print(f"  mid={c.get('mid')}  {c.get('uname')}", flush=True)
        raise RuntimeError('存在多个候选，请用 --mid 明确指定')
    c = cands[0]
    print(f"UP 主: {c.get('uname')} (mid={c.get('mid')})", flush=True)
    return c['mid']


def fetch_list(mid, start_ts, end_ts, list_file, pace=0.35):
    items = []
    pn = 1
    while True:
        r, err = call_with_retry(wbi_get, '/x/space/wbi/arc/search',
                                 {'mid': mid, 'pn': pn, 'ps': 30, 'order': 'pubdate',
                                  'platform': 'web'},
                                 referer=f'https://space.bilibili.com/{mid}/video')
        if err or not r or not r.get('data'):
            raise RuntimeError(f'拉取视频列表失败 pn={pn}: {err}')
        vlist = ((r['data'].get('list') or {}).get('vlist') or [])
        if not vlist:
            break
        stop = False
        for v in vlist:
            created = v.get('created') or 0
            if created < start_ts:
                stop = True
                continue
            if created <= end_ts:
                items.append(v)
        print(f'列表 pn={pn} 本页 {len(vlist)} 条，累计符合 {len(items)} 条', flush=True)
        if stop or len(vlist) < 30:
            break
        pn += 1
        time.sleep(pace)
    items.sort(key=lambda x: x.get('created') or 0)
    with open(list_file, 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=2)
    print(f'已写入 {list_file}（{len(items)} 条）', flush=True)
    return items


def pick_chinese_subtitle(subs):
    for lan in ('ai-zh', 'zh-CN', 'zh-Hans', 'zh'):
        for s in subs:
            if s.get('lan') == lan:
                return s
    return None


def format_duration(sec):
    sec = int(sec or 0)
    h, rem = divmod(sec, 3600)
    m, s = divmod(rem, 60)
    return f'{h:d}:{m:02d}:{s:02d}' if h else f'{m:02d}:{s:02d}'


def load_done(jsonl_file):
    done = {}
    if not os.path.exists(jsonl_file):
        return done
    with open(jsonl_file, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                done[rec['bvid']] = rec
            except json.JSONDecodeError:
                continue
    return done


def fetch_one(item, pace):
    bvid = item['bvid']
    rv, err = call_with_retry(wbi_get, '/x/web-interface/wbi/view', {'bvid': bvid},
                              referer=f'https://www.bilibili.com/video/{bvid}')
    if err or not rv or not rv.get('data'):
        return None, f'view: {err}'
    d = rv['data']
    cid = d.get('cid')
    duration = d.get('duration')
    stat = d.get('stat') or {}
    time.sleep(pace)

    rp, err = call_with_retry(wbi_get, '/x/player/wbi/v2',
                              {'bvid': bvid, 'cid': cid, 'qn': 0, 'fnval': 0, 'fnver': 0, 'fourk': 0},
                              referer=f'https://www.bilibili.com/video/{bvid}')
    if err or not rp or not rp.get('data'):
        return None, f'player: {err}'
    subs = ((rp['data'].get('subtitle') or {}).get('subtitles') or [])
    time.sleep(pace)

    zh = pick_chinese_subtitle(subs)
    lines = []
    subtitle_status = 'no_subtitle'
    if zh:
        url = zh['subtitle_url']
        if url.startswith('//'):
            url = 'https:' + url
        body, err = fetch_subtitle_json(url)
        if err or not body:
            return None, f'subtitle_fetch: {err}'
        lines = [{'from': l.get('from'), 'to': l.get('to'), 'content': (l.get('content') or '').strip()}
                 for l in (body.get('body') or [])]
        subtitle_status = 'ok' if lines else 'empty'
        if lines and duration and lines[-1].get('to', 0) > duration + 120:
            subtitle_status = 'timeline_mismatch'

    pubdate = d.get('pubdate') or item.get('created')
    publish_time = dt.datetime.fromtimestamp(pubdate, TZ8).strftime('%Y-%m-%d %H:%M:%S')
    plain_text = '\n'.join(l['content'] for l in lines if l['content'])
    meta = item.get('meta') or {}
    rec = {
        'bvid': bvid, 'aid': d.get('aid') or item.get('aid'), 'cid': cid,
        'title': d.get('title'), 'description': d.get('desc') or '',
        'pubdate': pubdate, 'publish_time': publish_time,
        'duration': duration, 'duration_str': format_duration(duration),
        'owner_mid': (d.get('owner') or {}).get('mid'),
        'owner_name': (d.get('owner') or {}).get('name'),
        'tname': d.get('tname'), 'pic': d.get('pic'),
        'url': f'https://www.bilibili.com/video/{bvid}',
        'stat': {k: stat.get(k) for k in ('view', 'danmaku', 'reply', 'favorite', 'coin', 'share', 'like', 'evaluation')},
        'season': {'season_id': d.get('season_id') or item.get('season_id'),
                   'season_title': meta.get('title'), 'ep_num': meta.get('ep_num')},
        'subtitle_languages': [s.get('lan') for s in subs],
        'subtitle_lan': zh.get('lan') if zh else None,
        'subtitle_status': subtitle_status,
        'subtitle_line_count': len(lines),
        'subtitle_char_count': len(plain_text),
        'subtitle_lines': lines,
        'subtitle_text': plain_text,
    }
    return rec, None


def rebuild_outputs(records, csv_file, txt_file):
    ordered = sorted(records.values(), key=lambda r: r['pubdate'])
    with open(csv_file, 'w', encoding='utf-8-sig', newline='') as f:
        fields = ['bvid', 'aid', 'cid', 'publish_time', 'pubdate', 'duration', 'duration_str',
                  'title', 'view', 'danmaku', 'reply', 'favorite', 'coin', 'share', 'like',
                  'subtitle_status', 'subtitle_line_count', 'subtitle_char_count',
                  'season_title', 'ep_num', 'description', 'url']
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in ordered:
            s = r['stat']
            w.writerow({
                'bvid': r['bvid'], 'aid': r['aid'], 'cid': r['cid'],
                'publish_time': r['publish_time'], 'pubdate': r['pubdate'],
                'duration': r['duration'], 'duration_str': r['duration_str'],
                'title': r['title'],
                **{k: s.get(k) for k in ('view', 'danmaku', 'reply', 'favorite', 'coin', 'share', 'like')},
                'subtitle_status': r['subtitle_status'],
                'subtitle_line_count': r['subtitle_line_count'],
                'subtitle_char_count': r['subtitle_char_count'],
                'season_title': r['season'].get('season_title'),
                'ep_num': r['season'].get('ep_num'),
                'description': r['description'], 'url': r['url'],
            })
    with open(txt_file, 'w', encoding='utf-8') as f:
        for i, r in enumerate(ordered, 1):
            f.write(f"===== [{i}] {r['publish_time']} | {r['duration_str']} | {r['title']} | {r['url']} =====\n")
            f.write(r['subtitle_text'] or '(无字幕)')
            f.write('\n\n')
    print(f'已输出 {csv_file} 与 {txt_file}（{len(ordered)} 条）', flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', help='UP 主名字（与 --mid 二选一）')
    ap.add_argument('--mid', type=int, help='UP 主 mid')
    ap.add_argument('--year', type=int, help='年份，等价于该年 1/1–12/31')
    ap.add_argument('--start', help='起始日期 YYYY-MM-DD')
    ap.add_argument('--end', help='结束日期 YYYY-MM-DD')
    ap.add_argument('--out-dir', required=True)
    ap.add_argument('--tag', help='输出文件标签，默认由时间段/年份生成')
    ap.add_argument('--rebuild-only', action='store_true')
    ap.add_argument('--pace', type=float, default=0.35)
    ap.add_argument('--max-videos', type=int, default=0)
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    start = args.start or (f'{args.year}-01-01' if args.year else None)
    end = args.end or (f'{args.year}-12-31' if args.year else None)
    if not start or not end:
        ap.error('需提供 --year 或 --start/--end')
    start_ts = int(dt.datetime.fromisoformat(start).replace(tzinfo=TZ8).timestamp())
    end_ts = int(dt.datetime.fromisoformat(end + ' 23:59:59').replace(tzinfo=TZ8).timestamp())
    tag = args.tag or (str(args.year) if args.year else re.sub(r'\D', '', start)[:6])
    list_file = os.path.join(args.out_dir, f'videos_{tag}_list.json')
    jsonl_file = os.path.join(args.out_dir, f'videos_{tag}.jsonl')
    csv_file = os.path.join(args.out_dir, f'videos_{tag}.csv')
    txt_file = os.path.join(args.out_dir, f'subtitles_{tag}.txt')
    err_file = os.path.join(args.out_dir, 'fetch_errors.jsonl')

    if args.rebuild_only:
        rebuild_outputs(load_done(jsonl_file), csv_file, txt_file)
        return

    mid = args.mid or resolve_mid(args.name)
    if not os.path.exists(list_file):
        fetch_list(mid, start_ts, end_ts, list_file, args.pace)
    with open(list_file, encoding='utf-8') as f:
        items = json.load(f)
    done = load_done(jsonl_file)
    todo = [it for it in items if it['bvid'] not in done]
    if args.max_videos:
        todo = todo[:args.max_videos]
    print(f'总计 {len(items)} 条，已完成 {len(done)} 条，待抓取 {len(todo)} 条', flush=True)

    pace = args.pace
    ok = fail = 0
    with open(jsonl_file, 'a', encoding='utf-8') as out, \
         open(err_file, 'a', encoding='utf-8') as errf:
        for idx, item in enumerate(todo, 1):
            rec, err = fetch_one(item, pace)
            if rec:
                out.write(json.dumps(rec, ensure_ascii=False) + '\n')
                out.flush()
                ok += 1
                pace = max(args.pace, pace - 0.02)
            else:
                fail += 1
                errf.write(json.dumps({'bvid': item['bvid'], 'title': item.get('title'), 'error': err},
                                      ensure_ascii=False) + '\n')
                errf.flush()
                pace = min(2.0, pace + 0.3)
                print(f'  失败 {item["bvid"]}: {err}', flush=True)
            if idx % 25 == 0 or idx == len(todo):
                print(f'进度 {idx}/{len(todo)} | 成功 {ok} 失败 {fail} | pace={pace:.2f}s', flush=True)
            time.sleep(pace)

    rebuild_outputs(load_done(jsonl_file), csv_file, txt_file)
    print(f'完成：新增成功 {ok}，失败 {fail}', flush=True)


if __name__ == '__main__':
    main()
