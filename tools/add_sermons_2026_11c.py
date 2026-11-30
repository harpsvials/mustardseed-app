# -*- coding: utf-8 -*-
"""把《神透过异梦、异象和人说话》《圣灵带下智慧和能力》同步到网站(zh/en)与 App(appdata)，并重建 chat-kb。
用法: python3 tools/add_sermons_2026_11c.py
"""
import json, os, re, sys, html, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sermons_2026_11c_data import SERMONS

CSS_V = '20261129a'
SHARED_V = '20261124d'
BASE = 'https://www.zhuzhouchurch.com/'
TODAY = '2026-11-30'


def esc(s):
    return html.escape(s, quote=False)


def build_detail(s, lang):
    zh = lang == 'zh'
    prefix = '../' if zh else '../../'
    langdir = '' if zh else 'en/'
    html_lang = 'zh-CN' if zh else 'en'
    title = s['title'][lang]
    verse = s['verse'][lang]
    d = {'title': title + ' · mustardseed', 'chap.aria': '讲章目录' if zh else 'Sermon outline',
         'hero.title': title, 'hero.verse': verse,
         'footer.tag': '让每个分享都像种子，落进土壤' if zh else 'Let every sharing be a seed falling into soil',
         'footer.privacy': '隐私政策' if zh else 'Privacy',
         'footer.app': 'App 下载' if zh else 'Get the App',
         'q.tag': '思考 · Question' if zh else 'Reflection · Question',
         'q.title': '一起想想' if zh else 'Let’s think together',
         'q.text': s['questions'][lang].replace('\n', '<br>')}
    chap_links, chapters = [], []
    for sec in s['body']:
        sid = sec['id']
        st = sec['title'][lang]
        d['chap.' + sid] = st
        d['t.' + sid] = st
        chap_links.append('    <a class="chap%s" href="#%s" data-i18n="chap.%s">%s</a>'
                          % (' is-active' if sid == s['body'][0]['id'] else '', sid, sid, esc(st)))
        inner = []
        pi = vi = 0
        for b in sec['blocks']:
            if b['type'] == 'verse':
                vi += 1
                key = 'v.%s.%d' % (sid, vi)
                lab = b['label'][lang]
                d[key + '.label'] = lab
                d[key + '.text'] = b[lang]
                inner.append('      <blockquote class="verse">\n        <div class="verse-label" data-i18n="%s.label">%s</div>\n        <p class="verse-text" data-i18n="%s.text">%s</p>\n      </blockquote>'
                             % (key, esc(lab), key, esc(b[lang])))
            else:
                pi += 1
                key = 'p.%s.%d' % (sid, pi)
                d[key] = b[lang]
                inner.append('      <p class="para" data-i18n-html="%s">%s</p>' % (key, esc(b[lang])))
        chapters.append('    <section class="chapter" id="%s">\n      <h2 class="chapter-title" data-i18n="t.%s">%s</h2>\n%s\n    </section>'
                        % (sid, sid, esc(st), '\n'.join(inner)))
    d['chap.question'] = '思考 · 一起想想' if zh else 'Reflection · Together'
    d['t.question'] = d['chap.question']
    chap_links.append('    <a class="chap" href="#question" data-i18n="chap.question">%s</a>' % esc(d['chap.question']))
    chapters.append('    <section class="chapter" id="question">\n      <h2 class="chapter-title" data-i18n="t.question">%s</h2>\n      <div class="question" id="q">\n        <span class="question-tag" data-i18n="q.tag">%s</span>\n        <h2 data-i18n="q.title">%s</h2>\n        <p class="question-text" data-i18n-html="q.text">%s</p>\n      </div>\n    </section>'
                    % (esc(d['t.question']), esc(d['q.tag']), esc(d['q.title']), esc(s['questions'][lang]).replace('\n', '<br>')))
    hreflang = '\n'.join([
        '  <link rel="alternate" hreflang="zh-CN" href="%ssermons/%s">' % (BASE, s['slug']),
        '  <link rel="alternate" hreflang="en" href="%sen/sermons/%s">' % (BASE, s['slug']),
        '  <link rel="alternate" hreflang="x-default" href="%ssermons/%s">' % (BASE, s['slug'])])
    page = '''<!DOCTYPE html>
<html lang="%s">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%s · mustardseed</title>
<meta name="description" content="%s">
<meta property="og:title" content="%s · mustardseed">
<meta property="og:type" content="article">
<meta property="og:description" content="%s">
<link rel="icon" href="%sfavicon.ico">
<link rel="preconnect" href="https://miaoda.feishu.cn" crossorigin>
<link rel="preconnect" href="https://fastly.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="%ssrc/site.css?v=%s">
<link rel="canonical" href="%s%ssermons/%s">
%s
<link rel="stylesheet" href="https://miaoda.feishu.cn/fonts/css2?family=Noto+Sans:wght@300;400;500;700&amp;family=Noto+Serif:wght@400;600;700&amp;family=Noto+Serif+SC:wght@400;600;700;900&amp;family=Noto+Sans+SC:wght@300;400;500;700&amp;display=swap">
</head>
<body class="page-sermons">
<div class="page">

  <header class="site-header">
    <span class="logo" id="siteLogo"></span>
    <div class="lang-bar" id="langBar" role="group" data-i18n-aria="lang.label" aria-label="语言"></div>
  </header>

  <section class="hero">
    <div class="sprout" aria-hidden="true"></div>
    <h1 data-i18n="hero.title">%s</h1>
    <p class="hero-verse" data-i18n-html="hero.verse">%s</p>
    <div class="hero-rule"></div>
  </section>

  <nav class="site-nav" data-i18n-aria="nav.aria" aria-label="站点导航" id="siteNav"></nav>

  <nav class="chap-nav" data-i18n-aria="chap.aria" aria-label="讲章目录">
%s
  </nav>

  <main>

%s

  </main>

  <footer>
    <nav id="siteNavFoot" class="foot-nav"></nav>mustard<span class="seed">·</span>seed — <span data-i18n="footer.tag">%s</span> <a class="foot-privacy" href="%sprivacy.html" data-i18n="footer.privacy">%s</a> <a class="foot-app" href="%sdownload.html" data-i18n="footer.app">%s</a></footer>

</div>

<script>
(function () {
  var nav = document.querySelector('.chap-nav');
  var chaps = Array.prototype.slice.call(nav.querySelectorAll('.chap'));
  var sections = chaps.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  chaps.forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var target = sections[i];
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var idx = sections.indexOf(entry.target);
          if (idx < 0) return;
          chaps.forEach(function (c) { c.classList.remove('is-active'); });
          chaps[idx].classList.add('is-active');
        }
      });
    }, { rootMargin: '-30%% 0px -60%% 0px', threshold: 0 });
    sections.forEach(function (s) { if (s) io.observe(s); });
  }
})();
</script>

<script>/* ===== 语言字典（%s） ===== */window.I18N = %s;</script>
<script src="%ssrc/i18n.js"></script><script src="%ssrc/shared.js?v=%s"></script>

<audio id="msAudio" src="%smp3/Alleluia.mp3" preload="metadata" loop></audio>

</body>
</html>
''' % (html_lang, esc(title), esc(title), esc(title), esc(title), prefix, prefix, CSS_V,
       BASE, langdir, s['slug'], hreflang, esc(title), verse,
       '\n'.join(chap_links), '\n\n'.join(chapters),
       esc(d['footer.tag']), prefix, esc(d['footer.privacy']), prefix, esc(d['footer.app']),
       lang, json.dumps({lang: d}, ensure_ascii=False), prefix, prefix, SHARED_V, prefix)
    return page


