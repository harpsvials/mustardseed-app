# -*- coding: utf-8 -*-
"""为缺失的 14 篇讲道生成 ja / ko 版本（基于中文详情页字典机器翻译，保留结构）。
用法: python3 tools/translate_sermons_ja_ko.py [--translate-only]
"""
import os, re, json, time, html, sys, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.sermon_tr_cache.json')
TARGETS = ['ja', 'ko']
TAG_RE = re.compile(r'<[^>]+>')

def load_cards(n=14):
    h = open(os.path.join(ROOT, 'sermons.html'), encoding='utf-8').read()
    cards = re.findall(r'<article class="sermon-card[^>]*>.*?</article>', h, re.S)[:n]
    out = []
    for c in cards:
        href = re.search(r'href="sermons/([^"]+)"', c).group(1)
        out.append(href)
    return out

def zh_dict(fname):
    h = open(os.path.join(ROOT, 'sermons', fname), encoding='utf-8').read()
    m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
    return json.loads(m.group(1))['zh']

def protect(s):
    tags = []
    def rep(m):
        tags.append(m.group(0))
        return '§T%d§' % (len(tags) - 1)
    return TAG_RE.sub(rep, s), tags

def restore(s, tags):
    for i, t in enumerate(tags):
        s = s.replace('§T%d§' % i, t).replace('§T%d§' % i, t)
    return s

def gtranslate(text, tl):
    pair = 'zh-CN|' + ('ja' if tl == 'ja' else 'ko')
    url = ('https://api.mymemory.translated.net/get?q=%s&langpair=%s&de=xiaodongdaniel@icloud.com'
           % (urllib.parse.quote(text), urllib.parse.quote(pair)))
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=40) as r:
        j = json.loads(r.read().decode('utf-8'))
    if j.get('quotaFinished'):
        raise RuntimeError('mymemory quota finished')
    out = j.get('responseData', {}).get('translatedText', '')
    if not out or out.upper().startswith('MYMEMORY WARNING'):
        raise RuntimeError('mymemory bad response: ' + str(j)[:120])
    return out

def translate_one(item):
    key, text, tl = item
    protected, tags = protect(str(text))
    last = None
    for attempt in range(4):
        try:
            out = gtranslate(protected, tl)
            out = restore(out, tags)
            # if any tag missing, retry? restore leaves placeholder; check
            if '§T' in out:
                raise RuntimeError('tag placeholder left: ' + out[:80])
            return key, tl, out
        except Exception as e:
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError('translate failed %s %s: %s' % (tl, key, last))

def card_dicts(files):
    h = open(os.path.join(ROOT, 'sermons.html'), encoding='utf-8').read()
    d = json.loads(re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S).group(1))['zh-CN']
    cards = re.findall(r'<article class="sermon-card[^>]*>.*?</article>', h, re.S)[:len(files)]
    out = []
    for c in cards:
        km = re.search(r'data-i18n="(item\.\d+)\.no"', c)
        if not km: continue
        prefix = km.group(1)
        out.append({k: v for k, v in d.items() if k.startswith(prefix + '.')})
    return out

def ensure_cache(files):
    cache = {}
    if os.path.exists(CACHE):
        cache = json.load(open(CACHE, encoding='utf-8'))
    jobs = []
    dicts = [zh_dict(f) for f in files] + card_dicts(files)
    for d in dicts:
        for k, v in d.items():
            for tl in TARGETS:
                ck = tl + '\u0001' + k + '\u0001' + str(v)
                if ck not in cache:
                    jobs.append((ck, v, tl))
    # dedupe identical jobs
    seen = set(); uniq = []
    for ck, v, tl in jobs:
        if ck in seen: continue
        seen.add(ck); uniq.append((ck, v, tl))
    print('jobs', len(uniq), 'cached', len(cache), flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(translate_one, (ck, v, tl)) for ck, v, tl in uniq]
        for fu in futs:
            ck, tl, out = fu.result()
            cache[ck] = out
            done += 1
            if done % 50 == 0:
                print('translated', done, '/', len(uniq), flush=True)
                json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(cache, open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    print('cache saved', len(cache), flush=True)
    return cache

if __name__ == '__main__':
    files = load_cards(14)
    print(files)
    ensure_cache(files)
