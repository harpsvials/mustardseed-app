# -*- coding: utf-8 -*-
"""新增讲道 31《耶稣在加利利传福音》并设置为 2026-12-27 17:00（北京时间）开放。

用法: python3 tools/add_sermon_31.py
- 生成 4 语言详情页（zh / en / ja / ko）
- 在 4 语言 sermons.html 插入定时隐藏卡片（到点由页内脚本自动显示）
- 在 4 语言 index.html 插入到点自动更新「讲章合集」摘要的脚本
- 生成 App 待发布条目 tools/pending_sermon_31.json
- 将讲章加入 tools/hidden_sermons.txt（暂不进入知识库）
"""
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from sermons_2026_12b_data import SERMON as S

BASE = "https://www.zhuzhouchurch.com/"
PUBLISH_AT = "2026-12-27T17:00:00+08:00"
PUBLISH_MS = "Date.parse('2026-12-27T17:00:00+08:00')"
CACHE = "/tmp/sermon_31_tr_cache.json"

LANGS = ["zh", "en", "ja", "ko"]
PREFIX = {"zh": "../", "en": "../../", "ja": "../../", "ko": "../../"}
JSON_KEY = {"zh": "zh-CN", "en": "en", "ja": "ja", "ko": "ko"}
HTML_LANG = {"zh": "zh-CN", "en": "en", "ja": "ja", "ko": "ko"}

TITLE = {
    "zh": S["title"]["zh"],
    "en": S["title"]["en"],
    "ja": "イエス、ガリラヤで福音を宣べ伝える",
    "ko": "예수님, 갈릴리에서 복음을 전하시다",
}
TAGS = {
    "zh": S["tags"],
    "en": ["Repentance", "Calling disciples", "Authority", "Preaching the gospel"],
    "ja": ["悔い改め", "弟子を召す", "権威", "福音を宣べ伝える"],
    "ko": ["회개", "제자 부르심", "권위", "복음 전파"],
}
MORE = {"zh": "阅读全文", "en": "Read the full text", "ja": "全文を読む", "ko": "전체 글 읽기"}
NO = {"zh": "讲道 · 31", "en": "Sermon · 31", "ja": "講道 · 31", "ko": "설교 · 31"}
CHAP_ARIA = {"zh": "讲章目录", "en": "Sermon outline", "ja": "説教の目次", "ko": "설교 목차"}
COMMON = {
    "zh": {
        "footer.tag": "让每个分享都像种子，落进土壤",
        "footer.privacy": "隐私政策",
        "footer.app": "App 下载",
        "contact.label": "支持与合作",
    },
    "en": {
        "footer.tag": "Let every sharing be a seed falling into soil",
        "footer.privacy": "Privacy",
        "footer.app": "Get the App",
        "contact.label": "Support & Partner",
    },
    "ja": {
        "footer.tag": "すべての分かち合いが、種のように土に落ちますように",
        "footer.privacy": "プライバシーポリシー",
        "footer.app": "アプリのダウンロード",
        "contact.label": "サポート・協力",
    },
    "ko": {
        "footer.tag": "모든 나눔이 씨앗처럼 흙에 떨어지기를",
        "footer.privacy": "개인정보 처리방침",
        "footer.app": "앱 다운로드",
        "contact.label": "후원 및 협력",
    },
}
LOCK_TEXT = {
    "zh": "此讲章将于 2026 年 12 月 27 日 17:00 开放",
    "en": "This sermon will be available on December 27, 2026 at 17:00 (Beijing time).",
    "ja": "この説教は 2026 年 12 月 27 日 17:00（北京時間）に公開されます。",
    "ko": "이 설교는 2026년 12월 27일 17:00(베이징 시간)에 공개됩니다.",
}
INDEX_OLD_NEW = {
    "zh": ("三十篇讲道文字稿合集：", "三十一篇讲道文字稿合集：《耶稣在加利利传福音》、"),
    "en": ("A collection of thirty sermon transcripts: ",
           "A collection of thirty-one sermon transcripts: “Jesus Preaches the Gospel in Galilee”, "),
    "ja": ("三十の説教原稿集：", "三十一の説教原稿集：「イエス、ガリラヤで福音を宣べ伝える」、"),
    "ko": ("서른 편의 설교 원고 모음: ", "서른한 편의 설교 원고 모음: “예수님, 갈릴리에서 복음을 전하시다” "),
}
BOOK_JA = {
    "马可福音": "マルコの福音書",
    "罗马书": "ローマ人への手紙",
    "约翰一书": "ヨハネの第一の手紙",
    "马太福音": "マタイの福音書",
}
BOOK_KO = {
    "马可福音": "마가복음",
    "罗马书": "로마서",
    "约翰一书": "요한일서",
    "马太福音": "마태복음",
}