def list_card(s, lang):
    zh = lang == 'zh'
    taghtml = '\n'.join('        <span class="tag" data-i18n="item.%s.tag%d">%s</span>' % (s['id'], i + 1, esc(t))
                        for i, t in enumerate(s['tags'][lang]))
    more = '阅读全文' if zh else 'Read full sermon'
    no = ('讲道 · %d' % s['no']) if zh else ('Sermon · %d' % s['no'])
    return '''    <article class="sermon-card">
      <div class="sermon-no" data-i18n="item.%s.no">%s</div>
      <h2 class="sermon-title" data-i18n="item.%s.title">%s</h2>
      <p class="sermon-verse" data-i18n-html="item.%s.verse">%s</p>
      <p class="sermon-summary" data-i18n="item.%s.summary">%s</p>
      <div class="tags">
%s
      </div>
      <a class="sermon-link" href="%ssermons/%s"><span data-i18n="item.%s.more">%s</span><span class="arrow" aria-hidden="true"></span></a>
    </article>
''' % (s['id'], no, s['id'], esc(s['title'][lang]), s['id'], s['verse'][lang],
       s['id'], esc(s['summary'][lang]), taghtml, '' if zh else '../', s['slug'], s['id'], more)


def item_dict(s, lang):
    zh = lang == 'zh'
    d = {'item.%s.no' % s['id']: ('讲道 · %d' % s['no']) if zh else ('Sermon · %d' % s['no']),
         'item.%s.title' % s['id']: s['title'][lang],
         'item.%s.verse' % s['id']: s['verse'][lang],
         'item.%s.summary' % s['id']: s['summary'][lang],
         'item.%s.more' % s['id']: '阅读全文' if zh else 'Read full sermon'}
    for i, t in enumerate(s['tags'][lang]):
        d['item.%s.tag%d' % (s['id'], i + 1)] = t
    return d


