# -*- coding: utf-8 -*-
"""把《要成为传福音的教会》同步到网站(zh/en)与 App(appdata)，并重建 chat-kb。
用法: python3 tools/add_sermons_2026_11e.py
"""
import json, os, re, sys, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sermons_2026_11e_data import SERMONS
from add_sermons_2026_11c import build_detail, list_card, item_dict, patch_i18n, appdata_item

BASE = 'https://www.zhuzhouchurch.com/'
TODAY = '2026-11-30'


def main():
    for s in SERMONS:
        for lang in ('zh', 'en'):
            rel = ('sermons/' if lang == 'zh' else 'en/sermons/') + s['slug']
            open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(build_detail(s, lang))
            print('wrote', rel)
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
    for lang, rel, old_cnt, new_cnt, new_title in (
            ('zh', 'index.html', '二十三篇讲道文字稿合集：',
             '二十四篇讲道文字稿合集：', '《要成为传福音的教会》、'),
            ('en', 'en/index.html', 'A collection of twenty-three sermon transcripts: ',
             'A collection of twenty-four sermon transcripts: ', '“Becoming a Church That Evangelizes”, ')):
        p = os.path.join(ROOT, rel)
        h = open(p, encoding='utf-8').read()
        m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
        d = json.loads(m.group(1))
        key = lang if lang in d else ('zh-CN' if lang == 'zh' else lang)
        old = d[key]['card3.summary']
        if new_title in old:
            print('index already updated', rel)
            continue
        assert old_cnt in old, '未找到合集计数原文: %s' % rel
        d[key]['card3.summary'] = old.replace(old_cnt, new_cnt + new_title, 1)
        h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
        open(p, 'w', encoding='utf-8').write(h)
        print('patched index', rel)
    for rel in ('appdata/appdata.json', 'app/assets/appdata.json'):
        p = os.path.join(ROOT, rel)
        d = json.load(open(p, encoding='utf-8'))
        ids = {x['id'] for x in d['sermons']['list']}
        add = [appdata_item(s) for s in SERMONS if s['id'] not in ids]
        d['sermons']['list'] = add + d['sermons']['list']
        json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('patched appdata', rel, '+%d' % len(add), 'total', len(d['sermons']['list']))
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
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build_chat_kb.py')], cwd=ROOT, check=True)
    print('chat-kb rebuilt')


if __name__ == '__main__':
    main()
