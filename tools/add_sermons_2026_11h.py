# -*- coding: utf-8 -*-
"""《成为新造的人》《凡事兴盛》上线，并按原文日期重排 2026 批次（讲道 19–28）。
用法: python3 tools/add_sermons_2026_11h.py
"""
import json, os, re, sys, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from sermons_2026_11h_data import SERMONS
from add_sermons_2026_11c import build_detail, list_card, item_dict, patch_i18n, appdata_item

BASE = 'https://www.zhuzhouchurch.com/'
TODAY = '2026-11-30'

# 按原始讲章日期（新→旧）重排后的编号：19 凡事兴盛(0104) … 28 话语中的力量(0426)
NEW_NO = {'35': 19, '34': 20, '32': 21, '33': 22, '29': 23,
          '30': 24, '31': 25, '26': 26, '28': 27, '27': 28}

MODULES = ['sermons_2026_11_data', 'sermons_2026_11b_data', 'sermons_2026_11c_data',
           'sermons_2026_11d_data', 'sermons_2026_11e_data', 'sermons_2026_11f_data',
           'sermons_2026_11g_data']
DATA_FILES = ['tools/sermons_2026_11%s_data.py' % s for s in ('', 'b', 'c', 'd', 'e', 'f', 'g')]


def collect():
    mods = [__import__(m) for m in MODULES]
    out = []
    for m in mods:
        out.extend(m.SERMONS)
    out.extend(SERMONS)
    return out


def sync_data_no():
    for rel in DATA_FILES:
        p = os.path.join(ROOT, rel)
        h = open(p, encoding='utf-8').read()
        for sid, no in NEW_NO.items():
            h = re.sub(r'("id": "%s",\s*"no": )\d+' % sid, r'\g<1>%d' % no, h)
        open(p, 'w', encoding='utf-8').write(h)
        print('renumbered', rel)


def rebuild_list(lang, rel, all_s):
    p = os.path.join(ROOT, rel)
    h = open(p, encoding='utf-8').read()
    ms = list(re.finditer(r'[ \t]*<article class="sermon-card">.*?</article>\n', h, re.S))
    seen = 0
    new_cards = ''.join(list_card(s, lang) for s in sorted(all_s, key=lambda x: -NEW_NO[x['id']]))
    out, cursor, inserted = [], 0, False
    for m in ms:
        mm = re.search(r'data-i18n="item\.(\d+)\.no"', m.group(0))
        out.append(h[cursor:m.start()])
        if mm and mm.group(1) in NEW_NO:
            seen += 1
            if not inserted:
                out.append(new_cards)
                inserted = True
        else:
            out.append(m.group(0))
        cursor = m.end()
    out.append(h[cursor:])
    assert seen == 8, '已有 2026 卡片数异常: %d' % seen
    h = ''.join(out)
    open(p, 'w', encoding='utf-8').write(h)
    extra = {}
    for s in all_s:
        extra.update(item_dict(s, lang))
    patch_i18n(p, lang, extra)
    print('rebuilt list', rel, 'cards', h.count('<article class="sermon-card">'))


def zh_count(n):
    return '二十八'


def rebuild_index(lang, rel, titles):
    p = os.path.join(ROOT, rel)
    h = open(p, encoding='utf-8').read()
    m = re.search(r'window\.I18N = (\{.*?\});</script>', h, re.S)
    d = json.loads(m.group(1))
    key = lang if lang in d else ('zh-CN' if lang == 'zh' else lang)
    if lang == 'zh':
        s = '二十八篇讲道文字稿合集：' + '、'.join('《%s》' % t for t in titles) + '——经文、摘要与完整讲道文字稿。'
    else:
        s = ('A collection of twenty-eight sermon transcripts: '
             + ', '.join('“%s”' % t for t in titles[:-1]) + ' and “%s”' % titles[-1]
             + ' — with Scripture, summaries, and full sermon transcripts.')
    d[key]['card3.summary'] = s
    h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
    open(p, 'w', encoding='utf-8').write(h)
    print('rebuilt index', rel)


def main():
    all_s = collect()
    assert len(all_s) == 10, len(all_s)
    for s in all_s:
        s['no'] = NEW_NO[s['id']]
    # 1 详情页
    for s in SERMONS:
        for lang in ('zh', 'en'):
            rel = ('sermons/' if lang == 'zh' else 'en/sermons/') + s['slug']
            open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(build_detail(s, lang))
            print('wrote', rel)
    # 2 列表页
    rebuild_list('zh', 'sermons.html', all_s)
    rebuild_list('en', 'en/sermons.html', all_s)
    # 3 appdata
    for rel in ('appdata/appdata.json', 'app/assets/appdata.json'):
        p = os.path.join(ROOT, rel)
        d = json.load(open(p, encoding='utf-8'))
        lst = d['sermons']['list']
        ids = {x['id'] for x in lst}
        for x in lst:
            if x['id'] in NEW_NO:
                x['no'] = NEW_NO[x['id']]
        add = [appdata_item(s) for s in SERMONS if s['id'] not in ids]
        ours = [x for x in lst if x['id'] in NEW_NO] + add
        rest = [x for x in lst if x['id'] not in NEW_NO]
        d['sermons']['list'] = sorted(ours, key=lambda x: -x['no']) + rest
        json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('appdata', rel, 'total', len(d['sermons']['list']))
    # 4 首页合集文案
    d = json.load(open(os.path.join(ROOT, 'appdata/appdata.json'), encoding='utf-8'))
    tz = [x['title']['zh'] for x in d['sermons']['list']]
    te = [x['title']['en'] for x in d['sermons']['list']]
    rebuild_index('zh', 'index.html', tz)
    rebuild_index('en', 'en/index.html', te)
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
    print('sitemap +%d' % urls.count('<url>'))
    sync_data_no()
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build_chat_kb.py')], cwd=ROOT, check=True)
    print('done')


if __name__ == '__main__':
    main()
