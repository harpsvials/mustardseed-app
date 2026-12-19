#!/usr/bin/env python3
"""为原先只有简体版的页面（qt / ai / download / jiemo / jiamo）生成 en / ja / ko 三个语言版本。

输入：根目录下的简体页面。输出：<lang>/<page>。
只保留 zh-CN / en / ja / ko 四种语言。
"""
import os, re, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ['en', 'ja', 'ko']
IDX = {'en': 0, 'ja': 1, 'ko': 2}
LANG_ATTR = {'en': 'en', 'ja': 'ja', 'ko': 'ko'}
OG_LOCALE = {'en': 'en_US', 'ja': 'ja_JP', 'ko': 'ko_KR'}


def _norm(s):
    return re.sub(r'\s+', '', s)


def _process_html(seg, tmap, amap):
    parts = re.split(r'(<[^>]+>)', seg)
    out = []
    for p in parts:
        if p.startswith('<'):
            t = p
            for zh, tgt in amap.items():
                if not tgt or zh == tgt:
                    continue
                t = t.replace('="%s"' % zh, '="%s"' % tgt).replace("='%s'" % zh, "='%s'" % tgt)
            out.append(t)
        elif re.search(r'[\u4e00-\u9fff]', p):
            key = _norm(p)
            if key in tmap:
                lead = p[:len(p) - len(p.lstrip())]
                trail = p[len(p.rstrip()):]
                out.append(lead + tmap[key] + trail)
            else:
                out.append(p)
        else:
            out.append(p)
    return ''.join(out)


def translate_markup(src, lang, texts, attrs, js_pairs):
    i = IDX[lang]
    tmap = {_norm(v[0]): v[i + 1] for v in texts}
    amap = {v[0]: v[i + 1] for v in attrs}
    block = re.compile(r'<(script|style)\b([^>]*)>(.*?)</\1>', re.S | re.I)
    out = []
    pos = 0
    for m in block.finditer(src):
        out.append(_process_html(src[pos:m.start()], tmap, amap))
        tag, cattrs, body = m.group(1).lower(), m.group(2), m.group(3)
        if tag == 'script' and 'application/json' not in cattrs and 'src=' not in cattrs:
            for v in sorted(js_pairs, key=lambda x: -len(x[0])):
                k, tgt = v[0], v[i + 1]
                if k != tgt and k in body:
                    body = body.replace(k, tgt)
        out.append('<%s%s>%s</%s>' % (m.group(1), cattrs, body, m.group(1)))
        pos = m.end()
    out.append(_process_html(src[pos:], tmap, amap))
    return ''.join(out)


def prefix_assets(html, lang):
    def rep(m):
        attr, url = m.group(1), m.group(2)
        if url.startswith(('http', '/', '#', 'mailto:', 'tel:', 'data:', 'javascript:')):
            return m.group(0)
        if url.startswith(('assets/', 'dist/', 'src/', 'images/', 'mp3/', 'favicon.ico')):
            return '%s="../%s"' % (attr, url)
        return m.group(0)
    html = re.sub(r'\b(src|href)="([^"]+)"', rep, html)
    # JS 里以字符串形式出现的资源路径
    html = html.replace("'assets/jiamo/jiamo-avatar.png'", "'../assets/jiamo/jiamo-avatar.png'")
    return html


def fix_head(html, lang, page, meta):
    m = meta[lang]
    html = html.replace('<html lang="zh-CN">', '<html lang="%s">' % LANG_ATTR[lang], 1)
    html = re.sub(r'<title>.*?</title>', '<title>%s</title>' % m['title'], html, count=1, flags=re.S)
    html = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda x: x.group(1) + m['desc'] + x.group(2), html, count=1)
    html = re.sub(r'(<meta name="keywords" content=")[^"]*(")', lambda x: x.group(1) + m.get('keywords', '') + x.group(2), html, count=1)
    html = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda x: x.group(1) + m['title'] + x.group(2), html, count=1)
    html = re.sub(r'(<meta property="og:description" content=")[^"]*(")', lambda x: x.group(1) + m['desc'] + x.group(2), html, count=1)
    html = re.sub(r'(<meta property="og:locale" content=")[^"]*(")', lambda x: x.group(1) + OG_LOCALE[lang] + x.group(2), html, count=1)
    html = re.sub(r'(<link rel="canonical" href="https://www\.zhuzhouchurch\.com/)([^"]*)(")',
                  lambda x: x.group(1) + lang + '/' + x.group(2).lstrip('/') + x.group(3), html, count=1)
    return html


