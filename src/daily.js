// —— 每日内容自动抓取（Cloudflare Cron） ——
// 为什么放在这里：GitHub Actions 的 schedule 是「尽力而为」，高负载时会被延迟
// 甚至整趟丢弃（2026-11-10 就漏了 05:30 那次），不适合当作每日内容的生产者。
// 这里用 Worker 的 Cron Trigger 抓《活泼的生命》当日页与 RPG 每日经文，
// 结果写进 KV；/api/data、/api/asset 优先读 KV，读不到再回源 GitHub。
import { Converter } from 'opencc-js/t2cn';

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const QT_URL = 'https://www.duranno.tw/livinglife/index.php/daily';
// CGN 中文台「活潑的生命」官方播放列表：每天一集，前一日 23:00（北京）发布，
// 标题带 8 位日期，描述里有「主題」「經文」两行。2026-11 起 duranno 站点维护，
// 该列表成为主源，duranno 退为备源。
const YT_PLAYLIST_ID = 'PLUkEOfQnxIpEMVHWNpAh5LWxQJB1vZcOh';
const YT_RSS = `https://www.youtube.com/feeds/videos.xml?playlist_id=${YT_PLAYLIST_ID}`;
const RPG_CATEGORY = 'https://www.rpg-move.tw/category/rpg-daily/';
const RPG_UPLOAD = 'https://www.rpg-move.tw/wp-content/uploads/';
// 图片绝对地址走 workers.dev 预览域：www 域对非浏览器请求会返回 CF 挑战页（403）
const ASSET_BASE = 'https://mustardseed.harps-vials.workers.dev';
const KEEP_DAYS = 7;
const REFLECTION_KEEP_DAYS = 7;
const WEEKDAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

const toCN = Converter({ from: 't', to: 'cn' });
const simplify = (s) => toCN(s || '');


