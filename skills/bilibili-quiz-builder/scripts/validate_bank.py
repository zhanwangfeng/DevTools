#!/usr/bin/env python3
"""题库质量校验：重复题、定性选项混入精确数字、字段合法性。

用法:
    python3 validate_bank.py --js questions.js questions_1000.js [--jsonl videos.jsonl]
"""

import argparse
import collections
import json
import re
import subprocess
import tempfile
import os

DUMP_JS = r"""
global.window = {};
%s
const all = (window.GO_QUIZ_BANK_1000 || []).concat(
  (window.GO_QUIZ_QUESTIONS || []).map((q, i) => Object.assign({}, q, {id: q.runtimeId || (1001 + i)}))
);
process.stdout.write(JSON.stringify(all));
"""

NUM = re.compile(r'\d+\s*(条|次|字|倍|小时|天|分钟|秒|枚|个)')
QUAL = re.compile(r'一半|一小半|一大半|好几遍|差不多|刚好|完全|几乎|极少数|大部分|一小部分|'
                  r'不到一小时|好几个月|几天|全部|看不完|能看完|只占|约一半|约三成|约九成')
BRACKET_NUM = re.compile(r'[（(]\s*\d+')


def load_bank(js_files):
    requires = '\n'.join(f'require({json.dumps(os.path.abspath(p))});' for p in js_files)
    out = subprocess.check_output(['node', '-e', DUMP_JS % requires], text=True)
    return json.loads(out)


def norm_text(s):
    s = re.sub(r'[（(【][^（(【）)】]+[）)】]\s*$', '', str(s or ''))
    return re.sub(r'[\s，。？！：「」『』《》()（）【】、,?.!]', '', s)


def opt_sig(q):
    return '|'.join(sorted(q.get('options') or [])) + '##' + ','.join(str(x) for x in sorted(q.get('answer') or []))


def find_dups(bank):
    by_title = collections.defaultdict(list)
    by_opt = collections.defaultdict(list)
    for q in bank:
        by_title[norm_text(q.get('question'))].append(q['id'])
        by_opt[opt_sig(q)].append(q['id'])
    return {k: v for k, v in by_title.items() if len(v) > 1}, \
           {k: v for k, v in by_opt.items() if len(v) > 1}


def find_leaks(bank):
    leaks = []
    for q in bank:
        opts = q.get('options') or []
        if len(opts) < 3:
            continue
        nums = [i for i, o in enumerate(opts) if NUM.search(o)]
        quals = [i for i, o in enumerate(opts) if QUAL.search(o) and not NUM.search(o)]
        if len(nums) == 1 and len(quals) >= 2 and nums[0] in (q.get('answer') or []):
            leaks.append((q['id'], q['question'], opts[nums[0]]))
        bnums = [i for i, o in enumerate(opts) if BRACKET_NUM.search(o)]
        if len(bnums) == 1 and len(opts) > 2 and bnums[0] in (q.get('answer') or []):
            leaks.append((q['id'], q['question'], opts[bnums[0]]))
    return leaks


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--js', nargs='+', required=True)
    ap.add_argument('--jsonl')
    args = ap.parse_args()

    bank = load_bank(args.js)
    ids = collections.Counter(q['id'] for q in bank)
    bad_ids = [k for k, v in ids.items() if v > 1]
    print(f'题目总数 {len(bank)}，重复 ID {len(bad_ids)} {bad_ids[:10]}')

    dups_t, dups_o = find_dups(bank)
    print(f'同题干重复簇 {len(dups_t)}，涉及 {sum(len(v) for v in dups_t.values())} 题')
    for k, v in list(dups_t.items())[:15]:
        print(f'  题干重复 {v}: {k[:60]}')
    print(f'同选项+答案重复簇 {len(dups_o)}，涉及 {sum(len(v) for v in dups_o.values())} 题')
    for k, v in list(dups_o.items())[:15]:
        print(f'  选项重复 {v}: {k[:60]}')

    leaks = find_leaks(bank)
    print(f'疑似精确数字泄题 {len(leaks)} 题')
    for qid, q, opt in leaks:
        print(f'  #{qid} {q[:50]} -> {opt}')

    invalid = [q['id'] for q in bank
               if not q.get('question') or not q.get('options') or len(q['options']) < 2
               or not q.get('answer') or any(i < 0 or i >= len(q['options']) for i in q['answer'])]
    print(f'字段非法 {len(invalid)} 题 {invalid[:10]}')

    if args.jsonl:
        bvids = set()
        with open(args.jsonl, encoding='utf-8') as f:
            for line in f:
                if line.strip():
                    bvids.add(json.loads(line)['bvid'])
        missing = set()
        for q in bank:
            s = q.get('source') or {}
            if s.get('bvid') and s['bvid'] not in bvids:
                missing.add(s['bvid'])
        print(f'关联视频 bvid 不在 JSONL 中: {len(missing)} {sorted(missing)[:10]}')


if __name__ == '__main__':
    main()
