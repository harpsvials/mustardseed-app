# -*- coding: utf-8 -*-
"""用翻译缓存生成缺失的 14 篇 ja/ko 讲道详情页，并同步更新 ja/ko 讲道列表。"""
import os, re, json, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.sermon_tr_cache.json')
LANGS = ['ja', 'ko']

def tr_get(cache, tl, key, value):
    ck = tl + '\u0001' + key + '\u0001' + str(value)
    if ck not in cache:
        raise KeyError('missing translation: ' + tl + ' ' + key)
    return cache[ck]

def load_zh_list():
    h = open(os.path.join(ROOT, 'sermons.html'), encoding='utf-8').read()
    d = json.loads(re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S).group(1))['zh-CN']
    cards = re.findall(r'<article class="sermon-card[^>]*>.*?</article>', h, re.S)[:14]
    return cards, d

def make_detail(tl, fn, zh_h, cache):
    m = re.search(r'window\.I18N = (\{.*?\});</script>', zh_h, re.S)
    zhd = json.loads(m.group(1))['zh']
    tr = {k: tr_get(cache, tl, k, v) for k, v in zhd.items()}
    h = zh_h
    h = h.replace('<html lang="zh-CN">', '<html lang="%s">' % tl, 1)
    h = re.sub(r'<title>.*?</title>', '<title>%s</title>' % html.escape(tr['title']), h, count=1, flags=re.S)
    desc = html.escape(tr.get('hero.title', ''))
    h = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + desc + m.group(2), h, count=1)
    h = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m: m.group(1) + html.escape(tr['title']) + m.group(2), h, count=1)
    h = re.sub(r'(<meta property="og:description" content=")[^"]*(")', lambda m: m.group(1) + desc + m.group(2), h, count=1)
    # canonical + hreflang
    base = 'https://www.zhuzhouchurch.com/'
    links = (
        '  <link rel="canonical" href="%s%s/sermons/%s">\n' % (base, tl, fn) +
        '  <link rel="alternate" hreflang="zh-CN" href="%ssermons/%s">\n' % (base, fn) +
        '  <link rel="alternate" hreflang="en" href="%sen/sermons/%s">\n' % (base, fn) +
        '  <link rel="alternate" hreflang="ja" href="%sja/sermons/%s">\n' % (base, fn) +
        '  <link rel="alternate" hreflang="ko" href="%sko/sermons/%s">\n' % (base, fn) +
        '  <link rel="alternate" hreflang="x-default" href="%ssermons/%s">\n' % (base, fn)
    )
    # remove existing canonical + alternate lines (zh page has them over multiple lines)
    h = re.sub(r'[ \t]*<link rel="canonical"[^>]*>\s*', '', h)
    h = re.sub(r'[ \t]*<link rel="alternate" hreflang="[^"]+"[^>]*>\s*', '', h)
    h = h.replace('<link rel="stylesheet" href="../src/site.css', links + '<link rel="stylesheet" href="../src/site.css', 1)

    # replace body text for data-i18n-html
    def cb_html(mm):
        tag, pre, key, post, inner = mm.groups()
        if key not in tr:
            return mm.group(0)
        return '<%s%sdata-i18n-html="%s"%s>%s</%s>' % (tag, pre, key, post, tr[key], tag)
    h = re.sub(r'<([a-zA-Z0-9]+)([^>]*?)data-i18n-html="([^"]+)"([^>]*)>(.*?)</\1>', cb_html, h, flags=re.S)

    def cb_text(mm):
        tag, pre, key, post, inner = mm.groups()
        if key not in tr:
            return mm.group(0)
        return '<%s%sdata-i18n="%s"%s>%s</%s>' % (tag, pre, key, post, html.escape(tr[key]), tag)
    h = re.sub(r'<([a-zA-Z0-9]+)([^>]*?)data-i18n="([^"]+)"([^>]*)>(.*?)</\1>', cb_text, h, flags=re.S)

    # dict
    newjson = json.dumps({tl: tr}, ensure_ascii=False)
    h = re.sub(r'window\.I18N = \{.*?\};</script>', lambda m: 'window.I18N = ' + newjson + ';</script>', h, count=1, flags=re.S)
    # relative paths one level deeper
    h = h.replace('="../', '="../../').replace("='../", "='../../").replace('url(../', 'url(../../')
    return h