TAG_RE = re.compile(r"<[^>]+>")

VERSE_OVERRIDE = {
    "ja": [
        "【マルコ1:14】ヨハネが捕らえられた後、イエスはガリラヤに来て、神の福音を宣べ伝え、<br>【マルコ1:15】「時は満ち、神の国は近づいた。悔い改めて、福音を信じなさい」と言われた。",
        "【ローマ7:24】私は本当に惨めな者です。この死のからだから、誰が私を救い出してくれるでしょうか。",
        "【ヨハネの手紙一1:9】もし私たちが自分の罪を告白するなら、神は真実で正しい方なので、私たちの罪を赦し、すべての不義から私たちを清めてくださいます。",
        "【マルコ1:24】「ナザレのイエスよ、私たちとあなたと何の関係があるのですか。私たちを滅ぼしに来たのですか。あなたが誰であるか、私は知っています。あなたは神の聖なる方です。」",
        "【マルコ1:27】みんな驚いて、互いに言い合った。「これはどういうことだ。新しい教えだ。権威をもって汚れた霊に命じると、彼らも従うのか。」",
        "【マタイ8:9】私も人の下に置かれた者であり、私の下にも兵士たちがいます。この者に『行け』と言えば行き、あちらに『来い』と言えば来ます。私の僕に『これをせよ』と言えば、そのとおりにします。",
        "【マルコ1:38】イエスは彼らに言われた。「近くのほかの村々へも行って、そこでも宣べ伝えよう。私はそのために出て来たのだから。」",
    ],
    "ko": [
        "【막 1:14】요한이 잡힌 후 예수께서 갈릴리에 오셔서 하나님의 복음을 전파하여<br>【막 1:15】이르시되 “때가 찼고 하나님의 나라가 가까이 왔으니 회개하고 복음을 믿으라” 하시니라.",
        "【롬 7:24】나는 참으로 곤고한 사람이로다. 누가 이 죽을 몸에서 나를 건져내겠는가?",
        "【요일 1:9】만일 우리가 우리 죄를 자백하면 그는 미쁘시고 의로우사 우리 죄를 사하시며 모든 불의에서 우리를 깨끗하게 하실 것이요.",
        "【막 1:24】“나사렛 예수여 우리가 당신과 무슨 상관이 있습니까? 우리를 멸하러 왔습니까? 당신이 누구인지 내가 압니다. 당신은 하나님의 거룩한 자입니다.”",
        "【막 1:27】모두 놀라서 서로 물어 이르되 “이게 어찌 된 일입니까? 새로운 교훈입니다. 그가 권위를 가지고 더러운 귀신에게 명하니 귀신들도 그에게 복종합니다.”",
        "【마 8:9】나는 남의 지휘 아래 있는 사람이요, 내 아래에도 군사들이 있습니다. 이에게 ‘가라’ 하면 가고, 저에게 ‘오라’ 하면 오며, 내 종에게 ‘이것을 하라’ 하면 합니다.",
        "【막 1:38】예수께서 이르시되 “우리가 다른 가까운 마을들로 가자. 거기서도 전도하리니 내가 이를 위하여 왔노라.”",
    ],
}


