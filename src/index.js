// mustardseed 网站 — Worker 入口
// 1) /api/comments — 留言接口（GET 读取 / POST 发表），数据存 Cloudflare D1
// 2) /api/data、/api/asset — App 与网页取数取图（优先读 KV，回源 GitHub 兜底）
// 3) scheduled — 每日抓取《活泼的生命》与 RPG 经文，写入 KV
// 4) 其余请求全部转交静态资源托管（[assets]），含自定义 404

import { updateDaily } from './daily.js';
import { handleChat } from './chat.js';

// 访问统计起点：2027-01-01 00:00（北京时间）
const VISIT_STATS_START_TS = Math.floor(Date.parse('2027-01-01T00:00:00+08:00') / 1000);

/* ==================== 兜底 404 页面 ====================
 * 与仓库根目录 404.html 内容同步（修改 404.html 后请同步更新此常量），
 * 资源位于 src/：/src/site.css /src/shared.js /src/i18n.js /favicon.ico /mp3/Alleluia.mp3 /index.html */
const NOT_FOUND_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#16281C">
<title>404 · mustardseed</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="https://miaoda.feishu.cn/fonts/css2?family=Noto+Serif+SC:wght@400;600;700&amp;family=Noto+Sans+SC:wght@300;400;500&amp;family=Noto+Sans:wght@300;400;500&amp;family=Noto+Serif:wght@400;600;700&amp;family=Noto+Sans+JP:wght@300;400;500;700&amp;family=Noto+Sans+KR:wght@300;400;500;700&amp;display=swap">
<link rel="stylesheet" href="/src/site.css">
</head>
<body class="page-404 no-chap">
<div class="page">

  <!-- ===== 顶部：文字 logo + 语言切换 ===== -->
  <header class="site-header">
    <span class="logo" id="siteLogo"></span>
    <div class="lang-bar" id="langBar" role="group" data-i18n-aria="lang.label" aria-label="语言">
      </div>
  </header>

  <!-- ===== 404 主体 ===== -->
  <section class="nf-hero">
    <div class="sprout" aria-hidden="true"></div>
    <span class="nf-code" aria-hidden="true">404</span>
    <h1 data-i18n="404.title">页面不存在</h1>
    <p class="nf-desc" data-i18n="404.desc">您访问的页面可能已被移除或网址有误，请检查链接，或使用下方导航进入其他页面。</p>
    <a class="home-btn" href="/index.html" data-i18n="404.home">返回主页</a>
    <div class="hero-rule"></div>
  </section>

  <!-- ===== 联系合作 ===== -->
  <div class="contact-row">
    <a class="contact-link" href="mailto:xiaodongdaniel@icloud.com" data-i18n-aria="contact.label" aria-label="联系合作">
      <span class="contact-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg></span>
      <span data-i18n="contact.label">联系合作</span>
    </a>
  <div class="ms-player" id="msPlayer">
    <div class="ms-chip">
      <span class="ms-name">Alleluia</span>
      <span class="ms-time" id="msTime">0:00</span>
    </div>
    <button class="ms-btn" id="msPlay" data-i18n-aria="ms.play" aria-label="播放背景音乐">
            <span class="ms-btn-inner">
        <svg class="ms-ic-play" viewBox="0 0 24 24"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" fill="currentColor"/></svg>
        <svg class="ms-ic-pause" viewBox="0 0 24 24" style="display:none"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>
      </span>
    </button>
  </div>
  </div>

  <!-- ===== 站点主导航 ===== -->
  <nav class="site-nav" data-i18n-aria="nav.aria" aria-label="站点导航" id="siteNav"></nav>

  <!-- ===== 朗读条：固定于主导航与正文之间（非悬浮） ===== -->
  <div class="rd-strip" id="rdBar" role="region" data-i18n-aria="rd.control" aria-label="朗读控制">
    <button class="rd-btn" id="rdBtn" data-i18n-aria="rd.play" aria-label="朗读全文">
      <svg class="ic-play" viewBox="0 0 24 24"><path d="M7 4.6v14.8L20 12z" fill="currentColor"/></svg>
      <svg class="ic-pause" viewBox="0 0 24 24" style="display:none"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>
    </button>
    <div class="rd-info">
      <span class="rd-title" data-i18n="rd.title">朗读全文</span>
    </div>
    <button class="rd-set" id="rdSet" data-i18n-aria="rd.set" aria-label="朗读设置" aria-expanded="false">
      <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.63-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" fill="currentColor"/></svg>
    </button>
    <div class="rd-panel" id="rdSettings">
      <div class="rd-row">
        <span class="rd-row-label" data-i18n="rd.rate">语速</span>
        <input class="rd-slider" id="rdRate" type="range" min="0.5" max="1.5" step="0.05" value="1.15" data-i18n-aria="rd.rate" aria-label="语速">
        <span class="rd-val" id="rdRateVal">1.15</span>
      </div>
      <div class="rd-row">
        <span class="rd-row-label" data-i18n="rd.pitch">音调</span>
        <input class="rd-slider" id="rdPitch" type="range" min="0.5" max="1.5" step="0.05" value="1" data-i18n-aria="rd.pitch" aria-label="音调">
        <span class="rd-val" id="rdPitchVal">1.00</span>
      </div>
      <div class="rd-row">
        <span class="rd-row-label" data-i18n="rd.voice">语音</span>
        <button class="rd-voice" id="rdVoiceName" aria-label="切换语音">系统默认</button>
      </div>
    </div>
  </div>

  <footer>mustard<span class="seed">·</span>seed — <span data-i18n="footer.tag">让每个分享都像种子，落进土壤</span></footer>

</div>

  <audio id="msAudio" src="/mp3/Alleluia.mp3" preload="metadata" loop></audio>

