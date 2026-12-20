# -*- coding: utf-8 -*-
"""新增讲道 30《预备道路 显明救主》：生成中英文详情页，更新列表页、首页、appdata、sitemap、知识库。
用法: python3 tools/add_sermon_30.py
"""
import html
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sermons_2026_12_data import SERMONS

BASE = 'https://www.zhuzhouchurch.com/'
TODAY = '2026-12-20'
S = SERMONS[0]

CHROME = {
    'zh': {
        'chap_aria': '讲章目录',
        'more': '阅读全文',
        'footer_tag': '让每个分享都像种子，落进土壤',
        'footer_privacy': '隐私政策',
        'footer_app': 'App 下载',
    },
    'en': {
        'chap_aria': 'Sermon outline',
        'more': 'Read the full sermon',
        'footer_tag': 'Let every sharing be a seed falling into soil',
        'footer_privacy': 'Privacy',
        'footer_app': 'Get the App',
    },
}


def esc(s):
    return html.escape(s, quote=False)


def build_detail(lang):
    zh = lang == 'zh'
    prefix = '../' if zh else '../../'
    langdir = '' if zh else 'en/'
    html_lang = 'zh-CN' if zh else 'en'
    title = S['title'][lang]
    verse = S['verse'][lang]
    chrome = CHROME[lang]

    d = {
        'title': title + ' · mustardseed',
        'chap.aria': chrome['chap_aria'],
        'hero.title': title,
        'hero.verse': verse,
    }
    chap_links, chapters = [], []
    for sidx, sec in enumerate(S['body']):
        sid = sec['id']
        st = sec['title'][lang]
        d['chap.' + sid] = st
        d['t.' + sid] = st
        chap_links.append(
            '    <a class="chap%s" href="#%s" data-i18n="chap.%s">%s</a>'
            % (' is-active' if sidx == 0 else '', sid, sid, st)
        )
        inner = []
        pi = si = vi = 0
        for b in sec['blocks']:
            typ = b['type']
            if typ == 'verse':
                vi += 1
                key = 'v.%s.%d' % (sid, vi)
                lab = b[lang]['label']
                txt = b[lang]['text']
                d[key + '.label'] = lab
                d[key + '.text'] = txt
                inner.append(
                    '      <blockquote class="verse">\n'
                    '        <div class="verse-label" data-i18n="%s.label">%s</div>\n'
                    '        <p class="verse-text" data-i18n="%s.text">%s</p>\n'
                    '      </blockquote>' % (key, lab, key, txt)
                )
            elif typ == 'sub':
                si += 1
                key = 'sub.%s.%d' % (sid, si)
                d[key] = b[lang]
                inner.append('      <h3 class="chapter-sub" data-i18n="%s">%s</h3>' % (key, b[lang]))
            else:
                pi += 1
                key = 'p.%s.%d' % (sid, pi)
                d[key] = b[lang]
                inner.append('      <p class="para" data-i18n-html="%s">%s</p>' % (key, b[lang]))
        chapters.append(
            '    <section class="chapter" id="%s">\n'
            '      <h2 class="chapter-title" data-i18n="t.%s">%s</h2>\n'
            '%s\n'
            '    </section>' % (sid, sid, st, '\n'.join(inner))
        )

    tpl_rel = ('sermons/' if zh else 'en/sermons/') + '圣经中十一和奉献.html'
    h = open(os.path.join(ROOT, tpl_rel), encoding='utf-8').read()

    h = re.sub(r'<title>.*?</title>', '<title>%s · mustardseed</title>' % title, h, count=1, flags=re.S)
    h = re.sub(r'<meta name="description" content="[^"]*">',
               '<meta name="description" content="%s">' % title, h, count=1)
    h = re.sub(r'<meta property="og:title" content="[^"]*">',
               '<meta property="og:title" content="%s · mustardseed">' % title, h, count=1)
    h = re.sub(r'<meta property="og:description" content="[^"]*">',
               '<meta property="og:description" content="%s">' % title, h, count=1)

    canonical = BASE + langdir + 'sermons/' + S['slug']
    hreflang = '\n'.join([
        '<link rel="canonical" href="%s">' % canonical,
        '  <link rel="alternate" hreflang="zh-CN" href="%ssermons/%s">' % (BASE, S['slug']),
        '  <link rel="alternate" hreflang="en" href="%sen/sermons/%s">' % (BASE, S['slug']),
        '  <link rel="alternate" hreflang="x-default" href="%ssermons/%s">' % (BASE, S['slug']),
    ])
    h = re.sub(r'<link rel="canonical" href="[^"]*">.*?hreflang="x-default" href="[^"]*">',
               hreflang, h, count=1, flags=re.S)

    h = re.sub(r'<body class="[^"]*">', '<body class="page-sermons">', h, count=1)
    h = re.sub(r'<h1 data-i18n="hero.title">.*?</h1>',
               '<h1 data-i18n="hero.title">%s</h1>' % title, h, count=1, flags=re.S)
    h = re.sub(r'<p class="hero-verse" data-i18n-html="hero.verse">.*?</p>',
               '<p class="hero-verse" data-i18n-html="hero.verse">%s</p>' % verse, h, count=1, flags=re.S)
    h = re.sub(r'(<nav class="chap-nav"[^>]*>\n).*?(\n  </nav>)',
               lambda m: m.group(1) + '\n'.join(chap_links) + m.group(2),
               h, count=1, flags=re.S)
    h = re.sub(r'<main>.*?</main>',
               '<main>\n\n' + '\n\n'.join(chapters) + '\n\n  </main>',
               h, count=1, flags=re.S)

    langkey = 'zh' if zh else 'en'
    h = re.sub(r'window\.I18N = \{.*?\};</script>',
               lambda m: 'window.I18N = ' + json.dumps({langkey: d}, ensure_ascii=False) + ';</script>',
               h, count=1, flags=re.S)
    # 去掉上一篇的定时开放脚本
    h = re.sub(r'\n?<script>/\* 定时开放.*?</script>', '', h, flags=re.S)
    # 去掉旧页面残留在静态 HTML 里的过期占位
    h = re.sub(r'<p class="hero-verse" data-i18n-html="hero.verse">.*?</p>',
               '<p class="hero-verse" data-i18n-html="hero.verse">%s</p>' % verse, h, count=1, flags=re.S)

    out_rel = ('sermons/' if zh else 'en/sermons/') + S['slug']
    open(os.path.join(ROOT, out_rel), 'w', encoding='utf-8').write(h)
    print('wrote', out_rel)