def esc(s):
    return html.escape(str(s), quote=False)


def protect(s):
    tags = []

    def rep(m):
        tags.append(m.group(0))
        return "§T%d§" % (len(tags) - 1)

    return TAG_RE.sub(rep, str(s)), tags


def restore(s, tags):
    for i, t in enumerate(tags):
        s = s.replace("§T%d§" % i, t)
    return s


def load_cache():
    if os.path.exists(CACHE):
        try:
            return json.load(open(CACHE, encoding="utf-8"))
        except Exception:
            pass
    return {}


def gtranslate(text, tl):
    pair = "zh-CN|" + ("ja" if tl == "ja" else "ko")
    url = ("https://api.mymemory.translated.net/get?q=%s&langpair=%s&de=xiaodongdaniel@icloud.com"
           % (urllib.parse.quote(text), urllib.parse.quote(pair)))
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=45) as r:
        j = json.loads(r.read().decode("utf-8"))
    if j.get("quotaFinished"):
        raise RuntimeError("mymemory quota finished")
    out = (j.get("responseData") or {}).get("translatedText", "")
    if not out or out.upper().startswith("MYMEMORY WARNING"):
        raise RuntimeError("mymemory bad response: " + str(j)[:160])
    return out


def translate_plain(text, tl, cache):
    """按句切分长段落，逐段调用翻译接口，保留 HTML 标签与基本空白。"""
    if not isinstance(text, str) or not text.strip():
        return text
    ck = tl + "\u0001" + text
    if ck in cache and cache[ck]:
        return cache[ck]
    protected, tags = protect(text)

    def blen(s):
        return len(s.encode("utf-8"))

    # MyMemory 单次请求正文上限约 500 字节；中文按 400 字节切分，尽量在句末断开
    if blen(protected) <= 400:
        chunks = [protected]
    else:
        parts = [x for x in re.split(r"(?<=[。！？；])", protected) if x]
        chunks, buf = [], ""
        for part in parts:
            if buf and blen(buf + part) > 400:
                chunks.append(buf)
                buf = part
            else:
                buf += part
        if buf:
            chunks.append(buf)
        # 极端长句兜底：按字符硬切
        fixed = []
        for c in chunks:
            while blen(c) > 460:
                cut = len(c) // 2
                fixed.append(c[:cut])
                c = c[cut:]
            fixed.append(c)
        chunks = fixed
    outs = []
    for c in chunks:
        if not re.search(r"[\u4e00-\u9fff]", c):
            outs.append(c)
            continue
        last = None
        for attempt in range(4):
            try:
                outs.append(gtranslate(c, tl))
                last = None
                break
            except Exception as e:
                last = e
                time.sleep(1.2 * (attempt + 1))
        if last is not None:
            raise RuntimeError("translate failed %s: %r" % (tl, last))
    out = restore("".join(outs), tags)
    cache[ck] = out
    return out


def localize_label(lang, zh_label):
    if lang == "zh":
        return zh_label
    if lang == "en":
        return zh_label  # 英文标签另有显式字段，不走这里
    prefix = "聖書 · " if lang == "ja" else "성경 · "
    s = zh_label.replace("圣经 · ", "")
    book_map = BOOK_JA if lang == "ja" else BOOK_KO
    for zh_book, local_book in book_map.items():
        s = s.replace(zh_book, local_book)
    return prefix + s


def translate_all():
    cache = load_cache()
    jobs = []
    texts = []
    texts.append(S["verse"]["zh"])
    texts.append(S["summary"]["zh"])
    for sec in S["body"]:
        texts.append(sec["title"]["zh"])
        for b in sec["blocks"]:
            if b["type"] == "verse":
                texts.append(b["zh"]["text"])
            else:
                texts.append(b["zh"])
    # 去重并去除已有译文
    seen = set()
    uniq = []
    for t in texts:
        if t in seen:
            continue
        seen.add(t)
        for tl in ("ja", "ko"):
            ck = tl + "\u0001" + t
            if not cache.get(ck):
                uniq.append((ck, t, tl))
    print("translation jobs:", len(uniq), "cached:", len(cache), flush=True)
    if uniq:
        done = 0
        with ThreadPoolExecutor(max_workers=3) as ex:
            futs = [ex.submit(translate_plain, t, tl, cache) for ck, t, tl in uniq]
            for fu in futs:
                fu.result()
                done += 1
                if done % 10 == 0:
                    print("translated", done, "/", len(uniq), flush=True)
        json.dump(cache, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False)
    return cache


