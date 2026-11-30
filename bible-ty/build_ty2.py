#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""丁道尔注释 v2：章锚点重建 + 按章切块，输出 dist-ty2。"""
import os, re, json, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tools_align_nt as ALIGN

NT_NUM = {'马太福音':40,'马可福音':41,'路加福音':42,'约翰福音':43,'使徒行传':44,'罗马书':45,
 '哥林多前书':46,'哥林多后书':47,'加拉太书':48,'以弗所书':49,'腓立比书':50,'歌罗西书':51,
 '帖撒罗尼迦前书':52,'帖撒罗尼迦后书':53,'提摩太前书':54,'提摩太后书':55,'提多书':56,
 '腓利门书':57,'希伯来书':58,'雅各书':59,'彼得前书':60,'彼得后书':61,'约翰一书':62,
 '约翰二书':63,'约翰三书':64,'犹大书':65,'启示录':66}

BASE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(BASE, '_raw2')
OUT = os.path.join(BASE, 'dist-ty2')

MAP = {
 '01创世记': ('创世记', ['创世纪']), '02出埃及记': ('出埃及记', []), '03利未记': ('利未记', []),
 '04民数记': ('民数记', []), '05申命记': ('申命记', []), '06约书亚记': ('约书亚记', []),
 '07士师记': ('士师记', []), '08路得记': ('路得记', []), '09撒母耳记上': ('撒母耳记上', []),
 '10撒母耳记下': ('撒母耳记下', []), '11列王记上': ('列王纪上', []), '12列王记下': ('列王纪下', []),
 '13历代之上': ('历代志上', []), '14历代之下': ('历代志下', []), '15以斯拉记': ('以斯拉记', []),
 '16尼希米记': ('尼希米记', []), '17以斯帖记': ('以斯帖记', []), '18约伯记': ('约伯记', []),
 '19诗篇': ('诗篇', []), '20箴言': ('箴言', []), '21传道书': ('传道书', []), '22雅歌': ('雅歌', []),
 '23以赛亚书': ('以赛亚书', []), '24+25耶利米书 耶利米哀歌': ('耶利米书', ['耶利米哀歌']),
 '26以西结书': ('以西结书', []), '27但以理书': ('但以理书', []), '28何西阿书': ('何西阿书', []),
 '29+30约珥书 阿摩司书': ('约珥书', ['阿摩司书']),
 '31+32+33 俄巴底亚书 约拿书 弥迦书': ('俄巴底亚书', ['约拿书', '弥迦书']),
 '34+36 那鸿书 西番雅书': ('那鸿书', ['西番雅书']), '35丁哈巴谷书': ('哈巴谷书', []),
 '37+38+39哈该书 撒迦利亚书 玛拉基书': ('哈该书', ['撒迦利亚书', '玛拉基书']),
 '40《丁道尔新约圣经注释-马太福音》': ('马太福音', []), '41《丁道尔新约圣经注释-马可福音》': ('马可福音', []),
 '42《丁道尔新约圣经注释-路加福音》': ('路加福音', []), '43《丁道尔新约圣经注释-约翰福音》': ('约翰福音', []),
 '44《丁道尔新约圣经注释-使徒行传》': ('使徒行传', []), '45《丁道尔新约圣经注释-罗马书》': ('罗马书', []),
 '46《丁道尔新约圣经注释-哥林多前书》': ('哥林多前书', []), '47《丁道尔新约圣经注释-哥林多后书》': ('哥林多后书', []),
 '48《丁道尔新约圣经注释-加拉太书》': ('加拉太书', []), '49《丁道尔新约圣经注释-以弗所书》': ('以弗所书', []),
 '50《丁道尔新约圣经注释-腓利比书》': ('腓立比书', []),
 '51+57《丁道尔新约圣经注释-歌罗西书-腓利门书》': ('歌罗西书', ['腓利门书']),
 '52+53《丁道尔新约圣经注释-帖撒罗尼迦前后书》': ('帖撒罗尼迦前书', ['帖撒罗尼迦后书']),
 '54+55+56《丁道尔新约圣经注释-教牧书信》': ('提摩太前书', ['提摩太后书', '提多书']),
 '58《丁道尔新约圣经注释-希伯来书》': ('希伯来书', []), '59《丁道尔新约圣经注释-雅各书》': ('雅各书', []),
 '60《丁道尔新约圣经注释-彼得前书》': ('彼得前书', []), '61+65丁道尔--彼后-犹大': ('彼得后书', ['犹大书']),
 '62+63+64丁道尔-约翰书信': ('约翰一书', ['约翰二书', '约翰三书']), '66丁道尔-启示录': ('启示录', []),
}