<script>
/* ===== 语言字典（全站统一结构：键名约定见各页 data-i18n 属性） ===== */
window.I18N = {
'zh-CN':{
  'title':'404 · mustardseed',
  'lang.label':'语言',
  'nav.aria':'站点导航',
  'nav.home':'主页','nav.sermons':'讲道','nav.discussion':'讨论','nav.testimonies':'见证','nav.guestbook':'留言','nav.prayer':'祷告墙','nav.about':'关于','contact.label':'联系合作',
  '404.title':'页面不存在',
  '404.desc':'您访问的页面可能已被移除或网址有误，请检查链接，或使用下方导航进入其他页面。',
  '404.home':'返回主页',
  'footer.tag':'让每个分享都像种子，落进土壤',
  'ms.play':'播放背景音乐','ms.pause':'暂停背景音乐'
},
'en':{
  'title':'404 · mustardseed',
  'lang.label':'Language',
  'nav.aria':'Site navigation',
  'nav.home':'Home','nav.sermons':'Sermons','nav.discussion':'Discussion','nav.testimonies':'Testimonies','nav.guestbook':'Guestbook','nav.prayer':'Prayer Wall','nav.about':'About Us','contact.label':'Contact & Partner',
  '404.title':'Page not found',
  '404.desc':'The page you are looking for may have been moved or the address may be incorrect. Please check the link, or use the navigation below to explore the site.',
  '404.home':'Back to Home',
  'footer.tag':'May every sharing fall like a seed into the soil',
  'ms.play':'Play background music','ms.pause':'Pause background music'
},
'ja':{
  'title':'404 · mustardseed',
  'lang.label':'言語',
  'nav.aria':'サイトナビゲーション',
  'nav.home':'ホーム','nav.sermons':'説教','nav.discussion':'交流','nav.testimonies':'証し','nav.guestbook':'ゲストブック','nav.prayer':'祈りの壁','nav.about':'私たちについて','contact.label':'連絡・協力',
  '404.title':'ページが見つかりません',
  '404.desc':'お探しのページは移動されたか、URL が正しくない可能性があります。リンクをご確認いただくか、下のナビゲーションから他のページへお進みください。',
  '404.home':'ホームに戻る',
  'footer.tag':'すべての分かち合いが、種のように土に落ちますように',
  'ms.play':'BGMを再生','ms.pause':'BGMを一時停止'
},
'ko':{
  'title':'404 · mustardseed',
  'lang.label':'언어',
  'nav.aria':'사이트 내비게이션',
  'nav.home':'홈','nav.sermons':'설교','nav.discussion':'교제','nav.testimonies':'간증','nav.guestbook':'방명록','nav.prayer':'기도의 벽','nav.about':'소개','contact.label':'연락 및 협력',
  '404.title':'페이지를 찾을 수 없습니다',
  '404.desc':'찾으시는 페이지가 이동되었거나 주소가 올바르지 않을 수 있습니다. 링크를 확인하시거나 아래 탐색 메뉴를 이용해 다른 페이지로 이동해 주세요.',
  '404.home':'홈으로 돌아가기',
  'footer.tag':'모든 나눔이 씨앗처럼 흙에 떨어지기를',
  'ms.play':'배경 음악 재생','ms.pause':'배경 음악 일시정지'
}
};
</script><script src="/src/i18n.js"></script><script>window.RD_SEL = ['.nf-desc'];</script><script src="/src/shared.js"></script><script src="/src/visit.js?v=1" defer></script>
</body>
</html>
`;


/* ==================== 爬虫拦截（只挡恶意爬虫 / AI 采集，保留正常搜索收录） ==================== */
const SEARCH_BOT_RE = /(?:Googlebot|Google-InspectionTool|Storebot-Google|AdsBot-Google|Mediapartners-Google|bingbot|BingPreview|msnbot|adidxbot|Baiduspider|YandexBot|YandexImages|Sogou web spider|Sogou Pic Spider|360Spider|HaosouSpider|DuckDuckBot|Applebot(?!-Extended)|Slurp|Exabot|Yeti\/|Daum|SeznamBot|Qwantify|MojeekBot|PetalBot|Bravebot)/i;
const AI_BOT_RE = /(?:GPTBot|ChatGPT-User|ChatGPT-Agent|OAI-SearchBot|ClaudeBot|Claude-SearchBot|Claude-User|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Bytespider|Amazonbot|Applebot-Extended|Meta-ExternalAgent|Meta-ExternalFetcher|FacebookBot|cohere-ai|Diffbot|Omgilibot|Omgili|ImagesiftBot|YouBot|AI2Bot|Ai2Bot-Dolma|TimpiBot|Webzio-Extended|ICC-crawler|Kangaroo Bot|DataProvider|VelenPublicWebCrawler|QuillBot|StabilityBot|Deepcrawl|NeuralBot|PanguBot|ChatGLM|(?:Doubao|Qwen|Kimi|DeepSeek)(?:Bot|Spider|Crawler))/i;
const SCRIPT_BOT_RE = /(?:curl\/|wget\/|python-requests|python-urllib|python\/|aiohttp|httpx|scrapy|go-http-client|java\/|libwww-perl|http\.rb|ruby\/|php\/|node-fetch|axios\/|undici|headlesschrome|phantomjs|selenium|puppeteer|playwright|masscan|zmap|zgrab|nmap|shodan|censys|acunetix|sqlmap|nikto|wpscan|dirbuster|gobuster|nuclei|feroxbuster|ffuf|mj12bot|ahrefsbot|semrushbot|dotbot|blexbot|dataforseobot|zoominfobot|barkrowler|linkpadbot)/i;
const LINK_PREVIEW_RE = /(?:facebookexternalhit|Twitterbot|TelegramBot|WhatsApp|Discordbot|Slackbot|LinkedInBot|Pinterest|redditbot|Embedly|Quora Link Preview|SkypeUriPreview|vkShare|W3C_Validator|Google-PageRenderer|Feedly|Flipboard|Mastodon)/i;
const GENERIC_BOT_RE = /(?:^|[\s;(])([a-z0-9_-]*(?:bot|crawler|spider))\/[0-9a-z._-]+/i;
const SCANNER_PATH_RE = /^\/(?:wp-login\.php|wp-admin|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|admin\.php|cgi-bin|vendor\/|\.env|\.git|actuator|server-status|debug\.log)/i;

function botBlockResponse(request, url) {
  const ua = request.headers.get('User-Agent') || '';
  const path = url.pathname || '/';
  if (SEARCH_BOT_RE.test(ua)) return null;
  if (AI_BOT_RE.test(ua)) return forbiddenBot('ai-bot');
  if (SCANNER_PATH_RE.test(path)) return forbiddenBot('scanner-path');
  // API 供站点与 App 使用，不用脚本 UA 规则误伤（AI 爬虫上面已单独拦截）
  if (path.startsWith('/api/')) return null;
  if (!ua) return forbiddenBot('empty-ua');
  if (LINK_PREVIEW_RE.test(ua)) return null;
  if (SCRIPT_BOT_RE.test(ua)) return forbiddenBot('automation-client');
  if (GENERIC_BOT_RE.test(ua)) return forbiddenBot('generic-bot');
  return null;
}

function forbiddenBot(reason) {
  return new Response('Forbidden', {
    status: 403,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Bot-Guard': reason
    }
  });
}

export default {
  // Cloudflare Cron Trigger：在北京时间 05:00–08:40 之间每 20 分钟跑一次，
  // 抓到当天内容就写进 KV，没更新就等下一个时间点重试。
  // 相比 GitHub Actions 的 schedule（会被延迟或整趟丢弃），这里的触发更稳定。
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      updateDaily(env).then((lines) => console.log('[daily]', lines.join(' | ')))
    );
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // —— 恶意爬虫 / AI 采集拦截（正常搜索引擎白名单放行） ——
    const botBlocked = botBlockResponse(request, url);
    if (botBlocked) return botBlocked;

    // —— CORS：允许 App 内置页面（https://localhost）与第三方站点跨域调用 API ——
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type,Authorization',
          'Access-Control-Max-Age': '86400'
        }
      });
    }

    // —— 访客统计接口：公开上报 / 密码保护的后台查询 ——
    if (url.pathname === '/api/visit') {
      if (request.method === 'POST') return recordVisit(request, env, url);
      return json({ ok: false, error: 'method-not-allowed' }, 405);
    }
    if (url.pathname === '/api/visit-count') {
      if (request.method !== 'GET') return json({ ok: false, error: 'method-not-allowed' }, 405);
      return getVisitCount(env);
    }
    if (url.pathname === '/api/visits') {
      if (request.method !== 'GET') return json({ ok: false, error: 'method-not-allowed' }, 405);
      return getVisits(request, env, url);
    }

    // —— 留言接口 ——
    if (url.pathname === '/api/comments') {
      if (request.method === 'GET') return getComments(env, url);
      if (request.method === 'POST') return addComment(request, env);
      return json({ ok: false, error: 'method-not-allowed' }, 405);
    }
    // —— 祷告墙接口 ——
    if (url.pathname === '/api/prayers') {
      if (request.method === 'GET') return getPrayers(env);
      if (request.method === 'POST') return addPrayer(request, env);
      return json({ ok: false, error: 'method-not-allowed' }, 405);
    }
    // —— 留言回复接口（POST：发表回复；列表随留言一并返回） ——
    if (url.pathname === '/api/replies') {
      if (request.method === 'POST') return addReply(request, env);
      return json({ ok: false, error: 'method-not-allowed' }, 405);
    }
    // —— 首页中文问答（AI + 网站知识库，含中文英王钦定本） ——
    if (url.pathname === '/api/chat') {
      return handleChat(request, env);
    }
    // —— 注释数据导入（一次性，数据入库后删除） ——
    // —— App 取数/取图接口 ——
    // 背景：站点绑自定义域名后，静态文件会命中 Cloudflare 托管验证（challenge），
    // 浏览器能过、App（Dart http）拿不到；而走 Worker 路由的 /api/* 不受验证影响。
    // 所以把 App 需要的 JSON、图片、音频通过 /api 转发，App 与网页同源读取。
    //   GET /api/data?f=qt-data.json      → 白名单内的 JSON
    //   GET /api/asset?p=images/rpg/x.jpg → images/ 与 mp3/ 下的静态资源
    if (url.pathname === '/api/data' || url.pathname === '/api/asset') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return json({ ok: false, error: 'method-not-allowed' }, 405);
      }
      return proxyAsset(request, env, url);
    }

    // —— 安装包直链 ——
    // 背景：GitHub Release 资产在国内单个连接只有几十 KB/s，86 MB 要半小时以上。
    // 这里由 Worker 从边缘节点取回再转发，手机与电脑都能较快拿到最新 APK。
    if (url.pathname === '/api/apk' || url.pathname === '/apk/app-release.apk') {
      return proxyApk(request, env);
    }

    if (url.pathname.startsWith('/api/')) {
      return json({ ok: false, error: 'not-found' }, 404);
    }

    // —— 静态资源（index.html / sermons/ / 404 等） ——
    // 防御：ASSETS 缺失或异常时绝不抛错（否则 Cloudflare 显示 Error 1101），
    // 一律回退为渲染 404.html 或纯文本 404
    const notFound = async function () {
      return new Response(NOT_FOUND_HTML, {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    };

    if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return notFound();
    }
    try {
      const res = await env.ASSETS.fetch(request);
      // 资源不存在时显式渲染 404.html（兼容 Pages / Workers 两种部署的 404 差异）
      if (res.status === 404 && url.pathname !== '/404.html') {
        return notFound();
      }
      return res;
    } catch (e) {
      return notFound();
    }
  }
};

/* ==================== 访客来源统计 ====================
 * 记录每个页面的访问：IP、国家/地区/城市、访问时间、页面、来源、设备等。
 * 仅站长通过 /visitors.html 输入密码后查询，公开页面不展示任何统计。
 */
let visitsTableReady = false;

async function ensureVisitsTable(env) {
  if (visitsTableReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      page TEXT NOT NULL DEFAULT '/',
      title TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      ip TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      colo TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT '',
      asn TEXT NOT NULL DEFAULT '',
      org TEXT NOT NULL DEFAULT '',
      ua TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL DEFAULT 'desktop',
      model TEXT NOT NULL DEFAULT '',
      os TEXT NOT NULL DEFAULT '',
      browser TEXT NOT NULL DEFAULT '',
      app_version TEXT NOT NULL DEFAULT '',
      app_platform TEXT NOT NULL DEFAULT '',
      lang TEXT NOT NULL DEFAULT '',
      bot INTEGER NOT NULL DEFAULT 0
    )`
  ).run();
  try {
    const info = await env.DB.prepare('PRAGMA table_info(visits)').all();
    const existing = new Set((info.results || []).map((r) => r.name));
    for (const [col, ddl] of [
      ['model', "TEXT NOT NULL DEFAULT ''"],
      ['os', "TEXT NOT NULL DEFAULT ''"],
      ['browser', "TEXT NOT NULL DEFAULT ''"],
      ['app_version', "TEXT NOT NULL DEFAULT ''"],
      ['app_platform', "TEXT NOT NULL DEFAULT ''"]
    ]) {
      if (!existing.has(col)) {
        try { await env.DB.prepare(`ALTER TABLE visits ADD COLUMN ${col} ${ddl}`).run(); } catch (e) {}
      }
    }
  } catch (e) {}
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_visits_ts ON visits(ts)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_visits_page ON visits(page)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_visits_ip ON visits(ip)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_visits_country ON visits(country)').run();
  visitsTableReady = true;
}