def add_hreflang(html, page):
    """在 canonical 之后补 4 语言 alternate 链接（仅当页面原先没有 hreflang）。"""
    if 'rel="alternate" hreflang' in html:
        return html
    base = 'https://www.zhuzhouchurch.com/'
    block = ('\n  <link rel="alternate" hreflang="zh-CN" href="%s%s">'
             '\n  <link rel="alternate" hreflang="en" href="%sen/%s">'
             '\n  <link rel="alternate" hreflang="ja" href="%sja/%s">'
             '\n  <link rel="alternate" hreflang="ko" href="%sko/%s">'
             '\n  <link rel="alternate" hreflang="x-default" href="%s%s">') % (
        base, page, base, page, base, page, base, page, base, page)
    return re.sub(r'(<link rel="canonical"[^>]*>)', lambda x: x.group(1) + block, html, count=1)



DATE_LOC_JS = """<script>/* 日期本地化：把数据源里的“2026年11月27日 · 星期五”转为当前语言写法 */
(function(){var L='__LANG__';var WD={日:0,一:1,二:2,三:3,四:4,五:5,六:6};
var W={'en':['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
'ja':['日曜日','月曜日','火曜日','水曜日','木曜日','金曜日','土曜日'],
'ko':['일요일','월요일','화요일','수요일','목요일','금요일','토요일']};
function fmt(y,m,d,w){if(L==='en'){var s=y+'-'+('0'+m).slice(-2)+'-'+('0'+d).slice(-2);if(w!=null)s+=' · '+W.en[w];return s;}
if(L==='ja'){var s=y+'年'+m+'月'+d+'日';if(w!=null)s+='（'+W.ja[w]+'）';return s;}
var s=y+'년 '+m+'월 '+d+'일';if(w!=null)s+=' ('+W.ko[w]+')';return s;}
var RE=/(\\d{4})\\s*年\\s*(\\d{1,2})\\s*月\\s*(\\d{1,2})\\s*日(?:\\s*[·•]\\s*(星期[日一二三四五六]))?/g;
function rep(t){return t.replace(RE,function(_,y,m,d,w){return fmt(+y,+m,+d,w?WD[w.slice(2)]:null);});}
function walk(n){if(n.nodeType===3){if(n.nodeValue&&n.nodeValue.indexOf('年')>=0){var v=rep(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v;}}
else if(n.nodeType===1){if(n.tagName==='SCRIPT'||n.tagName==='STYLE')return;if(n.attributes)for(var i=0;i<n.attributes.length;i++){var a=n.attributes[i];if(a.value&&a.value.indexOf('年')>=0)a.value=rep(a.value);}for(var c=n.firstChild;c;c=c.nextSibling)walk(c);}}
try{walk(document.body);new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData')walk(m.target);else for(var i=0;i<m.addedNodes.length;i++)walk(m.addedNodes[i]);});}).observe(document.body,{childList:true,subtree:true,characterData:true});}catch(e){}
})();</script>"""

LANG_BAR_CSS = ('<style>\n/* 语言切换（简/英/日/韩）：页头紧凑药丸，与全站语言栏同步 */\n'
                '.ms-langs{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end;align-items:center;'
                'font-size:12px;line-height:1.5;margin:0;padding:0}\n'
                '.ms-langs a{color:inherit;padding:2px 8px;border:1px solid currentColor;border-radius:999px;'
                'text-decoration:none;opacity:.72;white-space:nowrap}\n'
                '.ms-langs a:hover{opacity:1;border-color:#E0AE33;color:#E0AE33}\n'
                '.ms-langs a.on{border-color:#E0AE33;color:#E0AE33;font-weight:600;opacity:1}\n'
                '@media (max-width:640px){.top,.top-in,.dl-header{flex-wrap:wrap}.top .ms-langs,.top-in .ms-langs,.dl-header .ms-langs{flex-basis:100%;justify-content:center;order:9}}\n'
                '@media (min-width:641px){.top .ms-langs{margin:0 4px}}\n'
                '</style>\n')


def langbar(page, cur_lang):
    """cur_lang: 'zh-CN' / 'en' / 'ja' / 'ko' —— 返回四个语言入口链接的 HTML。"""
    items = [('zh-CN', '简体', page), ('en', 'EN', 'en/' + page), ('ja', '日本語', 'ja/' + page), ('ko', '한국어', 'ko/' + page)]
    out = []
    for code, label, target in items:
        if cur_lang == 'zh-CN':
            href = target
        else:
            href = page if code == cur_lang else '../' + target
        on = ' class="on"' if code == cur_lang else ''
        out.append('<a%s href="%s" hreflang="%s">%s</a>' % (on, href, code, label))
    return '<nav class="ms-langs" aria-label="Language">%s</nav>' % ''.join(out)


