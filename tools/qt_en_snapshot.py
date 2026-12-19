# -*- coding: utf-8 -*-
"""抓取 Duranno 英文 QT（Living Life）当日原页，解析成 qt-en.json 存入仓库。

用途：
  - 作为 /api/data?f=qt-en.json 的 GitHub 回源兜底（KV 当日数据由 Worker Cron 写入）
  - 英文灵修页 en/qt.html 直接展示这个英文原版内容（不经中文翻译）

解析字段与 src/daily.js 的 parseEnQT 保持一致：
  date / dateLabel / weekday / title / reading / verses / copyright /
  sections[{heading, paragraphs, question}] / letter / sourceUrl
"""
import html as htmlmod
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

QT_EN_URL = 'https://www.duranno.com/livinglife/qt/reload_default1.asp'
QT_EN_HOME = 'https://www.duranno.com/livinglife/qt/'
UA = ('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
      'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36')
WD3 = {'MON': 'Monday', 'TUE': 'Tuesday', 'WED': 'Wednesday', 'THU': 'Thursday',
       'FRI': 'Friday', 'SAT': 'Saturday', 'SUN': 'Sunday'}
HEADING_RE = re.compile(r'^(.{1,80}?)\s*\((\d+)\s*:\s*(\d+)\s*[–\-—~]\s*(\d+)\)$')
CUE_RE = re.compile(
    r'^(Think|Reflect|Ponder|Meditate|Consider|Examine|Imagine|Recall|Remember|Evaluate|Assess|'
    r'Identify|What|How|Do you|Have you|In what|Where|Why|When|Ask|Is there|Can you|Take a moment|'
    r'Pray|Thank|Praise|Confess|Commit|Choose|Seek|Name|List|Write|Share|Describe|Discuss|Explain|'
    r'Pause|Picture|Rest|Set|Read|Reread|Return|Spend|Begin|Start|Give|Offer|Surrender|Trust|'
    r'Bless|Spend time|Make|Cast|Let|Look|Open|Close|Allow|Invite|Welcome)', re.I)


def tpe_now():
    return datetime.now(timezone.utc) + timedelta(hours=8)


def plain_text(s):
    s = re.sub(r'<br\s*/?>', ' ', s or '', flags=re.I)
    s = re.sub(r'<[^>]+>', ' ', s)
    s = htmlmod.unescape(s).replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def fetch_en_qt():
    od = tpe_now().strftime('%Y%m%d')
    req = urllib.request.Request(
        QT_EN_URL,
        data=urllib.parse.urlencode({'OD': od}).encode('utf-8'),
        headers={
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-Requested-With': 'XMLHttpRequest',
            'Accept': 'text/html, */*; q=0.01',
        },
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def parse_en_qt(html):
    m_date = re.search(r'videoNowDate\s*=\s*"(\d{4}-\d{2}-\d{2})"', html)
    m_title = re.search(r'class="title"><a[^>]*>([\s\S]*?)</a>', html)
    m_read = re.search(r'class="sub_title">([\s\S]*?)</div>', html)
    if not (m_date and m_title and m_read):
        raise ValueError('en-qt-structure')

    # 日期行：Dec 19, 2026 (SAT)
    m_day = re.search(r'class="today_m">([\s\S]*?)</div>', html)
    date_label, weekday = '', ''
    if m_day:
        t = plain_text(m_day.group(1))
        wm = re.match(r'^(.*?)\s*\(([A-Za-z]{3})\)\s*$', t)
        date_label = wm.group(1).strip() if wm else t
        weekday = WD3.get(wm.group(2).upper(), wm.group(2)) if wm else ''

    date = m_date.group(1)

    # 经文正文（NIV）：bible words 区里的 listTxt（节号）+ listCon（经文）
    i_bible = html.find('id="max_content"')
    i_refl = html.find('<!-- Reflection-->')
    scoped = html[i_bible:i_refl] if i_bible >= 0 and i_refl > i_bible else html
    verses = []
    for m in re.finditer(r'<div class="listTxt">\s*(\d+)\s*</div>\s*<div class="listCon">([\s\S]*?)</div>', scoped):
        body = re.sub(r'<span[^>]*>\s*ORD\s*</span>', 'ORD', m.group(2), flags=re.I)
        verses.append({'n': int(m.group(1)), 'text': plain_text(body)})

    m_copy = re.search(r'THE HOLY BIBLE[^<]+', html)
    copyright_text = plain_text(m_copy.group(0)) if m_copy else ''

    # 默想与写给神的信
    i_letter = html.find('<!--  Letter to God -->')
    refl_part = html[i_refl:i_letter] if i_refl >= 0 and i_letter > i_refl else ''
    i_lbl = html.find('Letter to God')
    letter_part = html[i_lbl:] if i_lbl >= 0 else ''
    m_refl_con = re.search(r'<div class="con">([\s\S]*?)</div>', refl_part)
    m_letter_con = re.search(r'<div class="con"[^>]*>([\s\S]*?)</div>', letter_part)
    if not (m_refl_con and m_letter_con):
        raise ValueError('en-qt-content')

    blocks = [plain_text(b) for b in re.split(r'<br\s*/?>\s*<br\s*/?>', m_refl_con.group(1), flags=re.I)]
    blocks = [b for b in blocks if b]

    sections = []
    for i, b in enumerate(blocks):
        is_heading = bool(HEADING_RE.match(b)) or (
            len(b) <= 60 and not re.search(r'[.?!]$', b) and i + 1 < len(blocks) and len(blocks[i + 1]) > len(b))
        if is_heading:
            sections.append({'heading': b, 'paragraphs': [], 'question': ''})
            continue
        if not sections:
            continue
        cur = sections[-1]
        if (CUE_RE.match(b) or b.endswith('?')) and not cur['question'] and len(b) < 500:
            cur['question'] = b
        else:
            cur['paragraphs'].append(b)

    letter = plain_text(re.sub(r'Amen\s*\(\d+\)', '', m_letter_con.group(1), flags=re.I)).strip()

    now = tpe_now()
    return {
        'date': date,
        'dateLabel': date_label,
        'weekday': weekday,
        'title': plain_text(m_title.group(1)),
        'reading': plain_text(m_read.group(1)),
        'verses': verses,
        'copyright': copyright_text,
        'sections': [s for s in sections if s['heading']],
        'letter': letter,
        'sourceUrl': QT_EN_HOME + '?OD=' + date,
        'sourceLabel': 'Duranno · Living Life (English QT)',
        'updated': now.strftime('%Y-%m-%d %H:%M'),
        'updatedLabel': f'{date_label} {now.strftime("%H:%M")}'.strip(),
    }


def main():
    try:
        raw = fetch_en_qt()
        data = parse_en_qt(raw)
    except Exception as e:  # noqa
        print('qt-en 抓取失败：', e)
        return 1
    if not data['verses'] or not data['sections']:
        print('qt-en 内容不完整，跳过写入')
        return 1
    old = None
    try:
        old = json.load(open('qt-en.json', encoding='utf-8'))
    except Exception:
        pass
    if old and all(old.get(k) == data[k] for k in ('date', 'title', 'reading', 'verses', 'sections', 'letter')):
        # 内容未变，保留旧的 updated 时间，避免无意义提交
        print('qt-en 无变化：', data['date'], data['title'])
        return 0
    with open('qt-en.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('qt-en 已更新：', data['date'], data['title'], f"{len(data['verses'])} 节经文")
    return 0


if __name__ == '__main__':
    sys.exit(main())