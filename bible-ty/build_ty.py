#!/usr/bin/env python3
# 丁道尔注释：52 个 doc/docx/pdf 文本 -> 分卷检索块 + 索引
import os, re, json, datetime

RAW = '_raw'
OUT = 'dist-ty'

# 文件名 -> (书卷名, 别名列表)
MAP = {
 '01创世记': ('创世记', ['创世纪']),
 '02出埃及记': ('出埃及记', []),
 '03利未记': ('利未记', []),
 '04民数记': ('民数记', []),
 '05申命记': ('申命记', []),
 '06约书亚记': ('约书亚记', []),
 '07士师记': ('士师记', []),
 '08路得记': ('路得记', []),
 '09撒母耳记上': ('撒母耳记上', []),
 '10撒母耳记下': ('撒母耳记下', []),
 '11列王记上': ('列王纪上', []),
 '12列王记下': ('列王纪下', []),
 '13历代之上': ('历代志上', []),
 '14历代之下': ('历代志下', []),
 '15以斯拉记': ('以斯拉记', []),
 '16尼希米记': ('尼希米记', []),
 '17以斯帖记': ('以斯帖记', []),
 '18约伯记': ('约伯记', []),
 '19诗篇': ('诗篇', []),
 '20箴言': ('箴言', []),
 '21传道书': ('传道书', []),
 '22雅歌': ('雅歌', []),
 '23以赛亚书': ('以赛亚书', []),
 '24+25耶利米书 耶利米哀歌': ('耶利米书', ['耶利米哀歌']),
 '26以西结书': ('以西结书', []),
 '27但以理书': ('但以理书', []),
 '28何西阿书': ('何西阿书', []),
 '29+30约珥书 阿摩司书': ('约珥书', ['阿摩司书']),
 '31+32+33 俄巴底亚书 约拿书 弥迦书': ('俄巴底亚书', ['约拿书', '弥迦书']),
 '34+36 那鸿书 西番雅书': ('那鸿书', ['西番雅书']),
 '35丁哈巴谷书': ('哈巴谷书', []),
 '37+38+39哈该书 撒迦利亚书 玛拉基书': ('哈该书', ['撒迦利亚书', '玛拉基书']),
 '40《丁道尔新约圣经注释-马太福音》': ('马太福音', []),
 '41《丁道尔新约圣经注释-马可福音》': ('马可福音', []),
 '42《丁道尔新约圣经注释-路加福音》': ('路加福音', []),
 '43《丁道尔新约圣经注释-约翰福音》': ('约翰福音', []),
 '44《丁道尔新约圣经注释-使徒行传》': ('使徒行传', []),
 '45《丁道尔新约圣经注释-罗马书》': ('罗马书', []),
 '46《丁道尔新约圣经注释-哥林多前书》': ('哥林多前书', []),
 '47《丁道尔新约圣经注释-哥林多后书》': ('哥林多后书', []),
 '48《丁道尔新约圣经注释-加拉太书》': ('加拉太书', []),
 '49《丁道尔新约圣经注释-以弗所书》': ('以弗所书', []),
 '50《丁道尔新约圣经注释-腓利比书》': ('腓立比书', []),
 '51+57《丁道尔新约圣经注释-歌罗西书-腓利门书》': ('歌罗西书', ['腓利门书']),
 '52+53《丁道尔新约圣经注释-帖撒罗尼迦前后书》': ('帖撒罗尼迦前书', ['帖撒罗尼迦后书']),
 '54+55+56《丁道尔新约圣经注释-教牧书信》': ('提摩太前书', ['提摩太后书', '提多书']),
 '58《丁道尔新约圣经注释-希伯来书》': ('希伯来书', []),
 '59《丁道尔新约圣经注释-雅各书》': ('雅各书', []),
 '60《丁道尔新约圣经注释-彼得前书》': ('彼得前书', []),
 '61+65丁道尔--彼后-犹大': ('彼得后书', ['犹大书']),
 '62+63+64丁道尔-约翰书信': ('约翰一书', ['约翰二书', '约翰三书']),
 '66丁道尔-启示录': ('启示录', []),
}
NT_START = '40'

CN = '零一二三四五六七八九'
def cn2int(t):
    t = (t or '').strip()
    if not t: return 0
    if t.isdigit(): return int(t)
    try:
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
    except Exception:
        return 0