def text_for(lang, zh, en, cache):
    if lang == "zh":
        return zh
    if lang == "en":
        return en
    return translate_plain(zh, lang, cache)


def build_i18n(lang, cache):
    d = {}
    d["title"] = TITLE[lang] + " · mustardseed"
    d["chap.aria"] = CHAP_ARIA[lang]
    d["hero.title"] = TITLE[lang]
    d["hero.verse"] = text_for(lang, S["verse"]["zh"], S["verse"]["en"], cache)
    verse_no = 0
    for sidx, sec in enumerate(S["body"]):
        sid = sec["id"]
        st = text_for(lang, sec["title"]["zh"], sec["title"]["en"], cache)
        d["chap." + sid] = st
        d["t." + sid] = st
        pi = vi = 0
        for b in sec["blocks"]:
            if b["type"] == "verse":
                vi += 1
                key = "v.%s.%d" % (sid, vi)
                if lang == "zh":
                    lab, txt = b["zh"]["label"], b["zh"]["text"]
                elif lang == "en":
                    lab, txt = b["en"]["label"], b["en"]["text"]
                else:
                    lab = localize_label(lang, b["zh"]["label"])
                    txt = VERSE_OVERRIDE[lang][verse_no]
                verse_no += 1
                d[key + ".label"] = lab
                d[key + ".text"] = txt
            else:
                pi += 1
                key = "p.%s.%d" % (sid, pi)
                if b["type"] == "sub":
                    key = "sub.%s.%d" % (sid, pi)
                    d[key] = text_for(lang, b["zh"], b["en"], cache)
                else:
                    d[key] = text_for(lang, b["zh"], b["en"], cache)
    d.update(COMMON[lang])
    return d


