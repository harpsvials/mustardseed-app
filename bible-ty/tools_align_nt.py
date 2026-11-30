#!/usr/bin/env python3
"""用和合本经文与丁道尔注释正文做逐句对齐，为新约各卷重建章级锚点。

思路：
1) 把和合本该书所有节文本去标点后建 8-gram 倒排（只保留候选节 <=4 的低歧义 gram）；
2) 逐段扫描，要求与同一节连续命中 >=2 个 8-gram（即 >=16 字连续重合），得到段落 → (章, 节)；
3) 用加权最长不降子序列（章号单调）剔除引用别处的误配；
4) 每章取首个可信命中段作为章锚点，锚点间距过小的丢弃。
"""
import json, re, os, glob, collections

HAN = re.compile(r'[\u4e00-\u9fff]')
N = 8
CHAIN = 2
AMB = 4

def norm(s):
    return ''.join(HAN.findall(s))

def load_verses(num):
    d = json.load(open(f'../bible/ckjv/{num:02d}.json', encoding='utf-8'))
    return [(int(ch), int(v), norm(d[ch][v]))
            for ch in sorted(d, key=int) for v in sorted(d[ch], key=int)]

def build_index(vs):
    inv = collections.defaultdict(set)
    for ch, v, t in vs:
        for i in range(len(t) - N + 1):
            inv[t[i:i + N]].add((ch, v))
    return inv

def align_paras(paras, inv):
    hits = []
    for i, p in enumerate(paras):
        t = norm(p)
        cur = collections.defaultdict(int)
        best = collections.defaultdict(int)
        for j in range(len(t) - N + 1):
            s = inv.get(t[j:j + N])
            s = s if (s and len(s) <= AMB) else set()
            for cv in s:
                cur[cv] += 1
                if cur[cv] > best[cv]:
                    best[cv] = cur[cv]
            for cv in list(cur):
                if cv not in s:
                    cur[cv] = 0
        if not best:
            continue
        (ch, v), c = max(best.items(), key=lambda kv: kv[1])
        if c >= CHAIN:
            hits.append((i, ch, v, c))
    return hits

def monotone(hits):
    """加权最长不降子序列：章号非降，得分=链长。"""
    if not hits:
        return []
    n = len(hits)
    score = [h[3] for h in hits]
    prev = [-1] * n
    for i in range(n):
        for j in range(i):
            if hits[j][1] <= hits[i][1] and score[j] + hits[i][3] > score[i]:
                score[i] = score[j] + hits[i][3]
                prev[i] = j
    k = max(range(n), key=lambda x: score[x])
    seq = []
    while k >= 0:
        seq.append(hits[k])
        k = prev[k]
    return seq[::-1]

def read_paras(path):
    return [x for x in open(path, encoding='utf-8').read().split('\n') if x.strip()]

def anchors_for(path, num, min_gap=0, frac=0.3, minlen=2):
    """返回 (锚点列表[(para_idx, ch, verse)], 段落数)。para_idx 与 build_ty2 的行索引一致。"""
    vs = load_verses(num)
    inv = build_index(vs)
    paras = read_paras(path)
    if min_gap == 0:
        total = max(int(k) for k in json.load(open(f'../bible/ckjv/{num:02d}.json')))
        min_gap = max(4, int(len(paras) / total * frac))
    hits = align_paras(paras, inv)
    seq = monotone(hits)
    first = {}
    for h in seq:
        if h[3] >= minlen:
            first.setdefault(h[1], h)
    chs = sorted(first)
    out = []
    for ch in chs:
        h = first[ch]
        out.append({'para': h[0], 'ch': ch, 'v': h[2], 'len': h[3]})
    # 去掉间距过小的伪章界
    kept = []
    for a in out:
        if kept and a['para'] - kept[-1]['para'] < min_gap:
            continue
        kept.append(a)
    return kept, len(paras), len(hits), len(seq)

if __name__ == '__main__':
    import sys
    tot = cov = 0
    for f in sorted(glob.glob('_raw2/*.txt')):
        b = os.path.basename(f)
        if not (b[:2].isdigit() and 40 <= int(b[:2]) <= 66):
            continue
        num = int(b[:2])
        a, np_, nh, ns = anchors_for(f, num)
        total = max(int(k) for k in json.load(open(f'../bible/ckjv/{num:02d}.json')))
        tot += total; cov += len(a)
        print(f'{num} {b[:26]:28s} paras={np_:4d} raw={nh:4d} mono={ns:4d} anchors={len(a):2d}/{total}')
    print(f'合计 {cov}/{tot} = {cov/tot:.0%}')