def inject_css_before_head_end(html):
    if '.ms-langs{' in html:
        return html
    return html.replace('</head>', LANG_BAR_CSS + '</head>', 1)


def patch_en_qt(html):
    """英文灵修页改用 Duranno 英文原版 QT：停掉中文数据源，清空中文占位，追加英文渲染脚本。"""
    # 空 boot，避免先闪出中文占位内容
    html = re.sub(r'(<script type="application/json" id="qt-boot">)[\s\S]*?(</script>)',
                  r'\1{"date":"","topic":"","reading":"","dateLabel":"","weekday":""}\2', html, count=1)
    # 清空静态中文占位文字（由英文脚本填入）
    for pid in ['qtTopic', 'qtSubtitle', 'headDate', 'dateA', 'weekA', 'dateB', 'weekB', 'qtBook', 'qtNum', 'updated']:
        html = re.sub(r'(<(\w+)[^>]*id="%s"[^>]*>)[\s\S]*?(</\2>)' % pid, r'\1\3', html, count=1)
    # 停掉中文数据源（日/韩页仍用中文数据 + 本地化界面）
    html = html.replace("'/api/data?f=qt-data.json'", "'/api/data?f=off.json'")
    html = html.replace("'/qt-data.json?ts='", "'/__off__.json?ts='")
    html = html.replace("'/api/data?f=qt-reflection.json'", "'/api/data?f=off.json'")
    html = html.replace("'qt-reflection-history.json'", "'off-reflection-history.json'")
    html = html.replace("'qt-data-history.json'", "'off-data-history.json'")
    js = open(os.path.join(ROOT, 'tools', 'l10n', 'qt_en.js'), encoding='utf-8').read()
    block = '<script>\n' + js + '\n</script>'
    assert '</body>' in html
    return html.replace('</body>', block + '\n</body>', 1)


QT_LANG_CFG = {
    'ja': {
        'file': 'qt-ja.json', 'historyFile': 'qt-ja-history.json',
        'stalePre': '本日のコンテンツはまだ更新されていません。以下は', 'stalePost': 'の御言葉です。',
        'h3Verses': '今日の聖書', 'h3Reflect': '黙想', 'h3Letter': '神への手紙',
        'h3Scripture': '聖書', 'updPre': '更新：', 'histSrc': '出典：',
        'versePrefix': '聖書：新共同訳（日本聖書協会） · ', 'qtName': 'Duranno · Living Life（英語 QT）',
        'metaSource': '出典：<a href="https://www.duranno.com/livinglife/qt/" target="_blank" rel="noopener">Duranno · Living Life（英語 QT）</a> · 当サイト翻訳',
        'unavailable': '本日の霊修はまだ配信されていません。',
    },
    'ko': {
        'file': 'qt-ko.json', 'historyFile': 'qt-ko-history.json',
        'stalePre': '오늘의 내용은 아직 업데이트되지 않았습니다. 아래는', 'stalePost': '의 말씀입니다.',
        'h3Verses': '오늘의 성경', 'h3Reflect': '묵상', 'h3Letter': '하나님께 드리는 편지',
        'h3Scripture': '성경', 'updPre': '업데이트: ', 'histSrc': '출처:',
        'versePrefix': '성경: 개역개정 (대한성서공회) · ', 'qtName': 'Duranno · Living Life(영어 QT)',
        'metaSource': '출처: <a href="https://www.duranno.com/livinglife/qt/" target="_blank" rel="noopener">Duranno · Living Life(영어 QT)</a> · 본 사이트 번역',
        'unavailable': '오늘의 영적 묵상은 아직 준비되지 않았습니다.',
    },
}


def patch_locale_qt(html, lang):
    """日/韩灵修页：停掉中文数据源，清空中文占位，追加读取 qt-ja/qt-ko.json 的本地化渲染脚本。"""
    html = re.sub(r'(<script type="application/json" id="qt-boot">)[\s\S]*?(</script>)',
                  r'\1{"date":"","topic":"","reading":"","dateLabel":"","weekday":""}\2', html, count=1)
    for pid in ['qtTopic', 'qtSubtitle', 'headDate', 'dateA', 'weekA', 'dateB', 'weekB', 'qtBook', 'qtNum', 'updated']:
        html = re.sub(r'(<(\\w+)[^>]*id="%s"[^>]*>)[\\s\\S]*?(</\\2>)' % pid, r'\1\3', html, count=1)
    html = html.replace("'/api/data?f=qt-data.json'", "'/api/data?f=off.json'")
    html = html.replace("'/qt-data.json?ts='", "'/__off__.json?ts='")
    html = html.replace("'/api/data?f=qt-reflection.json'", "'/api/data?f=off.json'")
    html = html.replace("'qt-reflection-history.json'", "'off-reflection-history.json'")
    html = html.replace("'qt-data-history.json'", "'off-data-history.json'")
    # 静态兜底：经文出处直接写成该语言的通行译本，避免加载前闪出旧的 CKJV 占位文字
    cfg0 = QT_LANG_CFG[lang]
    vlabel = cfg0['versePrefix'] + cfg0['qtName']
    html = re.sub(r'(<p class="qt-verses-src">)[\s\S]*?(</p>)', lambda m: m.group(1) + vlabel + m.group(2), html, count=1)
    js = open(os.path.join(ROOT, 'tools', 'l10n', 'qt_lang.js'), encoding='utf-8').read()
    cfg = json.dumps(QT_LANG_CFG[lang], ensure_ascii=False)
    block = '<script>window.__QT_LANG_CFG__=' + cfg + ';</script>\n<script>\n' + js + '\n</script>'
    assert '</body>' in html
    return html.replace('</body>', block + '\n</body>', 1)