def build_detail(lang, cache):
    zh_tpl = os.path.join(ROOT, "sermons", "预备道路显明救主.html")
    h = open(zh_tpl, encoding="utf-8").read()
    prefix = PREFIX[lang]
    d = build_i18n(lang, cache)
    title = TITLE[lang]
    verse_html = d["hero.verse"]

    # 语言与标题/元信息
    h = h.replace('<html lang="zh-CN">', '<html lang="%s">' % HTML_LANG[lang], 1)
    h = re.sub(r"<title>.*?</title>", "<title>%s · mustardseed</title>" % esc(title), h, count=1, flags=re.S)
    h = re.sub(r'<meta name="description" content="[^"]*">',
               '<meta name="description" content="%s">' % title, h, count=1)
    h = re.sub(r'<meta property="og:title" content="[^"]*">',
               '<meta property="og:title" content="%s · mustardseed">' % title, h, count=1)
    h = re.sub(r'<meta property="og:description" content="[^"]*">',
               '<meta property="og:description" content="%s">' % title, h, count=1)

    # 静态资源相对路径
    if lang != "zh":
        h = h.replace('href="../favicon.ico"', 'href="../../favicon.ico"')
        h = h.replace('href="../src/', 'href="../../src/')
        h = h.replace('src="../src/', 'src="../../src/')
        h = h.replace('src="../mp3/', 'src="../../mp3/')
        h = h.replace('href="../privacy.html"', 'href="../../privacy.html"')
        h = h.replace('href="../download.html"', 'href="../../download.html"')

    # canonical + hreflang
    slug = S["slug"]
    hreflang = "\n".join([
        '<link rel="canonical" href="%s%ssermons/%s">' % (BASE, (lang + "/") if lang != "zh" else "", slug),
        '  <link rel="alternate" hreflang="zh-CN" href="%ssermons/%s">' % (BASE, slug),
        '  <link rel="alternate" hreflang="en" href="%sen/sermons/%s">' % (BASE, slug),
        '  <link rel="alternate" hreflang="ja" href="%sja/sermons/%s">' % (BASE, slug),
        '  <link rel="alternate" hreflang="ko" href="%sko/sermons/%s">' % (BASE, slug),
        '  <link rel="alternate" hreflang="x-default" href="%ssermons/%s">' % (BASE, slug),
    ])
    h = re.sub(r'<link rel="canonical" href="[^"]*">.*?hreflang="x-default" href="[^"]*">',
               hreflang, h, count=1, flags=re.S)

    # hero
    h = re.sub(r'<h1 data-i18n="hero.title">.*?</h1>',
               '<h1 data-i18n="hero.title">%s</h1>' % esc(title), h, count=1, flags=re.S)
    h = re.sub(r'<p class="hero-verse" data-i18n-html="hero.verse">.*?</p>',
               '<p class="hero-verse" data-i18n-html="hero.verse">%s</p>' % verse_html, h, count=1, flags=re.S)

    # 章节导航与正文
    chap_links, chapters = [], []
    for sidx, sec in enumerate(S["body"]):
        sid = sec["id"]
        st = d["chap." + sid]
        chap_links.append(
            '    <a class="chap%s" href="#%s" data-i18n="chap.%s">%s</a>'
            % (" is-active" if sidx == 0 else "", sid, sid, esc(st))
        )
        inner = []
        pi = vi = 0
        for b in sec["blocks"]:
            typ = b["type"]
            if typ == "verse":
                vi += 1
                key = "v.%s.%d" % (sid, vi)
                lab = d[key + ".label"]
                txt = d[key + ".text"]
                inner.append(
                    '      <blockquote class="verse">\n'
                    '        <div class="verse-label" data-i18n="%s.label">%s</div>\n'
                    '        <p class="verse-text" data-i18n="%s.text">%s</p>\n'
                    '      </blockquote>' % (key, esc(lab), key, txt)
                )
            elif typ == "sub":
                pi += 1
                key = "sub.%s.%d" % (sid, pi)
                inner.append('      <h3 class="chapter-sub" data-i18n="%s">%s</h3>' % (key, esc(d[key])))
            else:
                pi += 1
                key = "p.%s.%d" % (sid, pi)
                inner.append('      <p class="para" data-i18n-html="%s">%s</p>' % (key, d[key]))
        chapters.append(
            '    <section class="chapter" id="%s">\n'
            '      <h2 class="chapter-title" data-i18n="t.%s">%s</h2>\n'
            '%s\n'
            '    </section>' % (sid, sid, esc(st), "\n".join(inner))
        )
    h = re.sub(r'(<nav class="chap-nav"[^>]*>\n).*?(\n  </nav>)',
               lambda m: m.group(1) + "\n".join(chap_links) + m.group(2),
               h, count=1, flags=re.S)
    h = re.sub(r"<main>.*?</main>",
               "<main>\n\n" + "\n\n".join(chapters) + "\n\n  </main>",
               h, count=1, flags=re.S)

    # 字典
    h = re.sub(r"window\.I18N = \{.*?\};</script>",
               lambda m: "window.I18N = " + json.dumps({JSON_KEY[lang]: d}, ensure_ascii=False) + ";</script>",
               h, count=1, flags=re.S)
    # 清除遗留定时脚本
    h = re.sub(r"\n?<script>/\* 定时开放.*?</script>", "", h, flags=re.S)

    # 详情页本身在开放前锁住
    lock = (
        '\n<script>/* 定时开放：2026-12-27 17:00（北京时间） */\n'
        '(function(){var t=%s;if(Date.now()>=t)return;'
        'document.addEventListener("DOMContentLoaded",function(){'
        'var p=document.querySelector(".page");if(p)p.style.display="none";'
        'var n=document.createElement("div");n.setAttribute("role","status");'
        'n.style.cssText="max-width:640px;margin:18vh auto;padding:24px 20px;text-align:center;'
        'font-family:inherit;font-size:17px;line-height:1.8;color:#2f3b33";'
        'n.textContent=%s;document.body.appendChild(n);});})();\n'
        '</script>\n' % (PUBLISH_MS, json.dumps(LOCK_TEXT[lang], ensure_ascii=False))
    )
    h = h.replace('<div class="page">', lock + '<div class="page">', 1)

    prefix_dir = "" if lang == "zh" else lang + "/"
    out_rel = prefix_dir + "sermons/" + S["slug"]
    out_path = os.path.join(ROOT, out_rel)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    open(out_path, "w", encoding="utf-8").write(h)
    print("wrote", out_rel)