def list_card(lang):
    zh = lang == 'zh'
    sid = S['id']
    taghtml = '\n'.join(
        '        <span class="tag" data-i18n="item.%s.tag%d">%s</span>' % (sid, i + 1, S['tags'][i][lang])
        for i in range(len(S['tags']))
    )
    no = ('讲道 · %d' % S['no']) if zh else ('Sermon · %d' % S['no'])
    more = CHROME[lang]['more']
    return (
        '    <article class="sermon-card">\n'
        '      <div class="sermon-no" data-i18n="item.%s.no">%s</div>\n'
        '      <h2 class="sermon-title" data-i18n="item.%s.title">%s</h2>\n'
        '      <p class="sermon-verse" data-i18n-html="item.%s.verse">%s</p>\n'
        '      <p class="sermon-summary" data-i18n="item.%s.summary">%s</p>\n'
        '      <div class="tags">\n%s\n      </div>\n'
        '      <a class="sermon-link" href="sermons/%s"><span data-i18n="item.%s.more">%s</span><span class="arrow" aria-hidden="true"></span></a>\n'
        '    </article>\n\n'
        % (sid, no, sid, S['title'][lang], sid, S['verse'][lang], sid, esc(S['summary'][lang]),
           taghtml, S['slug'], sid, more)
    )


def patch_list(lang, rel):
    p = os.path.join(ROOT, rel)
    h = open(p, encoding='utf-8').read()
    if 'data-i18n="item.%s.no"' % S['id'] in h:
        print('list already has item', rel)
    else:
        marker = '    <div class="sermon-list">\n'
        assert marker in h, rel
        h = h.replace(marker, marker + list_card(lang), 1)
        open(p, 'w', encoding='utf-8').write(h)
        print('inserted card', rel)
    m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
    d = json.loads(m.group(1))
    key = 'zh-CN' if lang == 'zh' else 'en'
    sid = S['id']
    extra = {
        'item.%s.no' % sid: ('讲道 · %d' % S['no']) if lang == 'zh' else ('Sermon · %d' % S['no']),
        'item.%s.title' % sid: S['title'][lang],
        'item.%s.verse' % sid: S['verse'][lang],
        'item.%s.summary' % sid: S['summary'][lang],
        'item.%s.more' % sid: CHROME[lang]['more'],
    }
    for i, t in enumerate(S['tags']):
        extra['item.%s.tag%d' % (sid, i + 1)] = t[lang]
    d[key].update(extra)
    h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
    open(p, 'w', encoding='utf-8').write(h)


