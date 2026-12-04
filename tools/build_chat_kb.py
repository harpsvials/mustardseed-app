#!/usr/bin/env python3
# 构建首页问答知识库 chat-kb.json（仅简体中文站点内容）。
# 用法: python3 tools/build_chat_kb.py  （在仓库根目录运行）
# 输出: chat-kb.json  { updated, chunks:[{source,title,text}] }
# 圣经（中文英王钦定本）不在此文件内：Worker 直接读 bible/ckjv/ 现有经文库。
import json, re, os, glob, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHUNK = 700

def strip_html(s):
    s = re.sub(r'<script[\s\S]*?</script>', ' ', s, flags=re.I)
    s = re.sub(r'<style[\s\S]*?</style>', ' ', s, flags=re.I)
    s = re.sub(r'<(br|/p|/div|/li|/h[1-6]|/section|/article)\s*>', '\n', s, flags=re.I)
    s = re.sub(r'<[^>]+>', ' ', s)
    s = html.unescape(s)
    s = s.replace('\u00a0', ' ')
    lines = [re.sub(r'[ \t]+', ' ', ln).strip() for ln in s.split('\n')]
    return '\n'.join([ln for ln in lines if ln])

def title_of(s, fallback):
    m = re.search(r'<title>(.*?)</title>', s, flags=re.I | re.S)
    if m:
        t = html.unescape(m.group(1)).strip()
        t = re.sub(r'\s*[·|]\s*mustardseed\s*$', '', t, flags=re.I)
        if t:
            return t
    m = re.search(r'<h1[^>]*>(.*?)</h1>', s, flags=re.I | re.S)
    if m:
        return strip_html(m.group(1)).strip() or fallback
    return fallback

def chunks_from(text, source, title):
    paras = [p for p in text.split('\n') if p.strip()]
    out, buf = [], ''
    for p in paras:
        if len(buf) + len(p) + 1 > CHUNK and buf:
            out.append(buf)
            buf = p
        else:
            buf = (buf + '\n' + p) if buf else p
    if buf:
        out.append(buf)
    return [{'source': source, 'title': title, 'text': c} for c in out]

def main():
    chunks = []
    pages = [
        ('about.html', '关于我们'),
        ('testimonies.html', '见证分享'),
        ('discussion.html', '交流讨论'),
        ('sermons.html', '讲道文字'),
    ]
    for fn, fb in pages:
        p = os.path.join(ROOT, fn)
        if not os.path.exists(p):
            continue
        raw = open(p, encoding='utf-8').read()
        raw = re.sub(r'<article[^>]*data-publish-at="[^"]*"[^>]*>[\s\S]*?</article>', ' ', raw)
        chunks += chunks_from(strip_html(raw), fn, title_of(raw, fb))
    hidden = set()
    hp = os.path.join(ROOT, 'tools', 'hidden_sermons.txt')
    if os.path.exists(hp):
        hidden = {ln.strip() for ln in open(hp, encoding='utf-8') if ln.strip()}
    for p in sorted(glob.glob(os.path.join(ROOT, 'sermons', '*.html'))):
        if os.path.basename(p) in hidden:
            continue
        raw = open(p, encoding='utf-8').read()
        fn = 'sermons/' + os.path.basename(p)
        chunks += chunks_from(strip_html(raw), fn, title_of(raw, os.path.basename(p)[:-5]))
    np = os.path.join(ROOT, 'notice.json')
    if os.path.exists(np):
        nd = json.load(open(np, encoding='utf-8'))
        txt = '\n'.join(n.get('text', '') for n in nd.get('notices', []) if n.get('text'))
        if txt:
            chunks += chunks_from(txt, 'notice.json', '聚会通知')
    out = {
        'updated': datetime.datetime.now().strftime('%Y-%m-%dT%H:%M:%S+08:00'),
        'lang': 'zh-CN',
        'chunks': chunks,
    }
    op = os.path.join(ROOT, 'chat-kb.json')
    json.dump(out, open(op, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('chunks:', len(chunks), 'bytes:', os.path.getsize(op))

if __name__ == '__main__':
    main()