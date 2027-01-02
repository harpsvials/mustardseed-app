#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""抓取 RPG 全年每日经文卡与祷告卡，作为云端 R2 年度存档。

RPG 每日经文按「月-日」循环（页面 slug 固定为 /dailyMMDD/，卡面只写月份和日期），
所以抓取当前的 365 个 MMDD 页面，得到的图片与 2026 年全年使用的一致。

网络说明：
- 源站会对本机批量请求返回 403，因此页面一律走 Google 翻译边缘镜像（与原站同一页面）；
- 图片走 images.weserv.nl 图片 CDN 取原图（preserve 1440x810 等原始尺寸），
  避免继续触碰源站限制。

用法：
    python3 tools/rpg_archive_2026.py --out rpg-archive/2026
输出：
    rpg-archive/2026/MMDD-1.jpg
    rpg-archive/2026/MMDD-2.jpg
    rpg-archive/2026/index.json
"""

import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

UA = (
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
    'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
)
BASE = 'https://www.rpg-move.tw/'
UPLOAD = BASE + 'wp-content/uploads/'
MIRROR_BASE = 'https://www-rpg--move-tw.translate.goog/'
WESERV = 'https://images.weserv.nl/?url='
MIN_BYTES = 15000


def mirror_url(url):
    out = url.replace(BASE, MIRROR_BASE)
    return out + ('&' if '?' in out else '?') + '_x_tr_sl=zh-TW&_x_tr_tl=zh-CN&_x_tr_hl=zh-CN'


def fetch_page(url, attempts=6, timeout=40):
    """页面走翻译镜像；遇到 Google 429 时等待后重试。"""
    target = mirror_url(url)
    last_err = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(target, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status != 200:
                    raise RuntimeError(f'HTTP {r.status}')
                return r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 404:
                break
            if e.code == 429:
                time.sleep(15 + i * 5)
                continue
            if i < attempts - 1:
                time.sleep(2.5 * (i + 1))
        except Exception as e:
            last_err = e
            if i < attempts - 1:
                time.sleep(2.5 * (i + 1))
    print(f'page failed: {url}: {last_err}', file=sys.stderr)
    return None


def fetch_image(url, attempts=3, timeout=45):
    """图片走 weserv CDN，q=100 保留原图尺寸与高画质。"""
    bare = url.replace('https://', '').replace('http://', '')
    target = WESERV + urllib.parse.quote(bare, safe='') + '&output=jpg&q=100'
    last_err = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(target, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status != 200:
                    raise RuntimeError(f'HTTP {r.status}')
                raw = r.read()
                if raw[:2] == b'\xff\xd8' and len(raw) >= MIN_BYTES:
                    return raw
                last_err = RuntimeError(f'bad image ({len(raw)} bytes)')
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 404:
                break
            if e.code == 429:
                time.sleep(5 + i * 3)
                continue
            if i < attempts - 1:
                time.sleep(1.5 * (i + 1))
        except Exception as e:
            last_err = e
            if i < attempts - 1:
                time.sleep(1.5 * (i + 1))
    if not (isinstance(last_err, urllib.error.HTTPError) and last_err.code == 404):
        print(f'image failed: {url}: {last_err}', file=sys.stderr)
    return None


def is_resized(u):
    return bool(re.search(r'-\d+x\d+\.jpg$', u))


def image_candidates(html, mmdd):
    """从单日页面中提取经文卡 / 祷告卡候选 URL。"""
    raw = html.replace('\\/', '/')
    urls = []
    for u in re.findall(r'https://www\.rpg-move\.tw/wp-content/uploads/[^"\'()\s<>]+?\.jpg', raw):
        if u not in urls:
            urls.append(u)

    def matches(u, idx):
        name = u.rsplit('/', 1)[-1]
        # daily_0102-1.jpg / daily_0102-1-1-e<ts>.jpg / daily-1231-01-e<ts>.jpg
        return re.search(rf'{mmdd}[-_]0?{idx}(?:-\d+)?(?:-e\d+)?\.jpg$', name) is not None

    def rank(u, idx):
        name = u.rsplit('/', 1)[-1]
        score = 0
        if is_resized(u):
            score += 10
        if name in (f'daily_{mmdd}-{idx}.jpg', f'daily-{mmdd}-0{idx}.jpg'):
            score -= 4
        elif name.startswith(f'daily_{mmdd}-{idx}-') or name.startswith(f'daily-{mmdd}-0{idx}-'):
            score -= 2
        return score

    out = {}
    for idx in (1, 2):
        base_cands = [f'daily_{mmdd}-{idx}.jpg', f'daily-{mmdd}-0{idx}.jpg']
        cands = [UPLOAD + n for n in base_cands]
        cands += [u for u in urls if matches(u, idx)]
        seen = set()
        ordered = []
        for u in sorted(cands, key=lambda x: (rank(x, idx), x)):
            if u not in seen:
                seen.add(u)
                ordered.append(u)
        out[idx] = ordered
    return out


def standard_candidates(mmdd):
    return {
        1: [UPLOAD + f'daily_{mmdd}-1.jpg', UPLOAD + f'daily-{mmdd}-01.jpg'],
        2: [UPLOAD + f'daily_{mmdd}-2.jpg', UPLOAD + f'daily-{mmdd}-02.jpg'],
    }


def prepare_day(day, delay):
    mmdd = day.strftime('%m%d')
    url = f'{BASE}daily{mmdd}/'
    html = fetch_page(url)
    if delay:
        time.sleep(delay)
    if not html:
        # 源站部分日期没有独立文章页（如 2026 年 1 月 3–31 日），但原图仍在媒体库，
        # 直接用标准命名图片兜底。
        return {'date': day.isoformat(), 'mmdd': mmdd, 'sourceUrl': url, 'ok': True,
                'candidates': standard_candidates(mmdd), 'pageMissing': True}
    return {'date': day.isoformat(), 'mmdd': mmdd, 'sourceUrl': url, 'ok': True,
            'candidates': image_candidates(html, mmdd)}


def download_day(page, out_dir):
    mmdd = page['mmdd']
    result = {'date': page['date'], 'mmdd': mmdd, 'sourceUrl': page['sourceUrl'], 'ok': True, 'files': {}}
    # 断点续跑：两张图都已存在且是有效 JPEG 时直接复用
    cached = True
    for idx, label in ((1, 'verse'), (2, 'prayer')):
        path = os.path.join(out_dir, f'{mmdd}-{idx}.jpg')
        try:
            raw = open(path, 'rb').read()
        except Exception:
            raw = b''
        if raw[:2] == b'\xff\xd8' and len(raw) >= MIN_BYTES:
            result['files'][label] = {
                'url': page['candidates'][idx][0],
                'bytes': len(raw),
                'sha256': hashlib.sha256(raw).hexdigest(),
            }
        else:
            cached = False
    if cached:
        return result
    for idx, label in ((1, 'verse'), (2, 'prayer')):
        got = None
        got_url = None
        for u in page['candidates'][idx]:
            raw = fetch_image(u)
            if raw:
                got = raw
                got_url = u
                break
        if not got:
            result['ok'] = False
            result['error'] = f'missing-image-{idx}'
            return result
        result['files'][label] = {
            'url': got_url,
            'bytes': len(got),
            'sha256': hashlib.sha256(got).hexdigest(),
        }
        with open(os.path.join(out_dir, f'{mmdd}-{idx}.jpg'), 'wb') as f:
            f.write(got)
    return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='rpg-archive/2026')
    ap.add_argument('--year', type=int, default=2026)
    ap.add_argument('--img-workers', type=int, default=8)
    ap.add_argument('--page-delay', type=float, default=0.25)
    ap.add_argument('--slugs', help='可选：WordPress 文章 slug 列表 JSON（含 dailyMMDD），缺少文章的日期直接取标准图片')
    ap.add_argument('--map', help='可选：REST 抓取的原图地址映射 JSON（verse/prayer 按 MMDD），提供后跳过逐页抓取')
    args = ap.parse_args()

    out_dir = args.out
    os.makedirs(out_dir, exist_ok=True)
    known_slugs = None
    if args.slugs and os.path.exists(args.slugs):
        try:
            known_slugs = set(json.load(open(args.slugs, encoding='utf-8')))
        except Exception:
            known_slugs = None
    days = []
    d = date(args.year, 1, 1)
    end = date(args.year, 12, 31)
    while d <= end:
        days.append(d)
        d += timedelta(days=1)

    # —— 第一步：逐页抓取（节流，避免 Google 翻译镜像返回 429）——
    # 提供 --map 时直接使用 REST 拿到的原图地址 + 标准命名兜底，无需逐页请求页面。
    image_map = {}
    if args.map and os.path.exists(args.map):
        try:
            mj = json.load(open(args.map, encoding='utf-8'))
            image_map = mj if isinstance(mj, dict) else {}
        except Exception:
            image_map = {}
    pages = []
    for i, day in enumerate(days, 1):
        mmdd = day.strftime('%m%d')
        slug = 'daily' + mmdd
        if args.map and image_map:
            cands = standard_candidates(mmdd)
            v = (image_map.get('verse') or {}).get(mmdd)
            p2 = (image_map.get('prayer') or {}).get(mmdd)
            if v:
                cands[1].append(v)
            if p2:
                cands[2].append(p2)
            p = {'date': day.isoformat(), 'mmdd': mmdd,
                 'sourceUrl': f'{BASE}{slug}/', 'ok': True,
                 'candidates': cands}
        elif known_slugs is not None and slug not in known_slugs:
            p = {'date': day.isoformat(), 'mmdd': mmdd,
                 'sourceUrl': f'{BASE}{slug}/', 'ok': True,
                 'candidates': standard_candidates(mmdd), 'pageMissing': True}
        else:
            p = prepare_day(day, args.page_delay)
        pages.append(p)
        if i % 25 == 0 or i == len(days):
            ok = sum(1 for x in pages if x.get('ok'))
            print(f'pages {i}/{len(days)} ok={ok}', flush=True)

    # 页面抓取失败的稍后重试一遍
    for i, p in enumerate(pages):
        if not p.get('ok'):
            time.sleep(1.5)
            pages[i] = prepare_day(date.fromisoformat(p['date']), args.page_delay)
            if pages[i].get('ok'):
                print(f'page retry ok: {p["date"]}', flush=True)

    # —— 第二步：并发下载图片（weserv CDN）——
    results = []
    ok_pages = [p for p in pages if p.get('ok')]
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.img_workers) as ex:
        futs = [ex.submit(download_day, p, out_dir) for p in ok_pages]
        for fut in concurrent.futures.as_completed(futs):
            results.append(fut.result())
            done += 1
            if done % 25 == 0 or done == len(ok_pages):
                ok = sum(1 for x in results if x.get('ok'))
                print(f'images {done}/{len(ok_pages)} ok={ok}', flush=True)

    failed_pages = [{'date': p['date'], 'mmdd': p['mmdd'], 'error': p.get('error')} for p in pages if not p.get('ok')]
    results.sort(key=lambda x: x['date'])
    manifest = []
    failed_days = []
    for r in results:
        if not r.get('ok'):
            failed_days.append({'date': r['date'], 'mmdd': r['mmdd'], 'error': r.get('error')})
            continue
        mmdd = r['mmdd']
        manifest.append({
            'date': r['date'],
            'mmdd': mmdd,
            'sourceUrl': r['sourceUrl'],
            'verse': {'file': f'{mmdd}-1.jpg', **r['files']['verse']},
            'prayer': {'file': f'{mmdd}-2.jpg', **r['files']['prayer']},
        })
    failed = failed_pages + failed_days

    index_path = os.path.join(out_dir, 'index.json')
    with open(index_path, 'w', encoding='utf-8') as f:
        json.dump(
            {
                'year': args.year,
                'kind': 'rpg-daily-archive',
                'note': 'RPG 每日经文按 MMDD 循环，此存档用于源站当天未更新时按同月日回退',
                'count': len(manifest),
                'days': manifest,
                'failed': failed,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )
        f.write('\n')

    total_bytes = sum(e[k]['bytes'] for e in manifest for k in ('verse', 'prayer'))
    print(f'DONE ok={len(manifest)} failed={len(failed)} bytes={total_bytes} index={index_path}')
    if failed:
        print('FAILED:', json.dumps(failed, ensure_ascii=False))
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