CHAPN = {'创世记':50,'出埃及记':40,'利未记':27,'民数记':36,'申命记':34,'约书亚记':24,'士师记':21,'路得记':4,
 '撒母耳记上':31,'撒母耳记下':24,'列王纪上':22,'列王纪下':25,'历代志上':29,'历代志下':36,'以斯拉记':10,
 '尼希米记':13,'以斯帖记':10,'约伯记':42,'诗篇':150,'箴言':31,'传道书':12,'雅歌':8,'以赛亚书':66,
 '耶利米书':52,'耶利米哀歌':5,'以西结书':48,'但以理书':12,'何西阿书':14,'约珥书':3,'阿摩司书':9,
 '俄巴底亚书':1,'约拿书':4,'弥迦书':7,'那鸿书':3,'哈巴谷书':3,'西番雅书':3,'哈该书':2,'撒迦利亚书':14,
 '玛拉基书':4,'马太福音':28,'马可福音':16,'路加福音':24,'约翰福音':21,'使徒行传':28,'罗马书':16,
 '哥林多前书':16,'哥林多后书':13,'加拉太书':6,'以弗所书':6,'腓立比书':4,'歌罗西书':4,'帖撒罗尼迦前书':5,
 '帖撒罗尼迦后书':3,'提摩太前书':6,'提摩太后书':4,'提多书':3,'腓利门书':1,'希伯来书':13,'雅各书':5,
 '彼得前书':5,'彼得后书':3,'约翰一书':5,'约翰二书':1,'约翰三书':1,'犹大书':1,'启示录':22}

CN = '零一二三四五六七八九'
def cn2int(t):
    t = (t or '').strip()
    if not t: return 0
    if t.isdigit(): return int(t)
    if '百' in t:
        a = t.split('百')[0]
        return (cn2int(a) if a else 1) * 100
    if t == '十': return 10
    if '十' in t:
        a, b = t.split('十', 1)
        fa = CN.index(a) if a in CN else 1
        fb = CN.index(b) if (b and b in CN) else 0
        return fa * 10 + fb
    return CN.index(t) if t in CN else 0

RNG = re.compile(r'[（(]\s*([一二三四五六七八九十百\d]{1,3})\s*[:：]?\s*(\d{1,3})\s*'
                 r'(?:[～~\-—至到]\s*([一二三四五六七八九十百\d]{1,3})?\s*(\d{1,3})?)?\s*[)）]')
DICH = re.compile(r'^第\s*([一二三四五六七八九十百\d]{1,3})\s*[章篇]')
VERSE = re.compile(r'^(\d{1,3})\s*(?:[-～~—]\s*(\d{1,3}))?\s*[.．]\s*')

def anchors(paras):
    """返回 [(idx, ch)]，已过滤目录、已做最长递增链筛选。"""
    cand, sections = [], []
    for i, s in enumerate(paras):
        if len(s) > 110 or re.search(r'\.{3,}', s):
            continue
        m = DICH.match(s)
        ch = cn2int(m.group(1)) if m else 0
        if not ch:
            m = RNG.search(s)
            if m:
                ch = cn2int(m.group(1))
        if 1 <= ch <= 180:
            cand.append((i, ch))
            sections.append((i, s))
    if not cand:
        return [], sections
    # 最长严格递增子序列（按 ch 递增、位置递增）
    import bisect
    tails, tails_idx, prev = [], [], [-1] * len(cand)
    for k, (i, ch) in enumerate(cand):
        p = bisect.bisect_left(tails, ch)
        if p == len(tails):
            tails.append(ch); tails_idx.append(k)
        else:
            tails[p] = ch; tails_idx[p] = k
        prev[k] = tails_idx[p - 1] if p > 0 else -1
    chain, k = [], tails_idx[-1]
    while k != -1:
        chain.append(cand[k]); k = prev[k]
    chain.reverse()
    # 连续密集（相邻条目间几乎无正文）的锚点视为大纲/结构表：连续 >=4 才剔
    dense = [False] * len(chain)
    for k in range(1, len(chain)):
        gap = sum(len(paras[t]) for t in range(chain[k - 1][0], chain[k][0]))
        dense[k] = gap < 60
    drop = set()
    k = 0
    while k < len(dense):
        if dense[k]:
            j = k
            while j < len(dense) and dense[j]:
                j += 1
            if j - k >= 4:
                drop.update(range(k, j))
            k = j
        else:
            k += 1
    if drop and len(drop) < len(chain) * 0.7:
        chain = [c for n, c in enumerate(chain) if n not in drop]
    return chain, sections

def fill_gaps(paras, chain, limit):
    """只在节号强回退处补插章界：v==1 或 v<=3 且前值>=10；数量对不上缺口就不猜。"""
    out = [(i, ch) for i, ch in chain if 1 <= ch <= limit]
    extra = []
    for n in range(len(chain) - 1):
        i1, c1 = chain[n]
        i2, c2 = chain[n + 1]
        gap = c2 - c1 - 1
        if gap <= 0 or c2 > limit:
            continue
        seg = paras[i1 + 1:i2]
        cuts, prev = [], None
        for j, st in enumerate(seg):
            m = VERSE.match(st)
            if not m:
                continue
            v = int(m.group(1))
            if prev is not None and (v == 1 or (v <= 3 and prev >= 10)):
                if not cuts or (i1 + 1 + j) - cuts[-1] > 3:
                    cuts.append(i1 + 1 + j)
            prev = v if prev is None else max(prev, v)
        if len(cuts) >= gap:
            for k in range(gap):
                extra.append((cuts[k], c1 + 1 + k))
    return sorted(out + extra)

