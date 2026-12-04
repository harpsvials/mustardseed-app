#!/usr/bin/env python3
# 把 tools/pending_sermon_29.json 合入 App 数据（幂等，可重复运行）。
# 用途：讲章《圣经中十一和奉献》定时开放（2026-12-06 08:00 北京时间）。
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PENDING = os.path.join(ROOT, "tools", "pending_sermon_29.json")
TARGETS = ["appdata/appdata.json", "app/assets/appdata.json"]
HIDDEN = os.path.join(ROOT, "tools", "hidden_sermons.txt")
SLUG = "圣经中十一和奉献.html"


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
    if changed or cleared:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_chat_kb.py")], cwd=ROOT, check=True)
    else:
        print("nothing to do")


if __name__ == "__main__":
    main()