def build_lists(cache):
    zh_cards, zhd = load_zh_list()
    for tl in LANGS:
        path = os.path.join(ROOT, tl, 'sermons.html')
        h = open(path, encoding='utf-8').read()
        # make card html from zh cards
        new_cards = []
        new_dict = {}
        for c in zh_cards:
            # get card i18n key prefix
            km = re.search(r'data-i18n="(item\.\d+)\.no"', c)
            if not km:
                continue
            prefix = km.group(1)
            href = re.search(r'href="sermons/([^"]+)"', c).group(1)
            hidden = ''
            hm = re.search(r'<article class="sermon-card"([^>]*)>', c)
            if hm and hm.group(1).strip():
                hidden = hm.group(1)
            fields = {}
            for k in ['no', 'title', 'verse', 'summary', 'tag1', 'tag2', 'tag3', 'tag4', 'more']:
                zk = prefix + '.' + k
                zv = zhd.get(zk, '')
                tv = tr_get(cache, tl, zk, zv)
                fields[k] = tv
                new_dict[zk] = tv
            # all item keys from zh list dict not in prefix fields? copy
            card = '''<article class="sermon-card"%s>
      <div class="sermon-no" data-i18n="%s.no">%s</div>
      <h2 class="sermon-title" data-i18n="%s.title">%s</h2>
      <p class="sermon-verse" data-i18n-html="%s.verse">%s</p>
      <p class="sermon-summary" data-i18n="%s.summary">%s</p>
      <div class="tags">
        <span class="tag" data-i18n="%s.tag1">%s</span>
        <span class="tag" data-i18n="%s.tag2">%s</span>
        <span class="tag" data-i18n="%s.tag3">%s</span>
        <span class="tag" data-i18n="%s.tag4">%s</span>
      </div>
      <a class="sermon-link" href="sermons/%s"><span data-i18n="%s.more">%s</span><span class="arrow" aria-hidden="true"></span></a>
    </article>''' % (hidden, prefix, html.escape(fields['no']), prefix, html.escape(fields['title']), prefix, fields['verse'], prefix, html.escape(fields['summary']), prefix, html.escape(fields['tag1']), prefix, html.escape(fields['tag2']), prefix, html.escape(fields['tag3']), prefix, html.escape(fields['tag4']), href, prefix, html.escape(fields['more']))
            new_cards.append(card)
        if 'data-i18n="item.37.no"' not in h:
            h = h.replace('<div class="sermon-list">\n', '<div class="sermon-list">\n\n' + '\n\n'.join(new_cards) + '\n\n', 1)
        # merge dict
        m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
        d = json.loads(m.group(1))
        d.setdefault(tl, {}).update(new_dict)
        h = re.sub(r'window\.I18N = \{.*?\};</script>', lambda mm: 'window.I18N = ' + json.dumps(d, ensure_ascii=False) + ';</script>', h, count=1, flags=re.S)
        # update meta description count
        h = re.sub(r'<meta name="description" content="[^"]*"', '<meta name="description" content="%s">' % (
            '説教原稿：30篇の説教合集（聖書箇所・要約・全文付き）。' if tl == 'ja' else '설교 원고: 30편의 설교 모음(성경 구절·요약·전문 수록).'), h, count=1)
        open(path, 'w', encoding='utf-8').write(h)
        print('updated', path, 'cards', len(new_cards))

def main():
    cache = json.load(open(CACHE, encoding='utf-8'))
    zh_cards, _ = load_zh_list()
    for c in zh_cards:
        fn = re.search(r'href="sermons/([^"]+)"', c).group(1)
        zh_h = open(os.path.join(ROOT, 'sermons', fn), encoding='utf-8').read()
        for tl in LANGS:
            out = make_detail(tl, fn, zh_h, cache)
            dst = os.path.join(ROOT, tl, 'sermons', fn)
            open(dst, 'w', encoding='utf-8').write(out)
        print('built detail', fn)
    build_lists(cache)

if __name__ == '__main__':
    main()