function cleanVisitText(v, max) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function detectDevice(ua) {
  const u = String(ua || '').toLowerCase();
  if (/bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headless|curl|wget|python|scrapy/.test(u)) {
    return { device: 'bot', bot: 1 };
  }
  if (/ipad|tablet/.test(u)) return { device: 'tablet', bot: 0 };
  if (/mobi|iphone|android/.test(u)) return { device: 'mobile', bot: 0 };
  return { device: 'desktop', bot: 0 };
}

function trimVersion(v, maxParts) {
  const m = String(v || '').match(/\d+(?:[._]\d+)*/);
  if (!m) return '';
  let parts = m[0].replace(/_/g, '.').split('.').filter(Boolean);
  if (maxParts && parts.length > maxParts) parts = parts.slice(0, maxParts);
  while (parts.length > 1 && parts[parts.length - 1] === '0') parts.pop();
  return parts.join('.');
}

function parseModelFromUA(ua) {
  const u = String(ua || '');
  const ul = u.toLowerCase();
  if (/bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headless|curl|wget|python|scrapy/.test(ul)) return '';
  if (/iphone/.test(ul)) return 'iPhone';
  if (/ipad/.test(ul)) return 'iPad';
  if (/ipod/.test(ul)) return 'iPod touch';
  if (/harmonyos/i.test(u)) {
    const hm = u.match(/(?:HarmonyOS|OpenHarmony)[^;)]*;?\s*([A-Za-z0-9_-]{3,})?/i);
    if (hm && hm[1] && !/^(?:Build|Mobile|wv)$/i.test(hm[1])) return hm[1];
  }
  if (/android/i.test(u)) {
    const m = u.match(/Android\s+[\d.]+\s*;\s*(?:[a-z]{2}[-_][a-z]{2}\s*;\s*)?([^;)]+?)(?:\s+Build\/|\s+Build|\)|;|$)/i);
    if (m) {
      let model = m[1].trim();
      model = model.replace(/\s+wv$/i, '').trim();
      if (model && !/^(K|wv|Mobile|Linux|U|Android)$/i.test(model)) return model;
    }
  }
  if (/windows/i.test(u)) return 'Windows PC';
  if (/cros/i.test(u)) return 'Chromebook';
  if (/macintosh|mac os x/i.test(u)) return 'Mac';
  if (/linux/i.test(u)) return 'Linux PC';
  return '';
}