HEADER_PDF = re.compile(r'^\s*\d*\s*丁道尔\s*新约圣经注释')
FOOTNOTE = re.compile(r'^\s*\d{1,4}\s+\S')
TITLE_RANGE = re.compile(r'[（(]([一二三四五六七八九十百\d]{1,4})[：:]\s*(\d{1,3})|([一二三四五六七八九十百\d]{1,4})\s*[～~\-－]\s*(\d{1,3})')
TITLE_LINE = re.compile(r'^([Ａ-ＺA-ZⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]{0,3}|[一二三四五六七八九十]{0,3})[　 ]*([^　\n]{2,22})[（(]([一二三四五六七八九十百\d]{1,4})[：:]?\s*[\d一二三四五六七八九十百]{0,4}\s*[～~\-－]?\s*[\d一二三四五六七八九十百]{0,4}[)）]\s*$')
NT_ANCHOR = re.compile(r'^([一二三四五六七八九十]{1,3})(\d{1,3})(?:[～~\-－](\d{1,3}))?[　 ]')

def is_para_start(line):
    return line.startswith('　　') or line.startswith('  ') or line.startswith('\t') or (line.strip() and not line.startswith(' '))

def clean(lines):
    out = []
    for ln in lines:
        s = ln.rstrip('\n')
        if HEADER_PDF.match(s): continue
        if re.match(r'^\s*\d{1,4}\s*$', s): continue
        if FOOTNOTE.match(s) and len(s) < 220: continue
        s = s.replace('\u3000', '\u3000')
        out.append(s)
    return out

def paras_doc(lines):
    # docx：textutil 每个非空行就是一段
    return [x.strip() for x in lines if x.strip() and len(x.strip()) >= 2]

def paras_pdf(lines):
    # pdf：折行先拼成长串，再按句切，3 句成段
    joined = ''.join(x.strip() for x in lines)
    sents = re.split(r'(?<=[。？！])', joined)
    out, cur = [], ''
    for st in sents:
        st = st.strip()
        if not st: continue
        cur += st
        if len(cur) >= 180:
            out.append(cur); cur = ''
    if cur: out.append(cur)
    return out

def run():
    os.makedirs(os.path.join(OUT, 'books'), exist_ok=True)
    index = {'updated': datetime.datetime.now().astimezone().isoformat(timespec='seconds'), 'books': [], 'chunks': 0}
    total = 0
    for fn in sorted(os.listdir(RAW)):
        if not fn.endswith('.txt'): continue
        stem = fn[:-4]
        meta = MAP.get(stem)
        if not meta:
            print('SKIP', stem); continue
        name, aliases = meta
        part = 'NT' if stem[:2] >= NT_START else 'OT'
        lines = clean(open(os.path.join(RAW, fn), encoding='utf-8', errors='replace').read().split('\n'))
        is_pdf = stem[:2].isdigit() and int(stem[:2]) >= 40
        paras = paras_pdf(lines) if ('《' in stem) else paras_doc(lines)
        chunks, buf, ch_cur, sec_cur, cur_len = [], [], 0, '', 0
        def push():
            nonlocal buf, cur_len, sec_cur
            if not buf: return
            text = '\n'.join(buf).strip()
            if len(text) >= 80:
                chunks.append({'ch': ch_cur, 'section': sec_cur, 'text': text})
            buf, cur_len = [], 0
        for p in paras:
            # 小节标题：行短且含括号经文范围
            m = TITLE_LINE.match(p)
            if m and len(p) <= 40:
                rng = re.search(r'[（(]([一二三四五六七八九十百\d]{1,4})[：:]?\s*([\d一二三四五六七八九十百]{0,4})', p)
                if rng:
                    ch = cn2int(re.sub(r'[^\d一二三四五六七八九十]', '', rng.group(1)))
                    if 1 <= ch <= 200: ch_cur = ch
                sec_cur = (m.group(2) or '').strip()[:20]
                continue
            nm = NT_ANCHOR.match(p)
            if nm:
                ch = cn2int(nm.group(1))
                if 1 <= ch <= 200: ch_cur = ch
            if cur_len >= 600 and cur_len + len(p) > 760:
                push()
            buf.append(p)
            cur_len += len(p)
            if cur_len >= 600:
                push()
        push()
        fn_out = 'b%02d.json' % (len(index['books']) + 1)
        obj = {'name': name, 'aliases': aliases, 'part': part, 'source': '丁道尔圣经注释', 'chunks': chunks}
        with open(os.path.join(OUT, 'books', fn_out), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        chs = sorted({c['ch'] for c in chunks if c['ch']})
        index['books'].append({'name': name, 'aliases': aliases, 'part': part, 'file': fn_out, 'n': len(chunks), 'chs': chs[:80]})
        total += len(chunks)
        print('%-14s %-8s chunks=%3d chs=%d chars=%d' % (name, part, len(chunks), len(chs), sum(len(c['text']) for c in chunks)))
    index['chunks'] = total
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
    sz = sum(os.path.getsize(os.path.join(OUT, 'books', x)) for x in os.listdir(os.path.join(OUT, 'books')))
    print('TOTAL chunks', total, 'books', len(index['books']), 'index', os.path.getsize(os.path.join(OUT, 'index.json')), 'books bytes', sz)

run()