def build(root_page, lang, data, anchor):
    """anchor: 子串，语言栏插在其前面（如 '</footer>' 或 '</section>\n  </div>\n </div>'）。"""
    src = open(os.path.join(ROOT, root_page), encoding='utf-8').read()
    src = re.sub(r'\n?\s*<nav class="ms-langs"[^>]*>.*?</nav>', '', src, flags=re.S)
    src = re.sub(r'<style>\n/\* 语言切换（简/英/日/韩）[^\n]*\*/.*?</style>\n', '', src, flags=re.S)
    page = os.path.basename(root_page)
    html = translate_markup(src, lang, data['texts'], data.get('attrs', []), data.get('js', []))
    html = fix_head(html, lang, page, data['meta'])
    html = add_hreflang(html, page)
    html = prefix_assets(html, lang)
    if page == 'qt.html':
        # 灵修页的语言切换用 shared.js 注入的页头 #langBar，不插 ms-langs
        pass
    else:
        html = inject_css_before_head_end(html)
        assert anchor in html, (root_page, anchor)
        html = html.replace(anchor, langbar(page, lang) + '\n' + anchor, 1)
    if page == 'qt.html' and lang != 'zh-CN':
        if lang == 'en':
            html = patch_en_qt(html)
        else:
            html = patch_locale_qt(html, lang)
        html = html.replace('</body>', DATE_LOC_JS.replace('__LANG__', lang) + '\n</body>', 1)
    outdir = os.path.join(ROOT, lang)
    os.makedirs(outdir, exist_ok=True)
    open(os.path.join(outdir, page), 'w', encoding='utf-8').write(html)
    return os.path.join(lang, page)


if __name__ == '__main__':
    import importlib.util
    mods = {}
    for name in ['download', 'jiemo', 'ai', 'qt']:
        spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, 'tools', 'l10n', name + '.py'))
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); mods[name] = m
    for name, m in mods.items():
        data = {'texts': m.TEXTS, 'attrs': m.ATTRS, 'js': m.JS, 'meta': m.META}
        for lang in LANGS:
            print('built', build(m.PAGE, lang, data, m.ANCHOR))
        # 根目录的简体页面也补上页头语言切换入口（qt 已有 shared.js 注入的 #langBar）
        if name != 'qt':
            rootp = os.path.join(ROOT, m.PAGE)
            html = open(rootp, encoding='utf-8').read()
            html = re.sub(r'\n?\s*<nav class="ms-langs"[^>]*>.*?</nav>', '', html, flags=re.S)
            html = re.sub(r'<style>\n/\* 语言切换（简/英/日/韩）[^\n]*\*/.*?</style>\n', '', html, flags=re.S)
            html = inject_css_before_head_end(html)
            assert m.ANCHOR in html, m.PAGE
            html = html.replace(m.ANCHOR, langbar(m.PAGE, 'zh-CN') + '\n' + m.ANCHOR, 1)
            open(rootp, 'w', encoding='utf-8').write(html)
            print('root langbar synced to', m.PAGE)

    # jiamo.html 是旧地址跳转到 jiemo.html 的小页：为三种语言各放一份
    src = open(os.path.join(ROOT, 'jiamo.html'), encoding='utf-8').read()
    for lang in LANGS:
        html = src.replace('<html lang="zh-CN">', '<html lang="%s">' % lang, 1)
        html = html.replace('https://www.zhuzhouchurch.com/jiemo.html', 'https://www.zhuzhouchurch.com/%s/jiemo.html' % lang)
        open(os.path.join(ROOT, lang, 'jiamo.html'), 'w', encoding='utf-8').write(html)
        print('built', lang + '/jiamo.html')