def list_card(lang, cache):
    d = build_i18n(lang, cache)
    szh = S["summary"]["zh"]
    sen = S["summary"]["en"]
    summary = text_for(lang, szh, sen, cache)
    verse = d["hero.verse"]
    sid = S["id"]
    taghtml = "\n".join(
        '        <span class="tag" data-i18n="item.%s.tag%d">%s</span>' % (sid, i + 1, esc(TAGS[lang][i]))
        for i in range(len(TAGS[lang]))
    )
    return (
        '    <article class="sermon-card" hidden data-publish-at="%s">\n'
        '      <div class="sermon-no" data-i18n="item.%s.no">%s</div>\n'
        '      <h2 class="sermon-title" data-i18n="item.%s.title">%s</h2>\n'
        '      <p class="sermon-verse" data-i18n-html="item.%s.verse">%s</p>\n'
        '      <p class="sermon-summary" data-i18n="item.%s.summary">%s</p>\n'
        '      <div class="tags">\n%s\n      </div>\n'
        '      <a class="sermon-link" href="sermons/%s"><span data-i18n="item.%s.more">%s</span><span class="arrow" aria-hidden="true"></span></a>\n'
        '    </article>\n\n'
        % (PUBLISH_AT, sid, esc(NO[lang]), sid, esc(TITLE[lang]), sid, verse,
           sid, esc(summary), taghtml, S["slug"], sid, esc(MORE[lang]))
    )


def patch_list(lang, cache):
    rel = "sermons.html" if lang == "zh" else lang + "/sermons.html"
    p = os.path.join(ROOT, rel)
    h = open(p, encoding="utf-8").read()
    sid = S["id"]
    if 'data-i18n="item.%s.no"' % sid not in h:
        marker = '    <div class="sermon-list">\n'
        if marker not in h:
            # 某些语言页面的 div 缩进不同
            marker = re.search(r'[ \t]*<div class="sermon-list">\n', h).group(0)
        h = h.replace(marker, marker + list_card(lang, cache), 1)
        print("inserted card", rel)
    # 更新字典
    m = re.search(r"window\.I18N = (\{.*?\});</script>", h, re.S)
    d = json.loads(m.group(1))
    k = JSON_KEY[lang]
    summary = text_for(lang, S["summary"]["zh"], S["summary"]["en"], cache)
    extra = {
        "item.%s.no" % sid: NO[lang],
        "item.%s.title" % sid: TITLE[lang],
        "item.%s.verse" % sid: build_i18n(lang, cache)["hero.verse"],
        "item.%s.summary" % sid: summary,
        "item.%s.more" % sid: MORE[lang],
    }
    for i, t in enumerate(TAGS[lang]):
        extra["item.%s.tag%d" % (sid, i + 1)] = t
    d[k].update(extra)
    h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
    # 通用定时显示脚本：到点自动显示所有 data-publish-at 卡片
    h = re.sub(r"\n?<script>/\* 定时开放.*?</script>\n?", "\n", h, flags=re.S)
    reveal = (
        '\n<script>/* 定时开放：所有 [data-publish-at] 卡片到点自动显示 */\n'
        '/* 2026-12-27 17:00（北京时间）开放《耶稣在加利利传福音》 */\n'
        '(function(){function show(){var now=Date.now();var e=document.querySelectorAll("[data-publish-at]");'
        'for(var i=0;i<e.length;i++){if(now>=Date.parse(e[i].getAttribute("data-publish-at"))){e[i].hidden=false;}}}'
        'show();setInterval(show,30000);})();\n'
        '</script>\n'
    )
    if "all [data-publish-at] cards" not in h:
        h = h.replace("</body>", reveal + "</body>", 1)
    open(p, "w", encoding="utf-8").write(h)
    print("patched list", rel)