def patch_index(lang, rel):
    p = os.path.join(ROOT, rel)
    h = open(p, encoding='utf-8').read()
    m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
    d = json.loads(m.group(1))
    key = 'zh-CN' if lang == 'zh' else 'en'
    if lang == 'zh':
        old = d[key]['card3.summary']
        if not old.startswith('三十篇'):
            new = old.replace('二十八篇讲道文字稿合集：', '三十篇讲道文字稿合集：《预备道路 显明救主》、《圣经中十一和奉献》、', 1)
            d[key]['card3.summary'] = new
    else:
        old = d[key]['card3.summary']
        if not old.startswith('A collection of thirty'):
            new = old.replace('A collection of twenty-eight sermon transcripts: ',
                              'A collection of thirty sermon transcripts: “Prepare the Way, Reveal the Savior”, “Tithing and Giving in the Bible”, ', 1)
            d[key]['card3.summary'] = new
    h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
    # 移除旧的定时补丁脚本（其静态摘要已包含全部 30 篇）
    h = re.sub(r'<script>/\* 定时补充首页讲章摘要.*?</script>\n?', '', h, flags=re.S)
    open(p, 'w', encoding='utf-8').write(h)
    print('patched index', rel)


def appdata_item():
    body = []
    for sec in S['body']:
        blocks = []
        for b in sec['blocks']:
            typ = b['type']
            if typ == 'verse':
                blocks.append({'type': 'verse', 'zh': b['zh'], 'en': b['en']})
            elif typ == 'sub':
                blocks.append({'type': 'sub', 'zh': b['zh'], 'en': b['en']})
            else:
                blocks.append({'type': 'p', 'zh': b['zh'], 'en': b['en']})
        body.append({'id': sec['id'], 'title': sec['title'], 'blocks': blocks})
    return {
        'id': S['id'], 'no': S['no'], 'slug': S['slug'],
        'title': S['title'], 'verse': S['verse'], 'verseText': S['verseText'],
        'verseRef': S['verseRef'], 'summary': S['summary'], 'tags': S['tags'],
        'body': body, 'questions': S['questions'],
    }


def patch_appdata():
    item = appdata_item()
    for rel in ('appdata/appdata.json', 'app/assets/appdata.json'):
        p = os.path.join(ROOT, rel)
        d = json.load(open(p, encoding='utf-8'))
        lst = d['sermons']['list']
        if any(x.get('id') == S['id'] for x in lst):
            print(rel, 'already has sermon')
            continue
        lst.insert(0, item)
        open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2))
        print('appdata inserted', rel, 'total', len(lst))


def patch_sitemap():
    p = os.path.join(ROOT, 'sitemap.xml')
    h = open(p, encoding='utf-8').read()
    if S['slug'] in h:
        print('sitemap already has sermon')
        return
    anchor = '  <url><loc>%sen/sermons/圣经中十一和奉献.html</loc><lastmod>2026-12-04</lastmod></url>\n' % BASE
    assert anchor in h
    add = (
        '  <url><loc>%ssermons/%s</loc><lastmod>%s</lastmod></url>\n'
        '  <url><loc>%sen/sermons/%s</loc><lastmod>%s</lastmod></url>\n'
        % (BASE, S['slug'], TODAY, BASE, S['slug'], TODAY)
    )
    h = h.replace(anchor, anchor + add, 1)
    open(p, 'w', encoding='utf-8').write(h)
    print('sitemap updated')


def main():
    build_detail('zh')
    build_detail('en')
    patch_list('zh', 'sermons.html')
    patch_list('en', 'en/sermons.html')
    patch_index('zh', 'index.html')
    patch_index('en', 'en/index.html')
    patch_appdata()
    patch_sitemap()
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build_chat_kb.py')], cwd=ROOT, check=True)


if __name__ == '__main__':
    main()