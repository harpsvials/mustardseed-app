#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""丁道尔注释 v2 提取：清洗乱码/页眉/表格线，PDF 按 span 剔除坏字体，输出一行一段。"""
import os, re, sys, json, glob, subprocess

SRC = '/Users/wangxiaodong/Library/Mobile Documents/com~apple~CloudDocs/电子书/电子书籍/丁道尔'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_raw2')
OLDRAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_raw')

# 合法字符白名单：中文、中文标点、全角、ASCII、拉丁扩展、希腊、希伯来、通用标点、箭头、几何
OK = re.compile(r'[\u4e00-\u9fff\u3400-\u4dbf\u3000-\u303f\uff00-\uffef\u0020-\u007e'
                r'\u00a0-\u024f\u0250-\u02ff\u0300-\u036f\u0370-\u03ff\u0400-\u04ff'
                r'\u0590-\u05ff\u2000-\u206f\u2190-\u21ff\u2200-\u22ff\u25a0-\u25ff]')

# 坏字体：整段文字不可信（子集字体缺 ToUnicode）
BAD_FONTS = re.compile(r'(HeitiCSEG|GBZenKai|XB[0-9A-F]{6,}|STKaiti|KaiTi|FangSong|SimHei|PMingLiU)', re.I)

HEADER = [
    re.compile(r'^\s*注\s*释\s*\d{1,4}\s*$'),
    re.compile(r'^\s*\d{1,3}\s*丁道尔\s*新约圣经注释'),
    re.compile(r'^\s*丁道尔\s*新约圣经注释\s*[—\-－]+\s*\S{1,12}\s*\d{1,4}\s*$'),
    re.compile(r'^\s*\d{1,3}\s*$'),
]
JUNKLINE = re.compile(r'^[\s:：\-—─‒–~～.·、ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ○●□■◆◇※]*$')

def clean(t):
    if not t:
        return ''
    if JUNKLINE.match(t):
        return ''
    t = re.sub(r'\\cs\d+\??', '', t)
    t = t.replace('\u200b', '').replace('\u00ad', '').replace('\ufeff', '')
    t = re.sub(r'[ \t]+', ' ', t)
    kept = ''.join(ch for ch in t if OK.match(ch))
    return kept.strip()

def is_header(s):
    return any(p.match(s) for p in HEADER)

# ---------- PDF ----------
def extract_pdf(path):
    import pymupdf
    doc = pymupdf.open(path)
    paras = []
    SE = '。！？”）…"'
    NEWP = re.compile(r'^(\d{1,3}\s*[-～~—]\s*\d{1,3}|\d{1,3}|[（(]\s*\d{1,2}\s*[)）]|[ivx]{1,4}|[IVX]{1,5}|[一二三四五六七八九十]{1,3})\s*[.．、)）]\s*')
    for page in doc:
        d = page.get_text('dict')
        lines = []
        for blk in d['blocks']:                      # 保持内容流顺序，不做坐标排序（文本层为旋转坐标）
            if blk.get('type') != 0:
                continue
            for ln in blk.get('lines', []):
                txt = ''
                for sp in ln.get('spans', []):
                    s = sp.get('text', '')
                    if not s.strip():
                        continue
                    if BAD_FONTS.search(sp.get('font', '') or ''):
                        continue
                    txt += s
                txt = clean(txt)
                if txt:
                    lines.append(txt)
        if not lines:
            continue
        lens = sorted(len(x) for x in lines)
        from collections import Counter
        full = Counter(lens).most_common(1)[0][0] if lens else 24
        buf = ''
        for txt in lines:
            if is_header(txt):
                continue
            if re.search(r'\.{3,}|…{3,}', txt) and re.search(r'\d{1,4}\s*$', txt):
                continue                                     # 目录行
            if len(txt) <= 16 and re.search(r'\d{1,4}\s*$', txt) and not re.search(r'[。，]', txt):
                continue                                     # 页眉页码行
            prev_end = (not buf) or buf.rstrip()[-1] in SE
            short = len(txt) < full - 3
            if prev_end or (NEWP.match(txt) and len(buf) > 40):
                if buf.strip():
                    paras.append(buf.strip())
                buf = txt
            else:
                if re.search(r'[A-Za-z0-9,.;:)\]-]$', buf) and re.match(r'^[A-Za-z0-9(]', txt):
                    buf += ' ' + txt
                elif buf.rstrip().endswith('⋯⋯') or buf.rstrip().endswith('…'):
                    buf += txt
                else:
                    buf += txt
            if short and buf.rstrip()[-1] not in '（(，,、：:；;「『“‘':
                paras.append(buf.strip())
                buf = ''
        if buf.strip():
            paras.append(buf.strip())
    return paras