def patch_index(lang):
    rel = "index.html" if lang == "zh" else lang + "/index.html"
    p = os.path.join(ROOT, rel)
    h = open(p, encoding="utf-8").read()
    old, new = INDEX_OLD_NEW[lang]
    k = JSON_KEY[lang]
    # 移除旧的同名定时脚本
    h = re.sub(r"\n?<script>/\* 定时更新首页讲章合集摘要.*?</script>", "", h, flags=re.S)
    script = (
        '\n<script>/* 定时更新首页讲章合集摘要：2026-12-27 17:00（北京时间） */\n'
        '(function(){var t=%s;var d=window.I18N&&window.I18N[%s];if(!d)return;'
        'function upd(){var s=d["card3.summary"]||"";if(s.indexOf(%s)<0){d["card3.summary"]=s.replace(%s,%s);}}'
        'if(Date.now()>=t){upd();}else{setTimeout(function(){location.reload();},t-Date.now()+800);}})();\n'
        '</script>'
        % (PUBLISH_MS, json.dumps(k), json.dumps(TITLE[lang], ensure_ascii=False),
           json.dumps(old, ensure_ascii=False), json.dumps(new, ensure_ascii=False))
    )
    # 放在语言字典脚本之后（同一行结尾的 </script> 之后）
    m = re.search(r"window\.I18N = \{.*?\};</script>", h, re.S)
    if not m:
        raise RuntimeError("no I18N in " + rel)
    h = h[:m.end()] + script + h[m.end():]
    open(p, "w", encoding="utf-8").write(h)
    print("patched index", rel)


def pending_appdata_item():
    body = []
    for sec in S["body"]:
        blocks = []
        for b in sec["blocks"]:
            typ = b["type"]
            if typ == "verse":
                blocks.append({"type": "verse", "zh": b["zh"], "en": b["en"]})
            else:
                blocks.append({"type": typ, "zh": b["zh"], "en": b["en"]})
        body.append({"id": sec["id"], "title": sec["title"], "blocks": blocks})
    return {
        "id": S["id"],
        "no": S["no"],
        "slug": S["slug"],
        "title": S["title"],
        "verse": S["verse"],
        "verseText": S["verseText"],
        "verseRef": S["verseRef"],
        "summary": S["summary"],
        "tags": S["tags"],
        "body": body,
        "questions": None,
    }


def main():
    cache = translate_all()
    for lang in LANGS:
        build_detail(lang, cache)
    for lang in LANGS:
        patch_list(lang, cache)
    for lang in LANGS:
        patch_index(lang)

    pending_path = os.path.join(ROOT, "tools", "pending_sermon_31.json")
    json.dump(pending_appdata_item(), open(pending_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("wrote tools/pending_sermon_31.json")

    hidden_path = os.path.join(ROOT, "tools", "hidden_sermons.txt")
    lines = [ln.strip() for ln in open(hidden_path, encoding="utf-8") if ln.strip()] if os.path.exists(hidden_path) else []
    if S["slug"] not in lines:
        lines.append(S["slug"])
        open(hidden_path, "w", encoding="utf-8").write("".join(ln + "\n" for ln in lines))
    print("hidden list:", lines)

    # 首页/列表提前可用，知识库暂不收录新讲章（hidden_sermons 生效）
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_chat_kb.py")], cwd=ROOT, check=True)


if __name__ == "__main__":
    main()