def patch_i18n(path, lang, extra):
    h = open(path, encoding='utf-8').read()
    m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
    d = json.loads(m.group(1))
    key = lang if lang in d else ('zh-CN' if lang == 'zh' else lang)
    d[key].update(extra)
    h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
    open(path, 'w', encoding='utf-8').write(h)


def appdata_item(s):
    body = []
    for sec in s['body']:
        blocks = []
        for b in sec['blocks']:
            if b['type'] == 'verse':
                blocks.append({'type': 'verse',
                               'zh': {'label': b['label']['zh'], 'text': b['zh']},
                               'en': {'label': b['label']['en'], 'text': b['en']}})
            else:
                blocks.append({'type': 'p', 'zh': b['zh'], 'en': b['en']})
        body.append({'id': sec['id'], 'title': sec['title'], 'blocks': blocks})
    return {'id': s['id'], 'no': s['no'], 'slug': s['slug'], 'title': s['title'],
            'verse': s['verse'], 'verseText': s['verseText'], 'verseRef': s['verseRef'],
            'summary': s['summary'], 'tags': s['tags']['zh'], 'body': body,
            'questions': {'tag': {'zh': '思考 · Question', 'en': 'Reflection · Question'},
                          'title': {'zh': '一起想想', 'en': 'Let’s think together'},
                          'text': s['questions']}}


def main():
    # 1 detail pages
    for s in SERMONS:
        for lang in ('zh', 'en'):
            rel = ('sermons/' if lang == 'zh' else 'en/sermons/') + s['slug']
            open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(build_detail(s, lang))
            print('wrote', rel)
    # 2 lists + i18n
    for lang, rel in (('zh', 'sermons.html'), ('en', 'en/sermons.html')):
        p = os.path.join(ROOT, rel)
        h = open(p, encoding='utf-8').read()
        if ('item.%s.title' % SERMONS[0]['id']) not in h:
            cards = ''.join(list_card(s, lang) for s in SERMONS)
            anchor = '<article class="sermon-card">'
            assert h.count(anchor) >= 1
            h = h.replace(anchor, cards + anchor, 1)
            open(p, 'w', encoding='utf-8').write(h)
            print('inserted cards', rel)
        extra = {}
        for s in SERMONS:
            extra.update(item_dict(s, lang))
        patch_i18n(p, lang, extra)
    # 3 index card3 summary
    for lang, rel, old_cnt, new_cnt, old_pre, new_pre in (
            ('zh', 'index.html', '二十篇讲道文字稿合集：',
             '二十二篇讲道文字稿合集：《圣灵带下智慧和能力》、《神透过异梦、异象和人说话》、《话语中的力量》、',
             None, None),
            ('en', 'en/index.html', 'A collection of twenty sermon transcripts: ',
             'A collection of twenty-two sermon transcripts: “The Spirit Brings Wisdom and Power”, “God Speaks Through Dreams, Visions, and People”, “The Power of Words”, ',
             None, None)):
        p = os.path.join(ROOT, rel)
        h = open(p, encoding='utf-8').read()
        m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
        d = json.loads(m.group(1))
        key = lang if lang in d else ('zh-CN' if lang == 'zh' else lang)
        old = d[key]['card3.summary']
        if new_cnt[:6] in old:
            print('index already updated', rel)
            continue
        assert old_cnt in old, '未找到合集计数原文: %s' % rel
        new = old.replace(old_cnt, new_cnt, 1)
        d[key]['card3.summary'] = new
        h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
        open(p, 'w', encoding='utf-8').write(h)
        print('patched index', rel)
    # 4 appdata (both copies)
    for rel in ('appdata/appdata.json', 'app/assets/appdata.json'):
        p = os.path.join(ROOT, rel)
        d = json.load(open(p, encoding='utf-8'))
        ids = {x['id'] for x in d['sermons']['list']}
        add = [appdata_item(s) for s in SERMONS if s['id'] not in ids]
        d['sermons']['list'] = add + d['sermons']['list']
        json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('patched appdata', rel, '+%d' % len(add), 'total', len(d['sermons']['list']))
    # 5 sitemap
    p = os.path.join(ROOT, 'sitemap.xml')
    h = open(p, encoding='utf-8').read()
    urls = ''
    for s in SERMONS:
        for pre in ('', 'en/'):
            u = BASE + pre + 'sermons/' + s['slug']
            if u not in h:
                urls += '  <url><loc>%s</loc><lastmod>%s</lastmod></url>\n' % (u, TODAY)
    h = h.replace('</urlset>', urls + '</urlset>')
    open(p, 'w', encoding='utf-8').write(h)
    print('patched sitemap +%d urls' % urls.count('<url>'))
    # 6 rebuild chat kb
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build_chat_kb.py')], cwd=ROOT, check=True)
    print('chat-kb rebuilt')


if __name__ == '__main__':
    main()
