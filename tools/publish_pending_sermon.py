#!/usr/bin/env python3
# 把 tools/pending_sermon_31.json 合入 App 数据（幂等，可重复运行）。
# 用途：讲章《耶稣在加利利传福音》定时开放（2026-12-27 17:00 北京时间）。
import datetime
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PENDING = os.path.join(ROOT, "tools", "pending_sermon_31.json")
TARGETS = ["appdata/appdata.json", "app/assets/appdata.json"]
HIDDEN = os.path.join(ROOT, "tools", "hidden_sermons.txt")
SLUG = "耶稣在加利利传福音.html"
INDEX_REPLACEMENTS = {
    "index.html": ("三十篇讲道文字稿合集：", "三十一篇讲道文字稿合集：《耶稣在加利利传福音》、"),
    "en/index.html": ("A collection of thirty sermon transcripts: ",
                      "A collection of thirty-one sermon transcripts: “Jesus Preaches the Gospel in Galilee”, "),
    "ja/index.html": ("三十の説教原稿集：", "三十一の説教原稿集：「イエス、ガリラヤで福音を宣べ伝える」、"),
    "ko/index.html": ("서른 편의 설교 원고 모음: ",
                      "서른한 편의 설교 원고 모음: “예수님, 갈릴리에서 복음을 전하시다” "),
}
LANG_KEY = {"index.html": "zh-CN", "en/index.html": "en", "ja/index.html": "ja", "ko/index.html": "ko"}
MARKERS = ("耶稣在加利利传福音", "Jesus Preaches the Gospel in Galilee",
           "イエス、ガリラヤで福音を宣べ伝える", "예수님, 갈릴리에서 복음을 전하시다")
BASE = "https://www.zhuzhouchurch.com/"


def patch_indexes():
    changed = False
    for rel, (old, new) in INDEX_REPLACEMENTS.items():
        p = os.path.join(ROOT, rel)
        h = open(p, encoding="utf-8").read()
        m = re.search(r"window\.I18N = (\{.*?\});</script>", h, re.S)
        if not m:
            continue
        d = json.loads(m.group(1))
        k = LANG_KEY[rel]
        s = d[k].get("card3.summary", "")
        if not any(x in s for x in MARKERS):
            d[k]["card3.summary"] = s.replace(old, new, 1)
            h = h[:m.start(1)] + json.dumps(d, ensure_ascii=False) + h[m.end(1):]
            open(p, "w", encoding="utf-8").write(h)
            print("index updated", rel)
            changed = True
    return changed


def patch_sitemap():
    p = os.path.join(ROOT, "sitemap.xml")
    if not os.path.exists(p):
        return False
    h = open(p, encoding="utf-8").read()
    if SLUG in h:
        print("sitemap already has sermon")
        return False
    tz = datetime.timezone(datetime.timedelta(hours=8))
    lastmod = datetime.datetime.now(tz).strftime("%Y-%m-%d")
    urls = (
        "  <url><loc>%ssermons/%s</loc><lastmod>%s</lastmod></url>\n"
        "  <url><loc>%sen/sermons/%s</loc><lastmod>%s</lastmod></url>\n"
        "  <url><loc>%sja/sermons/%s</loc><lastmod>%s</lastmod></url>\n"
        "  <url><loc>%sko/sermons/%s</loc><lastmod>%s</lastmod></url>\n"
        % (BASE, SLUG, lastmod, BASE, SLUG, lastmod, BASE, SLUG, lastmod, BASE, SLUG, lastmod)
    )
    h = h.replace("</urlset>", urls + "</urlset>")
    open(p, "w", encoding="utf-8").write(h)
    print("sitemap updated")
    return True


def main():
    entry = json.load(open(PENDING, encoding="utf-8"))
    changed = False
    for rel in TARGETS:
        path = os.path.join(ROOT, rel)
        data = json.load(open(path, encoding="utf-8"))
        items = data["sermons"]["list"]
        if any(e.get("id") == entry["id"] for e in items):
            print(rel, "already published")
            continue
        items.insert(0, entry)
        open(path, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=2))
        print(rel, "published, total", len(items))
        changed = True
    cleared = False
    if os.path.exists(HIDDEN):
        lines = [ln.strip() for ln in open(HIDDEN, encoding="utf-8")]
        kept = [ln for ln in lines if ln and ln != SLUG]
        if len(kept) != len([ln for ln in lines if ln]):
            open(HIDDEN, "w", encoding="utf-8").write("".join(ln + "\n" for ln in kept))
            print("hidden list cleared")
            cleared = True
    web_changed = patch_indexes() | patch_sitemap()
    if changed or cleared or web_changed:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_chat_kb.py")], cwd=ROOT, check=True)
    else:
        print("nothing to do")


if __name__ == "__main__":
    main()