# ---------- DOC / DOCX（复用 textutil 结果，再做清洗） ----------
TITLE_PAT = re.compile(r'[（(]\s*[一二三四五六七八九十百\d]{1,3}\s*[:：]?\s*\d{1,3}')
HEAD_PAT = re.compile(r'^(第[一二三四五六七八九十百\d]{1,4}[章篇]|[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+[　\s、.．]|[Ａ-Ｚ][　\s、.．]|[A-Z][．.、\s])')

def extract_doc(rawtxt):
    lines = open(rawtxt, encoding='utf-8', errors='replace').read().split('\n')
    ne = [l for l in lines if l.strip()]
    indent_ratio = sum(1 for l in ne if l.startswith('\u3000')) / max(len(ne), 1)
    paras = []
    if indent_ratio > 0.3:
        # 原文档有段首缩进：一行一段
        for l in lines:
            s = clean(l)
            if not s:
                continue
            if re.match(r'^\d{1,4}\s+\S', s) and len(s) < 230 and not l.startswith('\u3000'):
                continue
            paras.append(s)
        return paras
    # 无缩进（每行约 35 字的硬换行）：按句末标点合并成段
    buf = ''
    for l in lines:
        s = clean(l)
        if not s:
            continue
        if re.match(r'^\d{1,4}\s+\S', s) and len(s) < 230:
            continue                                    # 脚注
        if TITLE_PAT.search(s) or (len(s) < 20 and HEAD_PAT.match(s)):
            if buf.strip():
                paras.append(buf.strip()); buf = ''
            paras.append(s)
            continue
        if buf.rstrip()[-1:] in '。！？”）…' and buf:
            paras.append(buf.strip()); buf = s
        else:
            buf += s
        if buf.rstrip()[-1:] in '。！？”）…' and len(buf) > 400:
            paras.append(buf.strip()); buf = ''
    if buf.strip():
        paras.append(buf.strip())
    return paras

def main():
    os.makedirs(OUT, exist_ok=True)
    srcs = sorted(glob.glob(os.path.join(SRC, '*')))
    stat = []
    for p in srcs:
        base = os.path.splitext(os.path.basename(p))[0]
        ext = os.path.splitext(p)[1].lower()
        raw_txt = os.path.join(OLDRAW, base + '.txt')
        try:
            if ext == '.pdf':
                paras = extract_pdf(p)
            elif ext in ('.doc', '.docx'):
                if os.path.exists(raw_txt):
                    paras = extract_doc(raw_txt)
                else:
                    tmp = '/tmp/ty2_' + base + '.txt'
                    subprocess.run(['textutil', '-convert', 'txt', '-encoding', 'UTF-8', '-output', tmp, p], check=True)
                    paras = extract_doc(tmp)
            else:
                continue
        except Exception as e:
            print('FAIL', base, repr(e)[:120]); stat.append((base, 0, str(e)[:60])); continue
        dst = os.path.join(OUT, base + '.txt')
        with open(dst, 'w', encoding='utf-8') as f:
            f.write('\n'.join(paras))
        chars = sum(len(x) for x in paras)
        odd = sum(1 for x in ''.join(paras) if not OK.match(x))
        stat.append((base, len(paras), chars, odd))
        print(f'{base[:34]:36s} 段{len(paras):6d} 字{chars:7d} 非法{odd}')
    json.dump(stat, open(os.path.join(OUT, '_stat.json'), 'w'), ensure_ascii=False)
    print('done', len(stat))

if __name__ == '__main__':
    main()