def build_file(path, name, aliases, part, order):
    paras = [x for x in open(path, encoding='utf-8').read().split('\n') if x.strip()]
    limit = CHAPN.get(name, 180)
    chain, sections = anchors(paras)
    marks = [(i, ch) for i, ch in chain if 1 <= ch <= limit]
    # 新约：以和合本经文逐句对齐的结果为主序列（比标题锚点可靠），对齐失败才用标题锚点
    nt_num = NT_NUM.get(name)
    if nt_num:
        try:
            al, _, _, _ = ALIGN.anchors_for(path, nt_num)
            al_marks = [(a['para'], a['ch']) for a in al if 1 <= a['ch'] <= limit]
            if len(al_marks) >= 2:
                marks = al_marks  # 纯对齐序列：实测覆盖率最高，混入标题锚点会打乱单调链
        except Exception as e:
            print('  align-fail', name, e)
    # 合并后按位置排序，用最长严格递增子序列挑出可信章序列（避免冲突锚点相互压制）
    seqm = [(idx, ch) for idx, ch in sorted(marks, key=lambda z: z[0]) if ch]
    if seqm:
        import bisect as _bs
        tails, tidx, prev = [], [], [-1] * len(seqm)
        for k, (idx, ch) in enumerate(seqm):
            p2 = _bs.bisect_left(tails, ch)
            if p2 == len(tails):
                tails.append(ch); tidx.append(k)
            else:
                tails[p2] = ch; tidx[p2] = k
            prev[k] = tidx[p2 - 1] if p2 > 0 else -1
        keep, k = [], tidx[-1]
        while k != -1:
            keep.append(seqm[k]); k = prev[k]
        keep.reverse()
    else:
        keep = []
    starts = {}
    for idx, ch in keep:
        starts.setdefault(ch, idx)
    if len(starts) < 3 or len(starts) / max(limit, 1) < 0.35:
        starts = {}                     # 锚点不足：整卷退为卷级（ch=0），不硬标章
    bounds = []
    if not starts:
        bounds = [(0, 0)]
    else:
        if min(starts.values()) > 0:
            bounds.append((0, 0))
        bounds += sorted(((ch, idx) for ch, idx in starts.items()), key=lambda z: z[1])
    chunks = []
    for bi, (ch, st) in enumerate(bounds):
        end = bounds[bi + 1][1] if bi + 1 < len(bounds) else len(paras)
        if ch:
            nxt = bounds[bi + 1][0] if bi + 1 < len(bounds) else ch + 1
            gap = nxt - ch
            if gap > 1:
                # 锚点跨越多章：只把 1/gap 的篇幅归给本章，其余不标章
                end = st + max(1, (end - st) // gap)
        buf, sec = '', ''
        for i in range(st, end):
            x = paras[i]
            if len(x) <= 42 and not re.search(r'[。！？]', x):
                sec = x.strip()
            if len(buf) + len(x) > 600 and buf:
                chunks.append({'ch': ch, 'section': sec, 'text': buf.strip()})
                buf = ''
            buf += x
        if buf.strip():
            chunks.append({'ch': ch, 'section': sec, 'text': buf.strip()})
    return {'name': name, 'aliases': aliases, 'part': part, 'order': order,
            'n': len(chunks), 'chs': sorted(starts.keys()),
            'anchors': len(chain), 'chunks': chunks}

def main():
    os.makedirs(os.path.join(OUT, 'books'), exist_ok=True)
    books, files = [], []
    order = 0
    for key in sorted(MAP.keys()):
        name, aliases = MAP[key]
        path = os.path.join(RAW, key + '.txt')
        if not os.path.exists(path):
            print('MISSING', key); continue
        order += 1
        part = 'nt' if name in NT_NUM else 'ot'
        data = build_file(path, name, aliases, part, order)
        fname = 'b%02d' % order
        json.dump(data['chunks'], open(os.path.join(OUT, 'books', fname + '.json'), 'w'), ensure_ascii=False)
        lim = CHAPN.get(name, 0)
        cov = len([c for c in data['chs'] if c])
        books.append({'name': name, 'aliases': aliases, 'part': part, 'file': fname + '.json',
                      'n': data['n'], 'chs': data['chs'], 'limit': lim, 'anchors': data['anchors']})
        print(f"{name:8s} 锚{data['anchors']:4d} 覆盖{cov:4d}/{lim:<4d} 块{data['n']:5d}")
    idx = {'books': books, 'chunks': sum(b['n'] for b in books), 'ver': 2}
    json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False)
    print('总块', idx['chunks'])

if __name__ == '__main__':
    main()