function parseOSFromUA(ua) {
  const u = String(ua || '');
  if (/iphone|ipad|ipod/i.test(u)) {
    const m = u.match(/(?:CPU (?:iPhone )?OS|OS)\s+(\d+(?:[._]\d+)*)/i);
    const v = m ? trimVersion(m[1], 3) : '';
    const osName = /ipad/i.test(u) ? 'iPadOS' : 'iOS';
    // Safari 26+ 会把 UA 里的系统版本冻结为 18.6/18.7，真实的 iOS 版本可从 Safari 的 Version/ 取
    const isSafari = /Safari\//.test(u) && !/(?:CriOS|FxiOS|EdgiOS|EdgA|OPiOS)\//.test(u);
    const svm = isSafari ? u.match(/Version\/(\d+(?:\.\d+)*)/i) : null;
    const sv = svm ? trimVersion(svm[1], 3) : '';
    const svMajor = sv ? parseInt(sv.split('.')[0], 10) : 0;
    const fixedV = (sv && svMajor >= 26 && /^18\.(?:6|7)$/.test(v)) ? sv : v;
    return osName + (fixedV ? ' ' + fixedV : '');
  }
  if (/harmonyos/i.test(u)) {
    const m = u.match(/HarmonyOS\s*(\d+(?:\.\d+)*)?/i);
    return 'HarmonyOS' + (m && m[1] ? ' ' + trimVersion(m[1], 3) : '');
  }
  if (/android/i.test(u)) {
    const m = u.match(/Android\s+(\d+(?:\.\d+)*)/i);
    return 'Android' + (m ? ' ' + trimVersion(m[1], 3) : '');
  }
  if (/windows nt/i.test(u)) {
    const m = u.match(/Windows NT\s+([\d.]+)/i);
    const mapv = { '10.0': '10/11', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP' };
    const v = m ? (mapv[m[1]] || m[1]) : '';
    return 'Windows' + (v ? ' ' + v : '');
  }
  if (/windows phone/i.test(u)) return 'Windows Phone';
  if (/cros/i.test(u)) return 'ChromeOS';
  if (/mac os x/i.test(u)) {
    const m = u.match(/Mac OS X\s+(\d+(?:[._]\d+)*)/i);
    const v = m ? trimVersion(m[1], 3) : '';
    // Safari 等浏览器在 macOS 11+ 会把 UA 里的系统版本冻结为 10.15.7，不能当成真实版本
    if (!v || v === '10.15.7' || v === '10.15') return 'macOS';
    return 'macOS ' + v;
  }
  if (/linux/i.test(u)) return 'Linux';
  return '';
}

function parseBrowserFromUA(ua) {
  const u = String(ua || '');
  const pick = (re) => { const m = u.match(re); return m ? trimVersion(m[1], 4) : ''; };
  let name = '', ver = '';
  if (/Edg(?:A|iOS)?\//.test(u)) { name = 'Edge'; ver = pick(/(?:EdgA|EdgiOS|Edg)\/([\d.]+)/); }
  else if (/OPR\/|Opera/.test(u)) { name = 'Opera'; ver = pick(/(?:OPR|Opera)[\/ ]([\d.]+)/); }
  else if (/SamsungBrowser\//.test(u)) { name = 'Samsung Internet'; ver = pick(/SamsungBrowser\/([\d.]+)/); }
  else if (/MicroMessenger\//.test(u)) { name = '微信内置浏览器'; ver = pick(/MicroMessenger\/([\d.]+)/); }
  else if (/Firefox\/|FxiOS\//.test(u)) { name = 'Firefox'; ver = pick(/(?:Firefox|FxiOS)\/([\d.]+)/); }
  else if (/CriOS\//.test(u)) { name = 'Chrome'; ver = pick(/CriOS\/([\d.]+)/); }
  else if (/Chrome\//.test(u)) { name = /; wv\)|Version\/4\.0 Chrome\//.test(u) ? 'Android WebView' : 'Chrome'; ver = pick(/Chrome\/([\d.]+)/); }
  else if (/Version\/[\d.]+.*Safari\//.test(u)) { name = 'Safari'; ver = pick(/Version\/([\d.]+)/); }
  else if (/Safari\//.test(u)) { name = 'Safari'; }
  else if (/MSIE|Trident/.test(u)) { name = 'IE'; ver = pick(/(?:MSIE |rv:)([\d.]+)/); }
  if (!name) return '';
  return cleanVisitText(name + (ver ? ' ' + ver : ''), 80);
}

function normalizeHintOS(name, ver, isApp) {
  const n = cleanVisitText(name || '', 40);
  const vRaw = cleanVisitText(ver || '', 40);
  if (!n) return '';
  const low = n.toLowerCase();
  let v = trimVersion(vRaw, 4);
  if (/windows/.test(low)) {
    if (isApp) {
      // App 直接上报真实系统版本（如 11 / 10），不需要按 Chrome platformVersion 规则换算
      v = trimVersion(vRaw, 3);
      return 'Windows' + (v ? ' ' + v : '');
    }
    // Chrome 的 platformVersion：Windows 11 为 13+（Windows 10 通常为 1-10）
    const major = parseInt((vRaw.match(/\d+/) || ['0'])[0], 10) || 0;
    if (major >= 13) v = '11';
    else if (major > 0) v = '10';
    return 'Windows' + (v ? ' ' + v : '');
  }
  if (/macos|mac os/.test(low)) return 'macOS' + (v ? ' ' + v : '');
  if (/chrome os|chromeos/.test(low)) return 'ChromeOS' + (v ? ' ' + v : '');
  if (/android/.test(low)) return 'Android' + (v ? ' ' + v : '');
  if (/ios|ipados/.test(low)) return (n === 'iOS' || low === 'ios' ? 'iOS' : n) + (v ? ' ' + v : '');
  return n + (v ? ' ' + v : '');
}

function parseClientInfo(ua, body) {
  const b = body || {};
  let model = cleanVisitText(b.model || '', 60);
  if (!model) model = parseModelFromUA(ua);
  else if (/^K$|^wv$|^Mobile$/i.test(model)) model = '';

  let os = normalizeHintOS(b.osName || '', b.osVersion || '', !!b.appPlatform);
  if (!os) os = parseOSFromUA(ua);

  let browser = '';
  const bName = cleanVisitText(b.browserName || '', 40);
  if (bName) {
    const bVer = trimVersion(b.browserVersion || '', 4);
    browser = bName + (bVer ? ' ' + bVer : '');
  } else {
    browser = parseBrowserFromUA(ua);
  }
  return {
    model: cleanVisitText(model, 60),
    os: cleanVisitText(os, 60),
    browser: cleanVisitText(browser, 80)
  };
}

function withClientInfo(row) {
  if (!row) return row;
  const info = (row.model && row.os && row.browser) ? null : parseClientInfo(row.ua || '', {});
  let os = row.os || (info ? info.os : '');
  // 旧记录里同样可能存了被浏览器冻结的 macOS 10.15.7，展示时去掉不准确的版本号
  if (/^macOS 10\.15(\.\d+)?$/i.test(os)) os = 'macOS';
  // Safari 26+ 旧记录里存的 iOS 18.6/18.7 也是冻结值，按 UA 重算真实版本
  if (/^iOS 18\.(?:6|7)$/i.test(os)) {
    const fixedOs = parseOSFromUA(row.ua || '');
    if (/^iOS \d/.test(fixedOs) && !/^iOS 18\.(?:6|7)$/i.test(fixedOs)) os = fixedOs;
  }
  return {
    ...row,
    model: row.model || (info ? info.model : ''),
    os,
    browser: row.browser || (info ? info.browser : '')
  };
}

async function recordVisit(request, env, url) {
  try {
    let body = {};
    try {
      const text = await request.text();
      if (text && text.length <= 4096) body = JSON.parse(text);
    } catch (e) {}

    let page = cleanVisitText(body.page || '', 300);
    if (page && !page.startsWith('/')) page = '/' + page;
    page = (page.split('#')[0].split('?')[0] || '/').slice(0, 300);
    page = page.replace(/\/index\.html$/i, '/') || '/';
    if (page === '/visitors.html' || page === '/visitors') return new Response(null, { status: 204 });

    await ensureVisitsTable(env);

    const ua = cleanVisitText(request.headers.get('User-Agent') || '', 400);
    const uaDetected = detectDevice(ua);
    const appVersion = cleanVisitText(body.appVersion || '', 60);
    let appPlatform = cleanVisitText(body.appPlatform || '', 20).toLowerCase();
    if (!/^(android|macos|windows|ios|linux)$/.test(appPlatform)) appPlatform = '';
    const device = appPlatform
      ? ((appPlatform === 'android' || appPlatform === 'ios') ? 'mobile' : 'desktop')
      : uaDetected.device;
    const bot = appPlatform ? 0 : uaDetected.bot;
    const clientInfo = parseClientInfo(ua, body);
    if (appPlatform) {
      if (!clientInfo.browser) clientInfo.browser = '芥菜种 App';
      const appDefaultModel = appPlatform === 'android' ? 'Android 手机' : (appPlatform === 'macos' ? 'Mac' : (appPlatform === 'windows' ? 'Windows PC' : ''));
      if (!clientInfo.model && appDefaultModel) clientInfo.model = appDefaultModel;
    }
    const cf = request.cf || {};
    const ip =
      request.headers.get('CF-Connecting-IP') ||
      (request.headers.get('X-Forwarded-For') || '').split(',')[0].trim() ||
      request.headers.get('X-Real-IP') || '';
    const referrer = cleanVisitText(body.ref || request.headers.get('Referer') || '', 500);

    await env.DB.prepare(
      `INSERT INTO visits (ts, page, title, referrer, ip, country, region, city, colo, timezone, asn, org, ua, device, model, os, browser, app_version, app_platform, lang, bot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      Math.floor(Date.now() / 1000),
      page || '/',
      cleanVisitText(body.title || '', 200),
      referrer,
      cleanVisitText(ip, 64),
      cleanVisitText(cf.country || request.headers.get('CF-IPCountry') || '', 8).toUpperCase(),
      cleanVisitText(cf.region || '', 80),
      cleanVisitText(cf.city || '', 80),
      cleanVisitText(cf.colo || '', 16),
      cleanVisitText(cf.timezone || '', 64),
      cleanVisitText(cf.asn == null ? '' : cf.asn, 24),
      cleanVisitText(cf.asOrganization || '', 120),
      ua,
      device,
      clientInfo.model,
      clientInfo.os,
      clientInfo.browser,
      appVersion,
      appPlatform,
      cleanVisitText(body.lang || '', 20),
      bot
    ).run();

    return new Response(null, { status: 204 });
  } catch (e) {
    console.error('[visit] record failed', e);
    return json({ ok: false, error: 'record-failed' }, 500);
  }
}

async function getVisitCount(env) {
  try {
    await ensureVisitsTable(env);
    const row = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM visits WHERE ts >= ?'
    ).bind(VISIT_STATS_START_TS).first();
    return json({
      ok: true,
      count: Number((row && row.n) || 0),
      since: '2027-01-01'
    });
  } catch (e) {
    console.error('[visit-count] query failed', e);
    return json({ ok: false, error: 'query-failed' }, 500);
  }
}

function safeKeyEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function shanghaiTime(ts) {
  try {
    return new Date(ts * 1000).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', hour12: false,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  } catch (e) {
    return new Date(ts * 1000).toISOString();
  }
}

async function verifyVisitKey(env, given) {
  const expected = env.VISIT_ADMIN_KEY || '';
  if (expected) return safeKeyEqual(given, expected);
  const salt = env.VISIT_ADMIN_SALT || '';
  const hash = env.VISIT_ADMIN_HASH || '';
  if (!salt || !hash) return null;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + given));
  const hex = Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  return safeKeyEqual(hex, hash.toLowerCase());
}

function buildDailyRegions(rows) {
  const days = new Map();
  for (const r of rows || []) {
    const day = r.day || '';
    if (!day) continue;
    const n = Number(r.n || 0);
    const ipKey = r.ip || 'unknown';
    if (!days.has(day)) days.set(day, { day, visits: 0, ips: new Set(), regions: new Map() });
    const d = days.get(day);
    d.visits += n;
    d.ips.add(ipKey);
    const locKey = [r.country || '', r.region || '', r.city || ''].join('\u001f');
    if (!d.regions.has(locKey)) {
      d.regions.set(locKey, {
        country: r.country || '', region: r.region || '', city: r.city || '',
        visits: 0, ips: new Set(), pages: new Map()
      });
    }
    const loc = d.regions.get(locKey);
    loc.visits += n;
    loc.ips.add(ipKey);
    const page = r.page || '/';
    if (!loc.pages.has(page)) {
      loc.pages.set(page, { page, title: r.title || '', visits: 0, ips: new Set(), lastTs: 0 });
    }
    const pg = loc.pages.get(page);
    pg.visits += n;
    if (!pg.title && r.title) pg.title = r.title;
    if (Number(r.lastTs || 0) > pg.lastTs) pg.lastTs = Number(r.lastTs || 0);
    pg.ips.add(ipKey);
  }
  const byVisitorsThenVisits = (a, b) => (b.ips.size - a.ips.size) || (b.visits - a.visits);
  return Array.from(days.values())
    .sort((a, b) => b.day.localeCompare(a.day))
    .map((d) => ({
      day: d.day,
      visitors: d.ips.size,
      visits: d.visits,
      regions: Array.from(d.regions.values())
        .sort(byVisitorsThenVisits)
        .map((loc) => ({
          country: loc.country,
          region: loc.region,
          city: loc.city,
          visitors: loc.ips.size,
          visits: loc.visits,
          pages: Array.from(loc.pages.values())
            .sort((a, b) => (b.visits - a.visits) || (b.ips.size - a.ips.size) || a.page.localeCompare(b.page))
            .map((pg) => ({
              page: pg.page,
              title: pg.title,
              visitors: pg.ips.size,
              visits: pg.visits,
              lastTs: pg.lastTs || 0
            }))
        }))
    }));
}

async function getVisits(request, env, url) {
  const auth = request.headers.get('Authorization') || '';
  const given = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const verified = await verifyVisitKey(env, given);
  if (verified === null) return json({ ok: false, error: 'admin-key-not-configured' }, 503);
  if (!verified) return json({ ok: false, error: 'unauthorized' }, 401);

  try {
    await ensureVisitsTable(env);

    const where = [];
    const params = [];
    // 统计范围从 2027-01-01 00:00（北京时间）开始，暂不纳入 2026 年及之前的访问记录
    where.push('ts >= ?');
    params.push(VISIT_STATS_START_TS);
    const from = (url.searchParams.get('from') || '').trim();
    const to = (url.searchParams.get('to') || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      where.push('ts >= ?');
      params.push(Math.floor(Date.parse(from + 'T00:00:00+08:00') / 1000));
    } else {
      const daysRaw = (url.searchParams.get('days') || '30').trim();
      const days = daysRaw === 'all' ? 0 : Math.min(3650, Math.max(1, parseInt(daysRaw, 10) || 30));
      if (days > 0) {
        where.push('ts >= ?');
        params.push(Math.floor(Date.now() / 1000) - days * 86400);
      }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      where.push('ts <= ?');
      params.push(Math.floor(Date.parse(to + 'T23:59:59+08:00') / 1000));
    }

    const page = (url.searchParams.get('page') || '').trim().slice(0, 120);
    const country = (url.searchParams.get('country') || '').trim().toUpperCase().slice(0, 8);
    const region = (url.searchParams.get('region') || '').trim().slice(0, 120);
    const regionCountry = (url.searchParams.get('regionCountry') || '').trim().toUpperCase().slice(0, 8);
    const ip = (url.searchParams.get('ip') || '').trim().slice(0, 64);
    const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
    const excludeBots = url.searchParams.get('excludeBots') === '1';

    if (page) { where.push('page LIKE ?'); params.push('%' + page + '%'); }
    if (country) { where.push('country = ?'); params.push(country); }
    if (ip) { where.push('ip LIKE ?'); params.push('%' + ip + '%'); }
    if (q) {
      const like = '%' + q + '%';
      where.push('(page LIKE ? OR title LIKE ? OR ip LIKE ? OR city LIKE ? OR region LIKE ? OR country LIKE ? OR referrer LIKE ? OR ua LIKE ? OR model LIKE ? OR os LIKE ? OR browser LIKE ? OR app_version LIKE ? OR app_platform LIKE ?)');
      params.push(like, like, like, like, like, like, like, like, like, like, like, like, like);
    }
    if (excludeBots) where.push('bot = 0');

    // 地区选项：沿用当前时间/国家/页面等筛选，但不叠加已选地区，方便切换
    const regionOptWhere = where.concat(["region IS NOT NULL", "TRIM(region) <> ''"]);
    const regionOptSql = ' WHERE ' + regionOptWhere.join(' AND ');
    const regionOptionsRes = await env.DB.prepare(
      `SELECT country, region, COUNT(*) AS n, COUNT(DISTINCT ip) AS visitors FROM visits${regionOptSql} GROUP BY country, region ORDER BY visitors DESC, n DESC LIMIT 300`
    ).bind(...params).all().catch(() => ({ results: [] }));

    if (region) {
      where.push('region = ?');
      params.push(region);
      if (regionCountry) { where.push('country = ?'); params.push(regionCountry); }
    }
    const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';

    // 访问明细排序：仅允许白名单列，避免 SQL 注入
    const VISIT_SORT_COLS = {
      ts: ['ts'],
      ip: ['ip'],
      geo: ['country', 'region', 'city'],
      page: ['page'],
      referrer: ['referrer'],
      model: ['model'],
      os: ['os'],
      browser: ['browser'],
      app: ['app_platform', 'app_version']
    };
    const sortRaw = (url.searchParams.get('sort') || 'ts').trim();
    const sortKey = Object.prototype.hasOwnProperty.call(VISIT_SORT_COLS, sortRaw) ? sortRaw : 'ts';
    const dirRaw = (url.searchParams.get('dir') || '').trim().toLowerCase();
    const sortDir = dirRaw === 'asc' ? 'ASC' : (dirRaw === 'desc' ? 'DESC' : (sortKey === 'ts' ? 'DESC' : 'ASC'));
    const orderSql = VISIT_SORT_COLS[sortKey]
      .map((c) => (c === 'ts' ? `ts ${sortDir}` : `COALESCE(${c}, '') ${sortDir}`))
      .concat(sortKey === 'ts' ? ['id DESC'] : ['ts DESC', 'id DESC'])
      .join(', ');

    // 导出 CSV（最多 10000 行）
    if (url.searchParams.get('format') === 'csv') {
      const rows = await env.DB.prepare(
        `SELECT ts, ip, country, region, city, page, title, referrer, device, model, os, browser, app_version, app_platform, lang, ua FROM visits${whereSql} ORDER BY ${orderSql} LIMIT 10000`
      ).bind(...params).all();
      const header = ['访问时间(北京时间)', 'IP', '国家', '地区', '城市', '访问页面', '页面标题', '来源', '设备', '设备型号', '系统', '浏览器', 'App平台', 'App版本', '语言', 'User-Agent'];
      const lines = [header.join(',')];
      for (const r0 of (rows.results || [])) {
        const r = withClientInfo(r0);
        lines.push([
          shanghaiTime(r.ts), r.ip, r.country, r.region, r.city,
          r.page, r.title, r.referrer, r.device, r.model, r.os, r.browser, r.app_platform, r.app_version, r.lang, r.ua
        ].map(csvCell).join(','));
      }
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      return new Response('\ufeff' + lines.join('\r\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="mustardseed-visits-${stamp}.csv"`,
          'Cache-Control': 'no-store'
        }
      });
    }

    const summary = (await env.DB.prepare(
      `SELECT COUNT(*) AS total, COUNT(DISTINCT ip) AS uniqueIps, COUNT(DISTINCT country) AS countries, COUNT(DISTINCT page) AS pages FROM visits${whereSql}`
    ).bind(...params).first()) || {};

    const dailyRes = await env.DB.prepare(
      `SELECT date(ts, 'unixepoch', '+8 hours') AS day, COUNT(*) AS n, COUNT(DISTINCT ip) AS visitors FROM visits${whereSql} GROUP BY day ORDER BY day ASC`
    ).bind(...params).all();

    const topPagesRes = await env.DB.prepare(
      `SELECT page, COUNT(*) AS n FROM visits${whereSql} GROUP BY page ORDER BY n DESC LIMIT 12`
    ).bind(...params).all();

    const topCountriesRes = await env.DB.prepare(
      `SELECT country, COUNT(*) AS n FROM visits${whereSql} GROUP BY country ORDER BY n DESC LIMIT 12`
    ).bind(...params).all();

    const countryShareRes = await env.DB.prepare(
      `SELECT country, COUNT(*) AS n, COUNT(DISTINCT ip) AS visitors FROM visits${whereSql} GROUP BY country ORDER BY visitors DESC, n DESC LIMIT 250`
    ).bind(...params).all();

    const whereCitySql = where.length ? ' WHERE ' + where.join(' AND ') + " AND city <> ''" : " WHERE city <> ''";
    const topCitiesRes = await env.DB.prepare(
      `SELECT city, region, country, COUNT(*) AS n FROM visits${whereCitySql} GROUP BY city, region, country ORDER BY n DESC LIMIT 10`
    ).bind(...params).all().catch(() => ({ results: [] }));

    const dailyRegionRows = await env.DB.prepare(
      `SELECT date(ts, 'unixepoch', '+8 hours') AS day, ip, country, region, city, page, MAX(title) AS title, COUNT(*) AS n, MAX(ts) AS lastTs
       FROM visits${whereSql}
       GROUP BY day, ip, country, region, city, page
       ORDER BY day DESC`
    ).bind(...params).all().catch(() => ({ results: [] }));

    // 当日访问明细原始记录（按北京时间当日筛选，供“当日各地区访问页面明细”栏目使用）
    const todayDateSql = "date(ts, 'unixepoch', '+8 hours') = date('now', '+8 hours')";
    const todayWhereSql = where.length ? whereSql + ' AND ' + todayDateSql : ' WHERE ' + todayDateSql;
    const todayVisitsRes = await env.DB.prepare(
      `SELECT id, ts, page, title, referrer, ip, country, region, city, org, device, model, os, browser, app_version, app_platform, lang, ua, bot
       FROM visits${todayWhereSql}
       ORDER BY ts DESC LIMIT 5000`
    ).bind(...params).all().catch(() => ({ results: [] }));

    const limit = Math.min(500, Math.max(20, parseInt(url.searchParams.get('limit') || '100', 10) || 100));
    const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);

    const listRes = await env.DB.prepare(
      `SELECT id, ts, page, title, referrer, ip, country, region, city, colo, timezone, asn, org, ua, device, model, os, browser, app_version, app_platform, lang, bot
       FROM visits${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`
    ).bind(...params, limit, offset).all();

    return json({
      ok: true,
      summary: {
        total: Number(summary.total || 0),
        uniqueIps: Number(summary.uniqueIps || 0),
        countries: Number(summary.countries || 0),
        pages: Number(summary.pages || 0)
      },
      daily: dailyRes.results || [],
      regions: regionOptionsRes.results || [],
      topPages: topPagesRes.results || [],
      topCountries: topCountriesRes.results || [],
      countryShare: countryShareRes.results || [],
      topCities: topCitiesRes.results || [],
      dailyRegions: buildDailyRegions(dailyRegionRows.results || []),
      todayVisits: (todayVisitsRes.results || []).map(withClientInfo),
      items: (listRes.results || []).map(withClientInfo),
      total: Number(summary.total || 0),
      limit,
      offset,
      generatedAt: Math.floor(Date.now() / 1000)
    });
  } catch (e) {
    console.error('[visits] query failed', e);
    return json({ ok: false, error: 'query-failed' }, 500);
  }
}

/* ==================== D1 数据表（自动建表，幂等） ==================== */
let tableReady = false;

async function ensureTable(env) {
  if (tableReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  /* 兼容旧表：补充 page 标签列（默认 guestbook，即留言板页） */
  const { results } = await env.DB.prepare('PRAGMA table_info(comments)').all();
  const hasPage = (results || []).some(function(c){ return c.name === 'page'; });
  if (!hasPage) {
    await env.DB.prepare(`ALTER TABLE comments ADD COLUMN page TEXT NOT NULL DEFAULT 'guestbook'`).run();
  }
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS comment_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comment_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  await env.DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_comment_replies_comment ON comment_replies(comment_id)'
  ).run();
  tableReady = true;
}

/* ==================== GET：留言列表（按 page 标签过滤，最新在前，最多 100 条） ==================== */
async function getComments(env, url) {
  await ensureTable(env);
  const page = url ? (url.searchParams.get('page') || '').slice(0, 30) : '';
  let rows;
  if (page) {
    const { results } = await env.DB.prepare(
      'SELECT id, name, content, page, created_at FROM comments WHERE page = ? ORDER BY id DESC LIMIT 100'
    ).bind(page).all();
    rows = results;
  } else {
    const { results } = await env.DB.prepare(
      'SELECT id, name, content, page, created_at FROM comments ORDER BY id DESC LIMIT 100'
    ).all();
    rows = results;
  }
  const items = rows || [];
  /* 为每条留言附带回复（按时间正序） */
  const byId = {};
  for (const it of items) byId[it.id] = it;
  if (items.length) {
    const replyRows = page
      ? (await env.DB.prepare(
          `SELECT r.id, r.comment_id, r.name, r.content, r.created_at
           FROM comment_replies r JOIN comments c ON c.id = r.comment_id
           WHERE c.page = ? ORDER BY r.id ASC LIMIT 500`
        ).bind(page).all()).results || []
      : (await env.DB.prepare(
          'SELECT id, comment_id, name, content, created_at FROM comment_replies ORDER BY id ASC LIMIT 500'
        ).all()).results || [];
    for (const r of replyRows) {
      const parent = byId[r.comment_id];
      if (!parent) continue;
      if (!parent.replies) parent.replies = [];
      parent.replies.push({ id: r.id, name: r.name, content: r.content, created_at: r.created_at });
    }
  }
  return json({ ok: true, items });
}

/* ==================== POST：发表留言（校验 + 防 XSS） ==================== */
async function addComment(request, env) {
  await ensureTable(env);

  let body;
  try { body = await request.json(); } catch (e) {
    return json({ ok: false, error: 'bad-json' }, 400);
  }

  const name = clean(body && body.name || '').slice(0, 20);
  const content = clean(body && body.content || '').slice(0, 500);
  const page = clean(body && body.page || 'guestbook').slice(0, 30);
  if (!name)  return json({ ok: false, error: 'name-required' }, 400);
  if (!content) return json({ ok: false, error: 'content-required' }, 400);
  if (hasBlocked(name) || hasBlocked(content)) {
    return json({ ok: false, error: 'blocked' }, 400);
  }

  const { meta } = await env.DB.prepare(
    'INSERT INTO comments (name, content, page) VALUES (?, ?, ?)'
  ).bind(name, content, page).run();

  return json({ ok: true, id: meta.last_row_id });
}

/* ==================== 祷告墙：独立 D1（PRAYER_DB） ==================== */
let prayerTableReady = false;

async function ensurePrayerTable(env) {
  if (prayerTableReady) return;
  await env.PRAYER_DB.prepare(
    `CREATE TABLE IF NOT EXISTS prayers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
  ).run();
  prayerTableReady = true;
}

async function getPrayers(env) {
  await ensurePrayerTable(env);
  const { results } = await env.PRAYER_DB.prepare(
    'SELECT id, name, content, created_at FROM prayers ORDER BY id DESC LIMIT 100'
  ).all();
  return json({ ok: true, items: results || [] });
}

async function addPrayer(request, env) {
  await ensurePrayerTable(env);

  let body;
  try { body = await request.json(); } catch (e) {
    return json({ ok: false, error: 'bad-json' }, 400);
  }

  const name = clean(body && body.name || '').slice(0, 20);
  const content = clean(body && body.content || '').slice(0, 500);
  if (!name)  return json({ ok: false, error: 'name-required' }, 400);
  if (!content) return json({ ok: false, error: 'content-required' }, 400);
  if (hasBlocked(name) || hasBlocked(content)) {
    return json({ ok: false, error: 'blocked' }, 400);
  }

  const { meta } = await env.PRAYER_DB.prepare(
    'INSERT INTO prayers (name, content) VALUES (?, ?)'
  ).bind(name, content).run();

  return json({ ok: true, id: meta.last_row_id });
}

/* ==================== POST：发表留言回复 ==================== */
async function addReply(request, env) {
  let body;
  try { body = await request.json(); } catch (e) {
    return json({ ok: false, error: 'bad-json' }, 400);
  }

  const parentId = parseInt(body && body.parent_id, 10);
  const name = clean(body && body.name || '').slice(0, 20);
  const content = clean(body && body.content || '').slice(0, 500);
  if (!Number.isInteger(parentId) || parentId <= 0) {
    return json({ ok: false, error: 'parent-required' }, 400);
  }
  if (!name)  return json({ ok: false, error: 'name-required' }, 400);
  if (!content) return json({ ok: false, error: 'content-required' }, 400);
  if (hasBlocked(name) || hasBlocked(content)) {
    return json({ ok: false, error: 'blocked' }, 400);
  }

  await ensureTable(env);
  const parent = await env.DB.prepare('SELECT id FROM comments WHERE id = ?')
    .bind(parentId).first();
  if (!parent) return json({ ok: false, error: 'not-found' }, 404);
  const { meta } = await env.DB.prepare(
    'INSERT INTO comment_replies (comment_id, name, content) VALUES (?, ?, ?)'
  ).bind(parentId, name, content).run();
  return json({ ok: true, id: meta.last_row_id });
}

/* ==================== 工具 ==================== */
// 敏感词检测（色情/暴力/辱骂），命中即拒绝
const BLOCKED = ['色情','淫秽','裸聊','约炮','嫖娼','卖淫','援交','一夜情','三级片','杀人','砍人','爆炸','炸弹','枪杀','恐怖袭击','血腥','分尸','傻逼','傻b','傻比','蠢货','废物','混蛋','王八蛋','贱人','贱货','去死','妈的','他妈的','操你','滚蛋','智障','脑残','fuck','bitch','shit','asshole','bastard','damn','idiot','广告','加微信','加vx','加qq','微信二维码','扫码','代购','微商','刷单','营销','招商','加盟','批发','低价出售','投资理财','博彩','办证','代开发票'];
function hasBlocked(text) {
  const t = String(text == null ? '' : text).toLowerCase();
  return BLOCKED.some(function (w) { return t.indexOf(w) !== -1; });
}

// HTML 转义，防止 XSS 注入
function clean(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }).trim();
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

// —— /api/data、/api/asset 的白名单与转发 ——
// 只放行 App 真正需要的文件，避免变成任意文件代理
const API_DATA_FILES = [
  'qt-data.json',
  'qt-data-history.json',
  'qt-reflection.json',
  'qt-reflection-history.json',
  'qt-en.json',
  'qt-en-history.json',
  'qt-ja.json',
  'qt-ja-history.json',
  'qt-ko.json',
  'qt-ko-history.json',
  'rpg-data.json',
  'notice.json',
  'version.json',
  'version-macos.json',
  'appdata/appdata.json'
];
const API_ASSET_PREFIXES = ['images/', 'mp3/', 'bible/', 'rpg-archive/'];
// 直接回源 GitHub main 分支：每日抓取一提交，App 立刻能读到最新；
// 不再依赖部署时打包进去的静态快照（那份只有部署当天是新的）。
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/harpsvials/mustardseed-app/main/';
const RPG_ARCHIVE_PREFIX = 'rpg-archive/2026/';

function rpgWeekday(dateStr) {
  const names = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const d = new Date(dateStr + 'T00:00:00Z');
  return isNaN(d.getTime()) ? '' : names[d.getUTCDay()];
}

// 当日 RPG 数据尚未更新、且近 7 天里有缺失日期时，从 R2 的 2026 全年存档中
// 按同月日回退补上，并标记 fallback 供页面明确提示“暂用 2026 年存档”。
async function applyRpgArchiveFallback(env, data, origin) {
  if (!data || !Array.isArray(data.items)) return data;
  const bucket = env.RPG_ARCHIVE;
  if (!bucket || typeof bucket.get !== 'function') return data;
  const keepDays = Math.max(1, Number(data.keepDays || 7) || 7);
  const now = new Date(Date.now() + 8 * 3600000); // 北京时间
  const byDate = new Map();
  for (const it of data.items) {
    if (it && it.date && !byDate.has(it.date)) byDate.set(it.date, it);
  }
  let added = false;
  for (let offset = 0; offset < keepDays; offset++) {
    const day = new Date(now.getTime() - offset * 86400000).toISOString().slice(0, 10);
    if (byDate.has(day)) continue;
    const mm = day.slice(5, 7);
    const dd = day.slice(8, 10);
    const mmdd = mm + dd;
    const base = `${RPG_ARCHIVE_PREFIX}${mmdd}`;
    let hasVerse = false;
    let hasPrayer = false;
    try {
      if (typeof bucket.head === 'function') {
        const [v, p] = await Promise.all([bucket.head(`${base}-1.jpg`), bucket.head(`${base}-2.jpg`)]);
        hasVerse = !!v;
        hasPrayer = !!p;
      } else {
        const [v, p] = await Promise.all([bucket.get(`${base}-1.jpg`), bucket.get(`${base}-2.jpg`)]);
        hasVerse = !!v;
        hasPrayer = !!p;
      }
    } catch (_) {}
    if (!hasVerse && !hasPrayer) continue;
    const baseUrl = `${origin}/api/asset?p=${RPG_ARCHIVE_PREFIX}${mmdd}`;
    byDate.set(day, {
      date: day,
      dateLabel: `${+day.slice(0, 4)}年${+mm}月${+dd}日`,
      weekday: rpgWeekday(day),
      verseImage: '',
      verseImageUrl: hasVerse ? `${baseUrl}-1.jpg` : '',
      prayerImage: '',
      prayerImageUrl: hasPrayer ? `${baseUrl}-2.jpg` : '',
      sourceUrl: `https://www.rpg-move.tw/daily${mmdd}/`,
      title: `每日经文${mmdd} · 2026年存档`,
      fallback: true,
      fallbackYear: 2026,
      fallbackFrom: `2026-${mm}-${dd}`,
      fallbackLabel: `2026年${+mm}月${+dd}日`
    });
    added = true;
  }
  if (!added) return data;
  return Object.assign({}, data, {
    items: Array.from(byDate.values())
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, keepDays)
  });
}

// 取最新发布版 APK：先读 version.json 拿下载地址，再经边缘节点转发
async function proxyApk(request, env) {
  try {
    const vres = await fetch(
      'https://raw.githubusercontent.com/harpsvials/mustardseed-app/main/version.json',
      { cf: { cacheTtl: 300, cacheEverything: true } }
    );
    if (!vres.ok) return json({ ok: false, error: 'version-unavailable' }, 502);
    const v = await vres.json();
    if (!v.apk) return json({ ok: false, error: 'no-apk' }, 404);
    const range = request.headers.get('range');
    const r = await fetch(v.apk, {
      redirect: 'follow',
      headers: range ? { range } : undefined,
      cf: range ? undefined : { cacheEverything: true, cacheTtl: 86400 }
    });
    if (!r.ok) return json({ ok: false, error: 'upstream', status: r.status }, 502);
    const headers = new Headers();
    headers.set('Content-Type', 'application/vnd.android.package-archive');
    headers.set('Accept-Ranges', 'bytes');
    const len = r.headers.get('Content-Length');
    if (len) headers.set('Content-Length', len);
    const cr = r.headers.get('Content-Range');
    if (cr) headers.set('Content-Range', cr);
    headers.set('Content-Disposition', `attachment; filename="mustardseed-${v.version || 'app'}.apk"`);
    headers.set('Cache-Control', 'public, max-age=86400');
    return new Response(request.method === 'HEAD' ? null : r.body, { status: r.status === 206 ? 206 : 200, headers });
  } catch (e) {
    return json({ ok: false, error: 'apk-proxy-failed', detail: String(e) }, 502);
  }
}

async function proxyAsset(request, env, url) {
  let path = '';
  if (url.pathname === '/api/data') {
    const f = (url.searchParams.get('f') || '').trim().replace(/^\/+/, '');
    if (!API_DATA_FILES.includes(f)) return json({ ok: false, error: 'forbidden' }, 403);
    path = f;
  } else {
    const p = (url.searchParams.get('p') || '').trim().replace(/^\/+/, '');
    if (!p || p.includes('..')) return json({ ok: false, error: 'forbidden' }, 403);
    if (!API_ASSET_PREFIXES.some((pre) => p.startsWith(pre))) {
      return json({ ok: false, error: 'forbidden' }, 403);
    }
    path = p;
  }

  const isArchiveAsset = path.startsWith('rpg-archive/');
  const isAsset = path.startsWith('images/') || path.startsWith('mp3/') || isArchiveAsset;
  const ttl = isArchiveAsset ? 2592000 : (isAsset ? 86400 : 60);
  // appdata 由仓库提交驱动更新：优先穿透回源 main，避免 KV 边缘副本滞后钉住旧内容；KV 仅作兜底。
  const preferRaw = path === 'appdata/appdata.json';

  // 2026 年 RPG 全年图片存档（R2 私有桶，经 /api/asset 转发，不直接暴露存储桶）
  if (isArchiveAsset) {
    const bucket = env.RPG_ARCHIVE;
    if (bucket && typeof bucket.get === 'function') {
      try {
        const obj = await bucket.get(path);
        if (obj && obj.body) {
          const headers = new Headers();
          const ct = obj.httpMetadata && obj.httpMetadata.contentType;
          headers.set('Content-Type', ct || (path.endsWith('.json') ? 'application/json; charset=utf-8' : 'image/jpeg'));
          headers.set('Access-Control-Allow-Origin', '*');
          headers.set('Cache-Control', 'public, max-age=2592000, immutable');
          return new Response(obj.body, { status: 200, headers });
        }
      } catch (_) {}
    }
    return json({ ok: false, error: 'not-found' }, 404);
  }

  const readKv = async () => {
    const kv = env.MUSTARDSEED_DATA;
    if (kv && typeof kv.get === 'function' && !isAsset) {
      try {
        const text = await kv.get(path, 'text');
        if (text) {
          return new Response(text, {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Access-Control-Allow-Origin': '*',
              'Cache-Control': 'public, max-age=60'
            }
          });
        }
      } catch (_) {}
    }
    return null;
  };

  // 每日经文：KV 由 Worker Cron 写、GitHub 由 Actions 写，任一边都可能滞后，
  // 直接比 updated 时间戳取较新的一份，避免页面被旧副本钉住。
  if (path === 'rpg-data.json') {
    let kvText = null;
    let rawText = null;
    try {
      if (env.MUSTARDSEED_DATA && typeof env.MUSTARDSEED_DATA.get === 'function') {
        kvText = await env.MUSTARDSEED_DATA.get(path, 'text');
      }
    } catch (_) {}
    try {
      const r = await fetch(GITHUB_RAW_BASE + path + '?cb=' + Date.now(), {
        headers: { 'User-Agent': 'mustardseed-app-worker' }
      });
      if (r.ok) rawText = await r.text();
    } catch (_) {}
    const stamp = (t) => {
      try { return String(JSON.parse(t).updated || ''); } catch (_) { return ''; }
    };
    const parseJson = (t) => {
      if (!t) return null;
      try { return JSON.parse(t); } catch (_) { return null; }
    };
    // KV 与 GitHub 各自保留最近 7 天，任一边可能漏抓一天；按日期合并两份清单，
    // 避免较新时间戳那份缺了一天时把另一份里完整的记录盖掉（例如 2027-01-01）。
    let best = (kvText && (!rawText || stamp(kvText) >= stamp(rawText))) ? kvText : rawText;
    const kvObj = parseJson(kvText);
    const rawObj = parseJson(rawText);
    let dataObj = null;
    if (kvObj && rawObj && Array.isArray(kvObj.items) && Array.isArray(rawObj.items)) {
      const kvNewer = stamp(kvText) >= stamp(rawText);
      const primary = kvNewer ? kvObj : rawObj;
      const secondary = kvNewer ? rawObj : kvObj;
      const byDate = new Map();
      for (const it of primary.items) {
        if (it && it.date && !byDate.has(it.date)) byDate.set(it.date, it);
      }
      for (const it of secondary.items) {
        if (it && it.date && !byDate.has(it.date)) byDate.set(it.date, it);
      }
      const keepDays = Math.max(1, Number(primary.keepDays || secondary.keepDays || 7) || 7);
      dataObj = Object.assign({}, primary, {
        items: Array.from(byDate.values())
          .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
          .slice(0, keepDays)
      });
    } else {
      dataObj = parseJson(best);
    }
    if (dataObj) {
      dataObj = await applyRpgArchiveFallback(env, dataObj, url.origin);
      best = JSON.stringify(dataObj, null, 2) + '\n';
    }
    if (best) {
      return new Response(best, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=60'
        }
      });
    }
  }

  if (!preferRaw) {
    const kvRes = await readKv();
    if (kvRes) return kvRes;
  }
  if (isAsset && path.startsWith('images/')) {
    const kv = env.MUSTARDSEED_DATA;
    if (kv && typeof kv.getWithMetadata === 'function') {
      try {
        const obj = await kv.getWithMetadata(path, 'arrayBuffer');
        if (obj && obj.value) {
          const headers = new Headers();
          headers.set('Content-Type', (obj.metadata && obj.metadata.contentType) || 'image/jpeg');
          headers.set('Access-Control-Allow-Origin', '*');
          headers.set('Cache-Control', 'public, max-age=86400');
          return new Response(obj.value, { status: 200, headers });
        }
      } catch (_) {}
    }
  }

  let res = null;
  try {
    // 加时间戳穿透边缘/源站缓存，保证 KV 缺失时也能立刻读到 main 最新内容
    res = await fetch(GITHUB_RAW_BASE + path + '?cb=' + Date.now(), {
      headers: { 'User-Agent': 'mustardseed-app-worker' }
    });
  } catch (_) {}

  // 回源失败时退回 Worker 自带的静态快照，保证接口不会整个挂掉
  if (!res || !res.ok) {
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      try {
        res = await env.ASSETS.fetch(new URL('/' + path, url.origin));
      } catch (_) {}
    }
  }
  if (!res || !res.ok) {
    const kvRes = await readKv();
    if (kvRes) return kvRes;
  }
  if (!res || !res.ok) {
    return json({ ok: false, error: 'not-found' }, 404);
  }

  const headers = new Headers();
  const type = res.headers.get('Content-Type') ||
    (path.endsWith('.json') ? 'application/json; charset=utf-8' :
      path.endsWith('.jpg') ? 'image/jpeg' :
        path.endsWith('.png') ? 'image/png' :
          path.endsWith('.mp3') ? 'audio/mpeg' : 'application/octet-stream');
  headers.set('Content-Type', type);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Cache-Control', 'public, max-age=' + ttl);
  return new Response(res.body, { status: 200, headers });
}