// —— 北京时间 ——
const pad = (n) => String(n).padStart(2, '0');
function tpe() {
  return new Date(Date.now() + 8 * 3600 * 1000);
}
function tpeDate() {
  const d = tpe();
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function tpeStamp() {
  const d = tpe();
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
function tpeLabel() {
  const d = tpe();
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

// —— 抓取与文本处理 ——
async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return await res.text();
}

// 源站偶发对机房 IP 直接返回 403/挑战页；用 Google 翻译边缘节点取同一页面作兜底
async function fetchRPGText(url) {
  try {
    return await fetchText(url);
  } catch (e) {
    const mirror = url.replace(
      'https://www.rpg-move.tw',
      'https://www-rpg--move-tw.translate.goog'
    ) + (url.includes('?') ? '&' : '?') + '_x_tr_sl=zh-TW&_x_tr_tl=zh-CN&_x_tr_hl=zh-CN';
    return await fetchText(mirror);
  }
}

async function fetchBinary(url) {
  // 源站对部分机房 IP 会返回 Cloudflare 挑战页；失败时再走图片 CDN 取同一张原图
  const candidates = [url];
  const bare = url.replace(/^https?:\/\//, '');
  candidates.push(`https://images.weserv.nl/?url=${encodeURIComponent(bare)}`);
  for (const u of candidates) {
    try {
      const res = await fetch(u, {
        headers: { 'User-Agent': UA, Accept: 'image/jpeg,*/*' },
        signal: AbortSignal.timeout(30000)
      });
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (buf.byteLength) return buf;
    } catch (_) {}
  }
  return null;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
function decodeEntities(s) {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function toLines(html) {
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n');
  body = decodeEntities(body);
  return body.split('\n').map((l) => l.trim()).filter(Boolean);
}

// 原页用「★」「-->」这类纯符号行做分隔，不能当正文
function isNoise(line) {
  const s = (line || '').trim();
  if (!s) return true;
  if (['-->', '—>', '->'].includes(s)) return true;
  return !s.replace(/[★☆·•●○◆◇※\-–—_=~～\s]+/g, '');
}

const tidy = (s) =>
  simplify(s)
    .replace(/\u223c|\u007e/g, '～')
    .replace(/\u200b/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function parseQT(lines) {
  let date = null;
  for (const ln of lines) {
    const m = ln.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
    if (m) {
      date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
      break;
    }
  }
  if (!date) throw new Error('找不到日期行');

  const after = (marker, stops, max = 4) => {
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].includes(marker)) continue;
      const tail = lines[i].split(marker)[1].trim().replace(/^[★：:\s]+/, '');
      const out = tail && !isNoise(tail) ? [tail] : [];
      for (const nxt of lines.slice(i + 1)) {
        if (stops.some((s) => nxt.includes(s))) break;
        if (isNoise(nxt)) continue;
        out.push(nxt);
        if (out.length >= max) break;
      }
      return out;
    }
    throw new Error(`找不到锚点：${marker}`);
  };

  const topicLines = after('今天的主題', ['經文範圍', '經文摘要', '經文內容']);
  const readingLines = after('經文範圍', ['經文摘要', '經文內容', '全心禱告', '全年讀經']);
  if (!topicLines.length || !readingLines.length) throw new Error('主题或经文范围为空');

  const topic = tidy(topicLines[0]);
  const subtitle = topicLines.length > 1 ? tidy(topicLines[1]) : '';
  const reading = tidy(readingLines[0]);
  for (const bad of ['今天的詩歌', '今天的主題', '經文範圍']) {
    if (topic.includes(bad) || reading.includes(bad)) throw new Error('字段混入了锚点文本');
  }

  const d = new Date(date + 'T00:00:00Z');
  return {
    date,
    dateLabel: `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
    weekday: WEEKDAYS[d.getUTCDay() === 0 ? 6 : d.getUTCDay() - 1],
    topic,
    subtitle,
    reading,
    sourceUrl: CGN_YT
  };
}

// —— YouTube 播放列表解析 ——
function decodeXml(s) {
  return decodeEntities(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
}

function parseYTFeed(xml) {
  const out = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    out.push({
      id: (e.match(/<yt:videoId>([^<]*)<\/yt:videoId>/) || [])[1] || '',
      title: decodeXml((e.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || ''),
      published: (e.match(/<published>([^<]*)<\/published>/) || [])[1] || '',
      desc: decodeXml((e.match(/<media:description[^>]*>([\s\S]*?)<\/media:description>/) || [])[1] || '')
    });
  }
  return out;
}

// 标题里的 8 位日期优先，其次描述里的「2026年11月12日」
function pickYTEntry(entries, date) {
  const want = date.replace(/-/g, '');
  for (const e of entries) {
    const m = e.title.match(/20\d{6}/);
    if (m && m[0] === want) return e;
  }
  for (const e of entries) {
    const m = e.desc.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
    if (m && `${m[1]}-${pad(m[2])}-${pad(m[3])}` === date) return e;
  }
  return null;
}

function normalizeReading(s) {
  return simplify(s)
    .replace(/\s+/g, '')
    .replace(/:/g, '：')
    .replace(/[~〜–—]/g, '～');
}

function parseYTVideo(entry, date) {
  const d = new Date(date + 'T00:00:00Z');

  // 描述里「-主題 ：公平與公義 如江河般湧流的生活」
  let topic = '';
  const mt = entry.desc.match(/主\s*題\s*[：:]\s*(.+)/);
  if (mt) topic = tidy(mt[1]);
  if (!topic) {
    topic = tidy(entry.title.replace(/^\[[^\]]*\]\s*/, '').replace(/20\d{6}\s*/, '').replace(/\([^)]*\)\s*$/, ''));
  }

  // 描述里「-經文 ：阿摩司書 5:18~27」，退而取标题末尾括号
  let reading = '';
  const mr = entry.desc.match(/經\s*文\s*[：:]\s*(.+)/);
  if (mr) reading = normalizeReading(mr[1]);
  if (!reading) {
    const pr = entry.title.match(/\(([^)]+)\)\s*$/);
    if (pr) reading = normalizeReading(pr[1]);
  }

  return {
    date,
    dateLabel: `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
    weekday: WEEKDAYS[d.getUTCDay() === 0 ? 6 : d.getUTCDay() - 1],
    topic,
    subtitle: '',
    reading,
    sourceUrl: `https://www.youtube.com/watch?v=${entry.id}`,
    sourceName: simplify('CGN中文台·活潑的生命')
  };
}

async function updateQT(env) {
  const kv = env.MUSTARDSEED_DATA;
  if (!kv) return 'no-kv';
  const today = tpeDate();
  let data = null;
  let note = '';

  // 主源：CGN 中文台 YouTube 播放列表（RSS，无需 key）
  try {
    const entries = parseYTFeed(await fetchText(YT_RSS));
    const hit = pickYTEntry(entries, today);
    if (hit) data = parseYTVideo(hit, today);
    else note = `yt 无 ${today}（最新 ${entries[0]?.title.slice(0, 28) || '空'}）`;
  } catch (e) {
    note = `yt-fail ${e.message}`;
  }

  // 备源：duranno 每日页（站点维护期间多半仍是旧日期，命中当天才用）
  if (!data) {
    try {
      const d = parseQT(toLines(await fetchText(QT_URL)));
      if (d.date === today) data = d;
      else note += ` | duranno 仍是 ${d.date}`;
    } catch (e) {
      note += ` | duranno-fail ${e.message}`;
    }
  }

  if (!data || !data.topic) return `qt-skip: ${note || '当天内容为空'}`;

  let prev = null;
  const prevRaw = await kv.get('qt-data.json');
  if (prevRaw) {
    try {
      prev = JSON.parse(prevRaw);
      if (
        prev.date === data.date &&
        prev.topic === data.topic &&
        prev.subtitle === data.subtitle &&
        prev.reading === data.reading
      ) {
        return 'qt-unchanged';
      }
    } catch (_) {}
  }

  data.updated = tpeStamp();
  data.updatedLabel = tpeLabel();
  await kv.put('qt-data.json', JSON.stringify(data, null, 2) + '\n');

  // 灵修正文按 7 天留档，供网页“往期灵修”回看（与默想/祷文存档一致）
  try {
    let hist = [];
    const rawHist = await kv.get('qt-data-history.json', 'text');
    if (rawHist) {
      const pHist = JSON.parse(rawHist);
      if (pHist && Array.isArray(pHist.items)) hist = pHist.items;
    }
    const snap = {
      date: data.date, dateLabel: data.dateLabel, weekday: data.weekday,
      topic: data.topic, subtitle: data.subtitle || '', reading: data.reading,
      sourceUrl: data.sourceUrl || '', sourceName: data.sourceName || ''
    };
    const items = [snap, ...hist.filter((it) => it && it.date && it.date !== data.date)]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, KEEP_DAYS);
    await kv.put(
      'qt-data-history.json',
      JSON.stringify({ keepDays: KEEP_DAYS, updated: tpeStamp(), items }, null, 2) + '\n'
    );
  } catch (_) {}

  return `qt-ok: ${data.dateLabel} ${data.topic}｜${data.reading}`;
}

function parseRPGPost(url, html) {
  // JSON-LD / 内联脚本里的图片地址会把斜杠转义成 \/，统一还原后再匹配
  const raw = html.replace(/\\\//g, '/');
  const text = raw.replace(/<[^>]+>/g, ' ');
  const m = text.match(/日期\s*[・·:：]?\s*(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const mmdd = m[2] + m[3];

  // 源站图片命名并不稳定：daily_1126-1.jpg / daily_1126-1-e1699582610162.jpg /
  // 每日經文-1126-2.jpg 都出现过。按「MMDD-1 / MMDD-2」识别，不再死扣 daily_ 前缀。
  const uploads = [...raw.matchAll(/https:\/\/www\.rpg-move\.tw\/wp-content\/uploads\/[^"'()\s]+?\.jpg/g)]
    .map((x) => decodeEntities(x[0]))
    .filter((u, i, arr) => arr.indexOf(u) === i);

  // 2026-12 起源站改用 daily-1201-01.jpg / daily-1201-02.jpg（两位序号），
  // 旧版是 daily_1130-1.jpg（一位序号）；两种都要认，并允许 -e<时间戳> 后缀。
  const verseRe = new RegExp(`${mmdd}[-_]0?1(?:-e\\d+)?\\.jpg$`);
  const prayerRe = new RegExp(`${mmdd}[-_]0?2(?:-e\\d+)?\\.jpg$`);
  const isResized = (u) => /-\d+x\d+\.jpg$/.test(u);
  const rank = (u) => (isResized(u) ? 1 : 0) + (u.includes(mmdd) ? 0 : 2);

  const standardVerse = `${RPG_UPLOAD}daily_${mmdd}-1.jpg`;
  const altVerse = `${RPG_UPLOAD}daily-${mmdd}-01.jpg`;
  const verseCands = [standardVerse, altVerse, ...uploads.filter((u) => verseRe.test(u))]
    .filter((u, i, arr) => arr.indexOf(u) === i)
    .sort((a, b) => rank(a) - rank(b));

  const prayerUrl = uploads
    .filter((u) => prayerRe.test(u) && !isResized(u))
    .sort((a, b) => rank(a) - rank(b))[0] || null;
  if (!prayerUrl) return null;

  let title = '';
  const mt = raw.match(/<title>([\s\S]*?)<\/title>/i);
  if (mt) title = decodeEntities(mt[1]).replace(/\s+/g, ' ').split(/[|｜]/)[0].trim();

  return { date, verseCands, prayerUrl, sourceUrl: url, title: simplify(title) || '每日經文' };
}

// 图片一律指向站内 /api/asset：App 与网页都走同域，不依赖 github.io
function normalizeItem(it) {
  if (it.verseImage) it.verseImageUrl = `${ASSET_BASE}/api/asset?p=images/rpg/${it.verseImage}`;
  if (it.prayerImage) it.prayerImageUrl = `${ASSET_BASE}/api/asset?p=images/rpg/${it.prayerImage}`;
  return it;
}

async function updateRPG(env) {
  const kv = env.MUSTARDSEED_DATA;
  if (!kv) return 'no-kv';

  let cat;
  try {
    cat = await fetchRPGText(RPG_CATEGORY);
  } catch (e) {
    return `rpg-cat-fail: ${e.message}`;
  }

  const links = [];
  for (const m of cat.matchAll(/href="(https?:\/\/www\.rpg-move\.tw\/daily\d+\/)"/g)) {
    if (!links.includes(m[1])) links.push(m[1]);
  }
  if (!links.length) return 'rpg-fail: 分类页没有文章链接';

  const today = tpeDate();
  const earliest = new Date(new Date(today + 'T00:00:00Z').getTime() - KEEP_DAYS * 86400000)
    .toISOString()
    .slice(0, 10);

  let prev = null;
  const prevRaw = await kv.get('rpg-data.json');
  if (prevRaw) {
    try { prev = JSON.parse(prevRaw); } catch (_) {}
  }
  const prevItems = new Map((prev?.items || []).map((it) => [it.date, it]));

  // GitHub Actions 与 Worker Cron 各自抓取；若分类页临时漏掉某天，用仓库里的
  // 最近 7 天清单补齐，避免 KV 少一天后把另一个来源里完整的记录也挤掉。
  try {
    const ghRes = await fetch(
      'https://raw.githubusercontent.com/harpsvials/mustardseed-app/main/rpg-data.json?cb=' + Date.now(),
      { headers: { 'User-Agent': 'mustardseed-app-worker' } }
    );
    if (ghRes.ok) {
      const ghData = await ghRes.json();
      for (const it of (ghData.items || [])) {
        if (!it || !it.date || prevItems.has(it.date)) continue;
        if (it.date < earliest || it.date > today) continue;
        prevItems.set(it.date, it);
      }
    }
  } catch (_) {}

  const items = new Map();
  for (const url of links.slice(0, 8)) {
    let html;
    try { html = await fetchRPGText(url); } catch (_) { continue; }
    const parsed = parseRPGPost(url, html);
    if (!parsed) continue;
    if (parsed.date > today || parsed.date < earliest) continue;

    const base = 'daily_' + parsed.date.replace(/-/g, '');
    const verseName = `${base}-1.jpg`;
    const prayerName = `${base}-2.jpg`;
    const item = {
      date: parsed.date,
      dateLabel: `${+parsed.date.slice(0, 4)}年${+parsed.date.slice(5, 7)}月${+parsed.date.slice(8, 10)}日`,
      weekday: WEEKDAYS[new Date(parsed.date + 'T00:00:00Z').getUTCDay() === 0 ? 6 : new Date(parsed.date + 'T00:00:00Z').getUTCDay() - 1],
      verseImage: '',
      verseImageUrl: '',
      prayerImage: '',
      prayerImageUrl: '',
      sourceUrl: parsed.sourceUrl,
      title: parsed.title
    };

    for (const cand of parsed.verseCands) {
      const buf = await fetchBinary(cand);
      if (buf && buf.byteLength >= 15000) {
        await kv.put(`images/rpg/${verseName}`, buf, { metadata: { contentType: 'image/jpeg' } });
        item.verseImage = verseName;
        item.verseImageUrl = `${ASSET_BASE}/api/asset?p=images/rpg/${verseName}`;
        break;
      }
    }
    const pb = await fetchBinary(parsed.prayerUrl);
    if (pb && pb.byteLength >= 15000) {
      await kv.put(`images/rpg/${prayerName}`, pb, { metadata: { contentType: 'image/jpeg' } });
      item.prayerImage = prayerName;
      item.prayerImageUrl = `${ASSET_BASE}/api/asset?p=images/rpg/${prayerName}`;
    }
    if (item.verseImage || item.prayerImage) items.set(parsed.date, item);
  }

  // 抓不到的近 7 天沿用旧条目，避免清单被清空
  for (const [date, it] of prevItems) {
    if (items.has(date) || date < earliest || date > today) continue;
    items.set(date, it);
  }
  const keep = [...items.values()]
    .map(normalizeItem)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, KEEP_DAYS);
  const signature = keep.map((i) => `${i.date}${i.verseImageUrl}${i.prayerImageUrl}`).join('|');
  const prevSig = (prev?.items || [])
    .slice(0, KEEP_DAYS)
    .map((i) => `${i.date}${i.verseImageUrl}${i.prayerImageUrl}`)
    .join('|');

  if (prev && signature === prevSig && keep.length) {
    // 清单没变：不重复写，省掉无意义变更
  } else {
    await kv.put(
      'rpg-data.json',
      JSON.stringify(
        {
          updated: tpeStamp(),
          updatedLabel: tpeLabel(),
          sourceUrl: RPG_CATEGORY,
          keepDays: KEEP_DAYS,
          items: keep
        },
        null,
        2
      ) + '\n'
    );
  }

  // 清理超过保留期的图片
  const wanted = new Set(keep.flatMap((i) => [i.verseImage, i.prayerImage]).filter(Boolean));
  try {
    const listed = await kv.list({ prefix: 'images/rpg/' });
    for (const k of listed.keys) {
      const name = k.name.slice('images/rpg/'.length);
      if (!wanted.has(name)) await kv.delete(k.name);
    }
  } catch (_) {}

  return `rpg-ok: ${keep.length} 天，最新 ${keep[0]?.date || '无'}`;
}

// —— 英文 QT 的「默想 / 写给神的信」：抓当天英文页，用 Workers AI 译成简体中文 ——
// 英文站内容由 reload_default1.asp 按服务器当天日期返回（默认页会被 CDN 缓存成旧日期）。
const QT_EN_URL = 'https://www.duranno.com/livinglife/qt/reload_default1.asp';
// 主题与经文范围仍取自 CGN 中文台「活潑的生命」
const CGN_YT = 'https://www.youtube.com/@CGNChinese_%E6%B4%BB%E6%BD%91%E7%9A%84%E7%94%9F%E5%91%BD';
// 默想与祷文实际译自英文 QT 网站 Duranno「Living Life」，来源标注须指向该站
const QT_EN_HOME = 'https://www.duranno.com/livinglife/qt/';
// 先 Qwen（中文更自然），失败再退 Llama 3.3
const AI_MODELS = ['@cf/qwen/qwen3.8-27b', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
// 译文规则改动时+1：KV 里旧版本会自动重译一次
const REFLECTION_PROMPT_VERSION = 6;

// 英文书卷名 → 中文（与 qt-data.json 的 reading 对齐，用来校验当天英文页与中文主题同章）
const EN_BOOK_ZH = {
  Genesis: '创世记', Exodus: '出埃及记', Leviticus: '利未记', Numbers: '民数记',
  Deuteronomy: '申命记', Joshua: '约书亚记', Judges: '士师记', Ruth: '路得记',
  '1 Samuel': '撒母耳记上', '2 Samuel': '撒母耳记下', '1 Kings': '列王纪上',
  '2 Kings': '列王纪下', '1 Chronicles': '历代志上', '2 Chronicles': '历代志下',
  Ezra: '以斯拉记', Nehemiah: '尼希米记', Esther: '以斯帖记', Job: '约伯记',
  Psalms: '诗篇', Psalm: '诗篇', Proverbs: '箴言', Ecclesiastes: '传道书',
  'Song of Songs': '雅歌', Isaiah: '以赛亚书', Jeremiah: '耶利米书',
  Lamentations: '耶利米哀歌', Ezekiel: '以西结书', Daniel: '但以理书',
  Hosea: '何西阿书', Joel: '约珥书', Amos: '阿摩司书', Obadiah: '俄巴底亚书',
  Jonah: '约拿书', Micah: '弥迦书', Nahum: '那鸿书', Habakkuk: '哈巴谷书',
  Zephaniah: '西番雅书', Haggai: '哈该书', Zechariah: '撒迦利亚书', Malachi: '玛拉基书',
  Matthew: '马太福音', Mark: '马可福音', Luke: '路加福音', John: '约翰福音',
  Acts: '使徒行传', Romans: '罗马书', '1 Corinthians': '哥林多前书',
  '2 Corinthians': '哥林多后书', Galatians: '加拉太书', Ephesians: '以弗所书',
  Philippians: '腓立比书', Colossians: '歌罗西书', '1 Thessalonians': '帖撒罗尼迦前书',
  '2 Thessalonians': '帖撒罗尼迦后书', '1 Timothy': '提摩太前书',
  '2 Timothy': '提摩太后书', Titus: '提多书', Philemon: '腓利门书',
  Hebrews: '希伯来书', James: '雅各书', '1 Peter': '彼得前书', '2 Peter': '彼得后书',
  '1 John': '约翰一书', '2 John': '约翰二书', '3 John': '约翰三书',
  Jude: '犹大书', Revelation: '启示录'
};

function plainText(s) {
  return decodeEntities(String(s).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/// 从英文 QT 片段里取出标题、经文范围、默想分节与祷文
function parseEnQT(html) {
  const mDate = html.match(/videoNowDate\s*=\s*"(\d{4}-\d{2}-\d{2})"/);
  const mTitle = html.match(/class="title"><a[^>]*>([\s\S]*?)<\/a>/);
  const mRead = html.match(/class="sub_title">([\s\S]*?)<\/div>/);
  if (!mDate || !mTitle || !mRead) throw new Error('en-qt-structure');

  // 日期行：Dec 19, 2026 (SAT)
  const mDay = html.match(/class="today_m">([\s\S]*?)<\/div>/);
  let dateLabel = '', weekday = '';
  if (mDay) {
    const t = plainText(mDay[1]);
    const wm = t.match(/^(.*?)\s*\(([A-Za-z]{3})\)\s*$/);
    const WD3 = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday' };
    dateLabel = wm ? wm[1].trim() : t;
    weekday = wm ? (WD3[wm[2].toUpperCase()] || wm[2]) : '';
  }

  // 经文正文（NIV）：bible words 区的 listTxt（节号）+ listCon（经文）
  const iBible = html.indexOf('id="max_content"');
  const iReflScan = html.indexOf('<!-- Reflection-->');
  const scoped = iBible >= 0 && iReflScan > iBible ? html.slice(iBible, iReflScan) : html;
  const verses = [];
  for (const m of scoped.matchAll(/<div class="listTxt">\s*(\d+)\s*<\/div>\s*<div class="listCon">([\s\S]*?)<\/div>/g)) {
    const body = m[2].replace(/<span[^>]*>\s*ORD\s*<\/span>/gi, 'ORD');
    verses.push({ n: Number(m[1]), text: plainText(body) });
  }
  const mCopy = html.match(/THE HOLY BIBLE[^<]+/);
  const copyright = mCopy ? plainText(mCopy[0]) : '';

  const iRefl = html.indexOf('<!-- Reflection-->');
  const iLetter = html.indexOf('<!--  Letter to God -->');
  const reflPart = iRefl >= 0 && iLetter > iRefl ? html.slice(iRefl, iLetter) : '';
  const iLbl = html.indexOf('Letter to God');
  const letterPart = iLbl >= 0 ? html.slice(iLbl) : '';

  const mReflCon = reflPart.match(/<div class="con">([\s\S]*?)<\/div>/);
  const mLetterCon = letterPart.match(/<div class="con"[^>]*>([\s\S]*?)<\/div>/);
  if (!mReflCon || !mLetterCon) throw new Error('en-qt-content');

  const blocks = mReflCon[1]
    .split(/<br\s*\/?>\s*<br\s*\/?>/i)
    .map(plainText)
    .filter(Boolean);

  const headingRe = /^(.{1,80}?)\s*\((\d+)\s*:\s*(\d+)\s*[–\-—~]\s*(\d+)\)$/;
  const cueRe = /^(Think|Reflect|Ponder|Meditate|Consider|Examine|Imagine|Recall|Remember|Evaluate|Assess|Identify|What|How|Do you|Have you|In what|Where|Why|When|Ask|Is there|Can you|Take a moment|Pray|Thank|Praise|Confess|Commit|Choose|Seek|Name|List|Write|Share|Describe|Discuss|Explain|Pause|Picture|Read|Re-read|Reread|Review|Look at|Look back|Look closely|Stop and|Stop for|Spend|Set aside|Journal)/i;

  const sections = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const isHeading = headingRe.test(b) ||
      (b.length <= 60 && !/[.?!]$/.test(b) && i + 1 < blocks.length && blocks[i + 1].length > b.length);
    if (isHeading) {
      sections.push({ heading: b, paragraphs: [], question: '' });
      continue;
    }
    if (!sections.length) continue;
    const cur = sections[sections.length - 1];
    if ((cueRe.test(b) || b.endsWith('?')) && !cur.question && b.length < 500) cur.question = b;
    else cur.paragraphs.push(b);
  }

  const letter = plainText(mLetterCon[1].replace(/Amen\s*\(\d+\)/i, '')).trim();
  const reflectionText = blocks.join(' ');

  return {
    date: mDate[1],
    dateLabel,
    weekday,
    title: plainText(mTitle[1]),
    reading: plainText(mRead[1]),
    verses,
    copyright,
    sections: sections.filter((s) => s.heading),
    letter,
    sourceUrl: QT_EN_HOME + '?OD=' + mDate[1],
    chars: reflectionText.length + letter.length
  };
}

async function fetchEnQT() {
  const res = await fetch(QT_EN_URL, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'text/html, */*; q=0.01'
    },
    body: 'OD=' + tpeDate().replace(/-/g, ''),
    signal: AbortSignal.timeout(25000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

function pickAiText(r) {
  if (!r) return '';
  if (typeof r.response === 'string') return r.response;
  const c = r.choices && r.choices[0];
  if (c) {
    if (typeof c.text === 'string') return c.text;
    if (c.message && typeof c.message.content === 'string') return c.message.content;
  }
  return '';
}

function parseJsonLoose(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/m, '').trim();
  const i = s.indexOf('{');
  const j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try {
    return JSON.parse(s.slice(i, j + 1));
  } catch (_) {
    return null;
  }
}

// 统一中文里的经文章节写法：(2:1–4) → （2：1～4）
function normalizeZhRef(s) {
  return String(s || '')
    .replace(/[（(]\s*(\d+)\s*[:：]\s*(\d+)\s*[–\-—~～]\s*(\d+)\s*[）)]/g, '（$1：$2～$3）')
    .replace(/[（(]\s*(\d+)\s*[:：]\s*(\d+)\s*[）)]/g, '（$1：$2）')
    .replace(/\s+（/g, '（')
    .replace(/\s+([，。；：？！）])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/祢/g, '你')
    .replace(/在爱中说真话|以爱说真理|用爱说真理/g, '用爱心说诚实话')
    .replace(/米迦(?!勒)/g, '弥迦')
    .trim();
}

async function translateReflection(env, en) {
  const payload = {
    title: en.title,
    sections: en.sections.map((s) => ({
      heading: s.heading,
      paragraphs: s.paragraphs,
      question: s.question
    })),
    letter: en.letter
  };
  const system =
    '你是专业的英文到简体中文译者，翻译基督教灵修文字：忠于原意、语气庄重、通顺自然，避免直译腔。' +
    '用词按本站习惯：God→神，Lord→主，prayer→祷告（不写「祈祷」），forgive→赦免，repent→悔改，' +
    'church→教会，Spirit→圣灵，grace→恩典，salvation→救恩，reconciliation→和好，' +
    'speak the truth in love→用爱心说诚实话，remember→记得（不写「记念」），opportunity→机会（不写「契机」），' +
    'Micah→弥迦（书卷名「弥迦书」，不可写成「米迦」，但 Michael→米迦勒）；' +
    '圣经人名须用通行中文译名：Elizabeth→伊利莎白（绝不可写成「以利亚撒」，那是 Eleazar 的译名），' +
    'Zechariah→撒迦利亚，Mary→马利亚，John→约翰，Jesus→耶稣，Peter→彼得，Paul→保罗。' +
    '称呼神时用「你」，不用「祢」。标题必须完整译出原标题的全部意思，不得省略词，例如 The Hard Work of Reconciliation→和好的艰辛之路；小标题按上面的对照表，不得另创说法；letter 要像自然的中文祷告，避免英文语序和「以及」「并且」这类生硬连接。只输出 JSON。';
  const user =
    '把下面的英文灵修材料翻译成简体中文，只输出一个 JSON，字段与输入一致：' +
    'title、sections[{heading,paragraphs,question}]、letter；不要解释、不要代码块、不要额外文字。' +
    '小标题里的经文章节括号照原样保留；某节没有问题就把 question 留空字符串。\n\n' +
    JSON.stringify(payload, null, 1);

  for (const model of AI_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await env.AI.run(model, {
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user }
          ],
          max_tokens: 1600,
          temperature: 0,
          chat_template_kwargs: { enable_thinking: false }
        });
        const obj = parseJsonLoose(pickAiText(r));
        if (!obj || !Array.isArray(obj.sections)) continue;
        if (obj.sections.length !== payload.sections.length) continue;
        // 源文提到 Elizabeth 且没有 Eleazar 时，防止模型把「伊利莎白」误写成同音/形近的「以利亚撒」
        const enRaw = JSON.stringify(payload);
        const fixName = (v) => {
          let out = normalizeZhRef(v);
          if (/\bElizabeth\b/i.test(enRaw) && !/\bEleazar\b/i.test(enRaw)) {
            out = out.replace(/以利亚撒/g, '伊利莎白');
          }
          return out;
        };
        const sections = payload.sections.map((src, i) => {
          const t = obj.sections[i] || {};
          return {
            heading: fixName(t.heading || src.heading),
            paragraphs: (Array.isArray(t.paragraphs) ? t.paragraphs : [])
              .map((p) => fixName(String(p).replace(/\s+/g, ' ').trim()))
              .filter(Boolean),
            question: fixName(t.question || '')
          };
        });
        if (sections.some((s) => !s.paragraphs.length)) continue;
        return {
          title: fixName(obj.title || ''),
          sections,
          letter: fixName(String(obj.letter || '').replace(/\s+/g, ' ').trim()),
          model
        };
      } catch (_) {}
    }
  }
  throw new Error('translate-failed');
}

async function updateReflection(env) {
  const kv = env.MUSTARDSEED_DATA;
  if (!kv) return 'reflection: no-kv';
  if (!env.AI || typeof env.AI.run !== 'function') return 'reflection: no-ai';

  const today = tpeDate();
  let qt = null;
  try {
    const raw = await kv.get('qt-data.json', 'text');
    if (raw) qt = JSON.parse(raw);
  } catch (_) {}
  if (!qt || !qt.reading) return 'reflection: qt-missing';

  let en;
  try {
    en = parseEnQT(await fetchEnQT());
  } catch (e) {
    return `reflection-skip: en-fail ${e.message}`;
  }
  if (en.date !== today) return `reflection-skip: en 仍是 ${en.date}`;
  if (!en.sections.length || !en.letter) return 'reflection-skip: en 内容为空';

  // 英文页与中文主题必须同章，否则宁可不写（避免「哥林多后书」配「阿摩司书」的默想）
  const enM = en.reading.match(/^(.*?)\s*(\d+)\s*:\s*(\d+)/);
  const zhM = String(qt.reading).match(/^(.+?)(\d+)[：:](\d+)/);
  if (enM && zhM) {
    const enBook = EN_BOOK_ZH[enM[1].trim()];
    const sameBook = enBook === zhM[1].trim();
    const sameChapter = Number(enM[2]) === Number(zhM[2]);
    if (!sameBook || !sameChapter) {
      // 英文站偶尔把书卷标错（如 2 Corinthians 标成 2 Chronicles），
      // 此时用默想小节标题里的「章:节」复核：全部落在同一章、且含中文经文的起始节，才继续。
      const refs = [...en.sections.map((s) => String(s.heading || '')).join(' ').matchAll(/(\d+)\s*:\s*(\d+)/g)]
        .map((m) => [Number(m[1]), Number(m[2])]);
      const zhCh = Number(zhM[2]);
      const zhV = Number(zhM[3]);
      const headingsAgree = refs.length > 0 && refs.every(([ch]) => ch === zhCh) && refs.some(([, v]) => v === zhV);
      if (!headingsAgree) {
        return `reflection-skip: 不同章（en ${en.reading} / zh ${qt.reading}）`;
      }
    }
  }

  let prev = null;
  try {
    prev = JSON.parse(await kv.get('qt-reflection.json', 'text'));
  } catch (_) {}
  if (prev && prev.date === today && prev.locked === true) {
    return 'reflection-locked';
  }
  if (
    prev &&
    prev.date === today &&
    prev.sourceTitle === en.title &&
    prev.enChars === en.chars &&
    prev.promptVersion === REFLECTION_PROMPT_VERSION
  ) {
    return 'reflection-unchanged';
  }

  let zh;
  try {
    zh = await translateReflection(env, en);
  } catch (e) {
    return `reflection-skip: ${e.message}`;
  }

  const data = {
    date: today,
    dateLabel: tpeLabelDate(today),
    title: zh.title || '',
    titleEn: en.title,
    sourceUrl: QT_EN_HOME,
    sourceLabel: 'Duranno · Living Life（英文 QT）',
    sourceReading: en.reading,
    enChars: en.chars,
    reflection: zh.sections,
    letter: zh.letter,
    updated: tpeStamp(),
    updatedLabel: tpeLabel(),
    model: zh.model,
    promptVersion: REFLECTION_PROMPT_VERSION
  };
  // 默想与祷文另存一份最近 7 天的归档，仅供留底；当前数据与网页/App 始终只保留当天
  let history = [];
  try {
    const rawHistory = await kv.get('qt-reflection-history.json', 'text');
    const parsed = rawHistory ? JSON.parse(rawHistory) : null;
    if (parsed && Array.isArray(parsed.items)) history = parsed.items;
  } catch (_) {}
  const items = [data, ...history.filter((it) => it && it.date && it.date !== data.date)]
    .slice(0, REFLECTION_KEEP_DAYS);
  await kv.put(
    'qt-reflection-history.json',
    JSON.stringify({ keepDays: REFLECTION_KEEP_DAYS, updated: tpeStamp(), items }, null, 2) + '\n'
  );
  await kv.put('qt-reflection.json', JSON.stringify(data, null, 2) + '\n');
  return `reflection-ok: ${today} ${zh.sections.length} 段｜${zh.model}`;
}

function tpeLabelDate(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  return `${y}年${m}月${d}日`;
}


// —— 日文 / 韩文灵修：把英文原版 QT（标题、经文、默想、祷文）译成日语 / 韩语，供 ja/qt.html、ko/qt.html 使用 ——
const QT_TRANS_VERSION = 2;
const EN_BOOK_JA = {
  Genesis: '創世記', Exodus: '出エジプト記', Leviticus: 'レビ記', Numbers: '民数記', Deuteronomy: '申命記',
  Joshua: 'ヨシュア記', Judges: '士師記', Ruth: 'ルツ記', '1 Samuel': 'サムエル記上', '2 Samuel': 'サムエル記下',
  '1 Kings': '列王記上', '2 Kings': '列王記下', '1 Chronicles': '歴代誌上', '2 Chronicles': '歴代誌下',
  Ezra: 'エズラ記', Nehemiah: 'ネヘミヤ記', Esther: 'エステル記', Job: 'ヨブ記', Psalms: '詩篇', Psalm: '詩篇',
  Proverbs: '箴言', Ecclesiastes: '伝道者の書', 'Song of Songs': '雅歌', Isaiah: 'イザヤ書', Jeremiah: 'エレミヤ書',
  Lamentations: '哀歌', Ezekiel: 'エゼキエル書', Daniel: 'ダニエル書', Hosea: 'ホセア書', Joel: 'ヨエル書',
  Amos: 'アモス書', Obadiah: 'オバデヤ書', Jonah: 'ヨナ書', Micah: 'ミカ書', Nahum: 'ナホム書',
  Habakkuk: 'ハバクク書', Zephaniah: 'ゼパニヤ書', Haggai: 'ハガイ書', Zechariah: 'ゼカリヤ書', Malachi: 'マラキ書',
  Matthew: 'マタイの福音書', Mark: 'マルコの福音書', Luke: 'ルカの福音書', John: 'ヨハネの福音書', Acts: '使徒の働き',
  Romans: 'ローマ人への手紙', '1 Corinthians': 'コリント人への手紙第一', '2 Corinthians': 'コリント人への手紙第二',
  Galatians: 'ガラテヤ人への手紙', Ephesians: 'エペソ人への手紙', Philippians: 'ピリピ人への手紙',
  Colossians: 'コロサイ人への手紙', '1 Thessalonians': 'テサロニケ人への手紙第一', '2 Thessalonians': 'テサロニケ人への手紙第二',
  '1 Timothy': 'テモテへの手紙第一', '2 Timothy': 'テモテへの手紙第二', Titus: 'テトスへの手紙', Philemon: 'ピレモンへの手紙',
  Hebrews: 'ヘブル人への手紙', James: 'ヤコブの手紙', '1 Peter': 'ペテロの手紙第一', '2 Peter': 'ペテロの手紙第二',
  '1 John': 'ヨハネの手紙第一', '2 John': 'ヨハネの手紙第二', '3 John': 'ヨハネの手紙第三', Jude: 'ユダの手紙',
  Revelation: 'ヨハネの黙示録'
};
const EN_BOOK_KO = {
  Genesis: '창세기', Exodus: '출애굽기', Leviticus: '레위기', Numbers: '민수기', Deuteronomy: '신명기',
  Joshua: '여호수아', Judges: '사사기', Ruth: '룻기', '1 Samuel': '사무엘상', '2 Samuel': '사무엘하',
  '1 Kings': '열왕기상', '2 Kings': '열왕기하', '1 Chronicles': '역대상', '2 Chronicles': '역대하',
  Ezra: '에스라', Nehemiah: '느헤미야', Esther: '에스더', Job: '욥기', Psalms: '시편', Psalm: '시편',
  Proverbs: '잠언', Ecclesiastes: '전도서', 'Song of Songs': '아가', Isaiah: '이사야', Jeremiah: '예레미야',
  Lamentations: '예레미야애가', Ezekiel: '에스겔', Daniel: '다니엘', Hosea: '호세아', Joel: '요엘',
  Amos: '아모스', Obadiah: '오바댜', Jonah: '요나', Micah: '미가', Nahum: '나훔',
  Habakkuk: '하박국', Zephaniah: '스바냐', Haggai: '학개', Zechariah: '스가랴', Malachi: '말라기',
  Matthew: '마태복음', Mark: '마가복음', Luke: '누가복음', John: '요한복음', Acts: '사도행전',
  Romans: '로마서', '1 Corinthians': '고린도전서', '2 Corinthians': '고린도후서', Galatians: '갈라디아서',
  Ephesians: '에베소서', Philippians: '빌립보서', Colossians: '골로새서', '1 Thessalonians': '데살로니가전서',
  '2 Thessalonians': '데살로니가후서', '1 Timothy': '디모데전서', '2 Timothy': '디모데후서', Titus: '디도서',
  Philemon: '빌레몬서', Hebrews: '히브리서', James: '야고보서', '1 Peter': '베드로전서', '2 Peter': '베드로후서',
  '1 John': '요한일서', '2 John': '요한이서', '3 John': '요한삼서', Jude: '유다서', Revelation: '요한계시록'
};
const QT_LANG_CFG = {
  ja: {
    file: 'qt-ja.json', history: 'qt-ja-history.json', bookMap: EN_BOOK_JA,
    sourceLabel: 'Duranno · Living Life（英語 QT）· 当サイト翻訳',
    system: '你是专业的英文到日语（日本語）的基督教灵修文字译者：忠于原意，语气庄重、自然通顺，使用日本教会惯用的圣经用语（神、主、御言葉、祈り、恵み、救い、悔い改め、教会、聖霊）。' +
      '小标题里的经文章节标记如 (2:1–5) 保留原样的数字与括号，只翻译标题文字。逐节翻译 verses，节数不变、n 保持原数字，不要合并或省略。' +
      'letter 要像自然的日语祷告，结尾以「イエスの御名によって祈ります。アーメン。」收束。只输出 JSON。'
  },
  ko: {
    file: 'qt-ko.json', history: 'qt-ko-history.json', bookMap: EN_BOOK_KO,
    sourceLabel: 'Duranno · Living Life(영어 QT) · 본 사이트 번역',
    system: '你是专业的英文到韩语（한국어）的基督教灵修文字译者：忠于原意，语气庄重、自然通顺，使用韩国教会惯用的用语（하나님, 주님, 말씀, 기도, 은혜, 구원, 회개, 교회, 성령）。' +
      '小标题里的经文章节标记如 (2:1–5) 保留原样的数字与括号，只翻译标题文字。逐节翻译 verses，节数不变、n 保持原数字，不要合并或省略。' +
      'letter 要像自然的韩语祷告，结尾以「예수님의 이름으로 기도합니다. 아멘.」收束。只输出 JSON。'
  }
};

function langDateInfo(ymd, lang) {
  const [y, m, d] = String(ymd || '').split('-').map(Number);
  if (!y || !m || !d) return { dateLabel: ymd || '', weekday: '' };
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (lang === 'ja') return { dateLabel: `${y}年${m}月${d}日`, weekday: ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'][w] };
  return { dateLabel: `${y}년 ${m}월 ${d}일`, weekday: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'][w] };
}

function localizeReadingLang(reading, lang) {
  const m = String(reading || '').match(/^(.*?)\s*(\d+\s*:\s*\d+(?:\s*-\s*\d+)?)\s*$/);
  if (!m) return reading || '';
  const book = m[1].trim();
  const map = QT_LANG_CFG[lang] && QT_LANG_CFG[lang].bookMap;
  const lb = (map && map[book]) || book;
  const nums = m[2].replace(/\s+/g, '');
  return lang === 'ja' ? lb + nums : lb + ' ' + nums;
}

// 英文书卷名 → 日本聖書協会「聖書本文検索」的新共同訳书卷代码（旧约用 Old 字段，新约用 New 字段）
const JA_JBS_BOOKS = {
  Genesis: ['old', 'nigen', '創世記'], Exodus: ['old', 'niexo', '出エジプト記'], Leviticus: ['old', 'nilev', 'レビ記'],
  Numbers: ['old', 'ninum', '民数記'], Deuteronomy: ['old', 'nideu', '申命記'], Joshua: ['old', 'nijos', 'ヨシュア記'],
  Judges: ['old', 'nijdg', '士師記'], Ruth: ['old', 'nirut', 'ルツ記'], '1 Samuel': ['old', 'ni1sa', 'サムエル記上'],
  '2 Samuel': ['old', 'ni2sa', 'サムエル記下'], '1 Kings': ['old', 'ni1ki', '列王記上'], '2 Kings': ['old', 'ni2ki', '列王記下'],
  '1 Chronicles': ['old', 'ni1ch', '歴代誌上'], '2 Chronicles': ['old', 'ni2ch', '歴代誌下'], Ezra: ['old', 'niezr', 'エズラ記'],
  Nehemiah: ['old', 'nineh', 'ネヘミヤ記'], Esther: ['old', 'niest', 'エステル記'], Job: ['old', 'nijob', 'ヨブ記'],
  Psalms: ['old', 'nipsa', '詩編'], Psalm: ['old', 'nipsa', '詩編'], Proverbs: ['old', 'nipro', '箴言'],
  Ecclesiastes: ['old', 'niqoh', 'コヘレトの言葉'], 'Song of Songs': ['old', 'nison', '雅歌'], Isaiah: ['old', 'niisa', 'イザヤ書'],
  Jeremiah: ['old', 'nijer', 'エレミヤ書'], Lamentations: ['old', 'nilam', '哀歌'], Ezekiel: ['old', 'nieze', 'エゼキエル書'],
  Daniel: ['old', 'nidan', 'ダニエル書'], Hosea: ['old', 'nihos', 'ホセア書'], Joel: ['old', 'nijoe', 'ヨエル書'],
  Amos: ['old', 'niamo', 'アモス書'], Obadiah: ['old', 'nioba', 'オバデヤ書'], Jonah: ['old', 'nijon', 'ヨナ書'],
  Micah: ['old', 'nimic', 'ミカ書'], Nahum: ['old', 'ninah', 'ナホム書'], Habakkuk: ['old', 'nihab', 'ハバクク書'],
  Zephaniah: ['old', 'nizep', 'ゼファニヤ書'], Haggai: ['old', 'nihag', 'ハガイ書'], Zechariah: ['old', 'nizec', 'ゼカリヤ書'],
  Malachi: ['old', 'nimal', 'マラキ書'],
  Matthew: ['new', 'nimat', 'マタイによる福音書'], Mark: ['new', 'nimar', 'マルコによる福音書'], Luke: ['new', 'niluk', 'ルカによる福音書'],
  John: ['new', 'nijoh', 'ヨハネによる福音書'], Acts: ['new', 'niact', '使徒言行録'], Romans: ['new', 'nirom', 'ローマの信徒への手紙'],
  '1 Corinthians': ['new', 'ni1co', 'コリントの信徒への手紙一'], '2 Corinthians': ['new', 'ni2co', 'コリントの信徒への手紙二'],
  Galatians: ['new', 'nigal', 'ガラテヤの信徒への手紙'], Ephesians: ['new', 'nieph', 'エフェソの信徒への手紙'],
  Philippians: ['new', 'niphi', 'フィリピの信徒への手紙'], Colossians: ['new', 'nicol', 'コロサイの信徒への手紙'],
  '1 Thessalonians': ['new', 'ni1th', 'テサロニケの信徒への手紙一'], '2 Thessalonians': ['new', 'ni2th', 'テサロニケの信徒への手紙二'],
  '1 Timothy': ['new', 'ni1ti', 'テモテへの手紙一'], '2 Timothy': ['new', 'ni2ti', 'テモテへの手紙二'],
  Titus: ['new', 'nitit', 'テトスへの手紙'], Philemon: ['new', 'niphm', 'フィレモンへの手紙'],
  Hebrews: ['new', 'niheb', 'ヘブライ人への手紙'], James: ['new', 'nijam', 'ヤコブの手紙'],
  '1 Peter': ['new', 'ni1pe', 'ペトロの手紙一'], '2 Peter': ['new', 'ni2pe', 'ペトロの手紙二'],
  '1 John': ['new', 'ni1jo', 'ヨハネの手紙一'], '2 John': ['new', 'ni2jo', 'ヨハネの手紙二'],
  '3 John': ['new', 'ni3jo', 'ヨハネの手紙三'], Jude: ['new', 'nijud', 'ユダの手紙'], Revelation: ['new', 'nirev', 'ヨハネの黙示録']
};
const KO_BOOKS = {
  Genesis: '창세기', Exodus: '출애굽기', Leviticus: '레위기', Numbers: '민수기', Deuteronomy: '신명기',
  Joshua: '여호수아', Judges: '사사기', Ruth: '룻기', '1 Samuel': '사무엘상', '2 Samuel': '사무엘하',
  '1 Kings': '열왕기상', '2 Kings': '열왕기하', '1 Chronicles': '역대상', '2 Chronicles': '역대하',
  Ezra: '에스라', Nehemiah: '느헤미야', Esther: '에스더', Job: '욥기', Psalms: '시편', Psalm: '시편',
  Proverbs: '잠언', Ecclesiastes: '전도서', 'Song of Songs': '아가', Isaiah: '이사야', Jeremiah: '예레미야',
  Lamentations: '예레미야애가', Ezekiel: '에스겔', Daniel: '다니엘', Hosea: '호세아', Joel: '요엘',
  Amos: '아모스', Obadiah: '오바댜', Jonah: '요나', Micah: '미가', Nahum: '나훔',
  Habakkuk: '하박국', Zephaniah: '스바냐', Haggai: '학개', Zechariah: '스가랴', Malachi: '말라기',
  Matthew: '마태복음', Mark: '마가복음', Luke: '누가복음', John: '요한복음', Acts: '사도행전',
  Romans: '로마서', '1 Corinthians': '고린도전서', '2 Corinthians': '고린도후서', Galatians: '갈라디아서',
  Ephesians: '에베소서', Philippians: '빌립보서', Colossians: '골로새서', '1 Thessalonians': '데살로니가전서',
  '2 Thessalonians': '데살로니가후서', '1 Timothy': '디모데전서', '2 Timothy': '디모데후서', Titus: '디도서',
  Philemon: '빌레몬서', Hebrews: '히브리서', James: '야고보서', '1 Peter': '베드로전서', '2 Peter': '베드로후서',
  '1 John': '요한일서', '2 John': '요한이서', '3 John': '요한삼서', Jude: '유다서', Revelation: '요한계시록'
};

function decodeBasicEntities(t) {
  return String(t || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}

// 日语经文：日本聖書協会官网「聖書本文検索」的新共同訳（官方公开检索页）
async function fetchJaBibleVerses(reading, count) {
  const m = String(reading || '').match(/^(.*?)\s*(\d+):(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return null;
  const book = m[1].trim(), ch = +m[2], v1 = +m[3], v2 = m[4] ? +m[4] : v1;
  const meta = JA_JBS_BOOKS[book];
  if (!meta) return null;
  const [testament, code, jaName] = meta;
  const body = new URLSearchParams({
    cmd: 'search', trans: 'ni', transBook: 'ni', testamenttype: testament, testamenttypeval: testament,
    chapterKeyword: String(ch), sectionKeyword: '', titlenameval: jaName, limitCount: '0'
  });
  const suffix = code.slice(2);
  if (testament === 'old') { body.set('bookNameNiOld', code); body.set('bookNameJcOld', 'jc' + suffix); }
  else { body.set('bookNameNiNew', code); body.set('bookNameJcNew', 'jc' + suffix); }
  const res = await fetch('https://www.bible.or.jp/read/vers_search/titlechapter.html', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.bible.or.jp/read/vers_search.html' },
    body: body.toString()
  });
  if (!res.ok) return null;
  const html = await res.text();
  const out = [];
  const re = /<div class="subject[^"]*">\d+:[^<]*?\/\s*(\d+)\s*章\s*(\d+)\s*節<\/div>\s*<div class="bibletext">([\s\S]*?)<\/div>/g;
  let mm;
  while ((mm = re.exec(html))) {
    const c = +mm[1], v = +mm[2];
    if (c !== ch || v < v1 || v > v2) continue;
    let text = decodeBasicEntities(mm[3].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (text) out.push({ n: v, text });
  }
  out.sort((a, b) => a.n - b.n);
  if (out.length !== count || out.some((v, i) => v.n !== v1 + i)) return null;
  return out;
}

// 韩语经文：Duranno（두란노）생명의 삶 官网今日 QT 页的 개역개정 经文
async function fetchKrBibleVerses(date, reading, count) {
  const m = String(reading || '').match(/^(.*?)\s*(\d+):(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return null;
  const book = m[1].trim(), ch = +m[2], v1 = +m[3], v2 = m[4] ? +m[4] : v1;
  const koBook = KO_BOOKS[book];
  if (!koBook) return null;
  const res = await fetch('https://www.duranno.com/qt/view/bible.asp?qtDate=' + encodeURIComponent(date), {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) return null;
  const buf = await res.arrayBuffer();
  let html;
  try { html = new TextDecoder('euc-kr').decode(buf); } catch (_) { return null; }
  const dm = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dm && html.indexOf(dm[1] + '.' + dm[2] + '.' + dm[3]) < 0) return null;
  const out = [];
  const re = /<th>\s*(\d+)\s*<\/th>\s*<td>([\s\S]*?)<\/td>/g;
  let mm;
  while ((mm = re.exec(html))) {
    const n = +mm[1];
    if (n < v1 || n > v2) continue;
    const text = decodeBasicEntities(mm[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (text) out.push({ n, text });
  }
  out.sort((a, b) => a.n - b.n);
  if (out.length !== count || out.some((v, i) => v.n !== v1 + i)) return null;
  return out;
}

async function translateLocaleQT(env, en, lang) {
  const cfg = QT_LANG_CFG[lang];
  const payload = {
    title: en.title,
    sections: en.sections.map((s) => ({ heading: s.heading, paragraphs: s.paragraphs, question: s.question })),
    letter: en.letter,
    verses: en.verses.map((v) => ({ n: v.n, text: v.text }))
  };
  const user =
    '把下面的英文灵修材料完整翻译成目标语言（' + (lang === 'ja' ? '日本語' : '한국어') + '），只输出一个 JSON，字段与输入一致：' +
    'title、sections[{heading,paragraphs,question}]、letter、verses[{n,text}]；不要解释、不要代码块、不要额外文字。' +
    'verses 必须逐节翻译，节数与 n 不变；某节没有问题就把 question 留空字符串。\n\n' +
    JSON.stringify(payload, null, 1);
  for (const model of AI_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await env.AI.run(model, {
          messages: [
            { role: 'system', content: cfg.system },
            { role: 'user', content: user }
          ],
          max_tokens: 3600,
          temperature: 0,
          chat_template_kwargs: { enable_thinking: false }
        });
        const obj = parseJsonLoose(pickAiText(r));
        if (!obj || !Array.isArray(obj.sections) || !Array.isArray(obj.verses)) continue;
        if (obj.sections.length !== payload.sections.length || obj.verses.length !== payload.verses.length) continue;
        const sections = payload.sections.map((src, i) => {
          const t = obj.sections[i] || {};
          return {
            heading: String(t.heading || src.heading).replace(/\s+/g, ' ').trim(),
            paragraphs: (Array.isArray(t.paragraphs) ? t.paragraphs : [])
              .map((p) => normalizeZhRef(String(p).replace(/\s+/g, ' ').trim()))
              .filter(Boolean),
            question: String(t.question || '').replace(/\s+/g, ' ').trim()
          };
        });
        if (sections.some((s) => !s.paragraphs.length)) continue;
        const verses = payload.verses.map((src, i) => {
          const t = obj.verses[i] || {};
          return { n: src.n, text: String(t.text || '').replace(/\s+/g, ' ').trim() };
        });
        if (verses.some((v) => !v.text)) continue;
        const letter = String(obj.letter || '').replace(/\s+/g, ' ').trim();
        const title = String(obj.title || '').replace(/\s+/g, ' ').trim();
        if (!title || !letter) continue;
        return { title, sections, letter, verses, model };
      } catch (_) {}
    }
  }
  throw new Error('translate-failed');
}

async function updateLocaleQT(env, en) {
  const kv = env.MUSTARDSEED_DATA;
  if (!kv || !env.AI || typeof env.AI.run !== 'function') return ['locale:no-ai'];
  const out = [];
  for (const lang of ['ja', 'ko']) {
    const cfg = QT_LANG_CFG[lang];
    let prev = null;
    try { prev = JSON.parse(await kv.get(cfg.file, 'text')); } catch (_) {}
    if (prev && prev.date === en.date && prev.sourceTitle === en.title && prev.translationVersion === QT_TRANS_VERSION) {
      out.push(`${lang}-unchanged`);
      continue;
    }
    try {
      const tr = await translateLocaleQT(env, en, lang);
      // 经文优先使用当地使用人数最多的译本：日语=新共同訳（日本聖書協会公开检索），韩语=개역개정（Duranno 官网今日 QT）
      let verses = tr.verses, verseLabel = '';
      try {
        const official = lang === 'ja'
          ? await fetchJaBibleVerses(en.reading, tr.verses.length)
          : await fetchKrBibleVerses(en.date, en.reading, tr.verses.length);
        if (official && official.length === tr.verses.length) {
          verses = official;
          verseLabel = lang === 'ja' ? '新共同訳' : '개역개정';
        }
      } catch (_) {}
      const now = tpe();
      const hhmm = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;
      const di = langDateInfo(en.date, lang);
      const data = {
        date: en.date,
        dateLabel: di.dateLabel,
        weekday: di.weekday,
        title: tr.title,
        reading: localizeReadingLang(en.reading, lang),
        verses,
        verseLabel,
        sections: tr.sections,
        letter: tr.letter,
        sourceUrl: en.sourceUrl,
        sourceLabel: cfg.sourceLabel,
        sourceTitle: en.title,
        translationVersion: QT_TRANS_VERSION,
        updated: `${tpeDate()} ${hhmm}`,
        updatedLabel: `${di.dateLabel} ${hhmm}`.trim()
      };
      let history = [];
      try {
        const rawHistory = await kv.get(cfg.history, 'text');
        const parsed = rawHistory ? JSON.parse(rawHistory) : null;
        if (parsed && Array.isArray(parsed.items)) history = parsed.items;
      } catch (_) {}
      const items = [data, ...history.filter((it) => it && it.date && it.date !== data.date)]
        .slice(0, REFLECTION_KEEP_DAYS);
      await kv.put(cfg.history, JSON.stringify({ keepDays: REFLECTION_KEEP_DAYS, updated: data.updated, items }, null, 2) + '\n');
      await kv.put(cfg.file, JSON.stringify(data, null, 2) + '\n');
      out.push(`${lang}-ok:${tr.model}`);
    } catch (e) {
      out.push(`${lang}-fail:${e.message}`);
    }
  }
  return out;
}

// —— 英文 QT 原版：抓 Duranno Living Life 英文页，原样存 qt-en.json（不经过翻译），供 en/qt.html 直接展示 ——
async function updateEnQT(env) {
  const kv = env.MUSTARDSEED_DATA;
  if (!kv) return 'en-qt: no-kv';
  let en;
  try {
    en = parseEnQT(await fetchEnQT());
  } catch (e) {
    return `en-qt-fail: ${e.message}`;
  }
  if (!en.title || !en.verses.length || !en.sections.length) return 'en-qt-skip: incomplete';
  const now = tpe();
  const hhmm = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;
  const data = {
    date: en.date,
    dateLabel: en.dateLabel,
    weekday: en.weekday,
    title: en.title,
    reading: en.reading,
    verses: en.verses,
    copyright: en.copyright || '',
    sections: en.sections,
    letter: en.letter,
    sourceUrl: en.sourceUrl,
    sourceLabel: 'Duranno · Living Life (English QT)',
    updated: `${tpeDate()} ${hhmm}`,
    updatedLabel: `${en.dateLabel || tpeDate()} ${hhmm}`.trim(),
  };
  let prev = null;
  try { prev = JSON.parse(await kv.get('qt-en.json', 'text')); } catch (_) {}
  if (prev && prev.date === data.date && prev.title === data.title && prev.letter === data.letter &&
      JSON.stringify(prev.sections) === JSON.stringify(data.sections) &&
      JSON.stringify(prev.verses) === JSON.stringify(data.verses)) {
    const loc = await updateLocaleQT(env, en);
    return `en-qt-unchanged | ${loc.join(', ')}`;
  }
  let history = [];
  try {
    const rawHistory = await kv.get('qt-en-history.json', 'text');
    const parsed = rawHistory ? JSON.parse(rawHistory) : null;
    if (parsed && Array.isArray(parsed.items)) history = parsed.items;
  } catch (_) {}
  const items = [data, ...history.filter((it) => it && it.date && it.date !== data.date)]
    .slice(0, REFLECTION_KEEP_DAYS);
  await kv.put('qt-en-history.json', JSON.stringify({ keepDays: REFLECTION_KEEP_DAYS, updated: data.updated, items }, null, 2) + '\n');
  await kv.put('qt-en.json', JSON.stringify(data, null, 2) + '\n');
  const loc = await updateLocaleQT(env, en);
  return `en-qt-ok: ${data.date} ${data.title} | ${loc.join(', ')}`;
}

export async function updateDaily(env) {
  const qt = await updateQT(env);
  const results = await Promise.allSettled([updateRPG(env), updateReflection(env), updateEnQT(env)]);
  const tails = results.map((r) => (r.status === 'fulfilled' ? r.value : `error: ${r.reason}`));
  return [qt, ...tails];
}

// 仅供本地解析测试使用（Worker 运行时不引用）
export const __internal = { parseYTFeed, pickYTEntry, parseYTVideo, normalizeReading, parseQT, parseEnQT, parseRPGPost, localizeReadingLang, langDateInfo };
