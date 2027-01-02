/*! shared.js — mustardseed 全站公共脚本（小苗注入 + 语言切换 + 朗读 + 背景音乐）
 * 用法：在每个页面 I18N 字典脚本之后引入：
 *   根目录页面：<script src="shared.js"></script>
 *   子目录页面：<script src="../shared.js"></script>
 * 可选配置（在引入 shared.js 之前声明）：
 *   window.RD_SEL = ['.para']             —— 朗读条页面的朗读选区（默认 ['.para']）
 */

/* ===== 1. 嫩芽小苗：自动注入 .sprout 容器 ===== */
(function(){
  var svg = `<svg viewBox="0 0 140 150" role="img">
        <defs>
          <radialGradient id="glow" cx="50%" cy="42%" r="50%">
            <stop offset="0%" stop-color="#E0AE33" stop-opacity=".20"/>
            <stop offset="100%" stop-color="#E0AE33" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="70" cy="62" r="52" fill="url(#glow)"/>
        <path d="M36 130 Q70 113 104 130 Z" fill="rgba(143,191,95,.14)"/>
        <path d="M38 129 Q70 114 102 129" stroke="rgba(143,191,95,.55)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <g class="sprout-sway">
          <path d="M70 120 C 72 98 62 86 68 66" stroke="var(--sprout)" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <path d="M68 66 C 50 61 36 49 32 32 C 51 35 63 48 68 66 Z" fill="rgba(143,191,95,.92)"/>
          <path d="M68 66 C 84 60 97 45 103 28 C 86 31 72 46 68 66 Z" fill="rgba(143,191,95,.78)"/>
          <path d="M67 63 C 56 57 46 45 38 35" stroke="rgba(22,40,28,.4)" stroke-width="1.4" fill="none" stroke-linecap="round"/>
          <path d="M69 63 C 79 55 89 42 95 31" stroke="rgba(22,40,28,.3)" stroke-width="1.4" fill="none" stroke-linecap="round"/>
          <circle cx="68" cy="63" r="3.4" fill="#A8D17B"/>
        </g>
      </svg>`;
  var els = document.querySelectorAll('.sprout');
  for(var i=0;i<els.length;i++){
    if(!els[i].querySelector('svg')) els[i].innerHTML = svg;
  }
})();

/* ===== 2. 站点头部：文字 logo + 语言切换链接（统一注入；每种语言独立 URL /<lang>/） ===== */
(function(){
  /* logo 文字（品牌名不随语言变化） */
  var logo = document.getElementById('siteLogo');
  if(logo && !logo.firstChild) logo.innerHTML = 'mustard<span class="dot">·</span>seed';
  var LANGS = [
    ['zh-CN','简体中文','简体'],
    ['en','English','EN'],
    ['ja','日本語','日本語'],
    ['ko','한국어','한국어']
  ];
  /* 当前语言与相对路径（URL 首段为语言码时剥离；file:// 下从路径尾部语言目录段推断） */
  var cur = 'zh-CN';
  var mm = (location.pathname || '/').match(/^\/(zh-CN|en|ja|ko)(\/|$)/);
  if(mm) cur = mm[1];
  else if(location.protocol === 'file:'){
    var pm = (location.pathname || '').match(/\/(zh-CN|en|ja|ko)\/[^\/]+\.html$/);
    if(pm) cur = pm[1];
  }
  /* 资源基准（shared.js 位于 src/，回到项目根） */
  var sc = document.currentScript && document.currentScript.src;
  var base = sc ? sc.substring(0, sc.lastIndexOf('/') + 1) : '';
  base = base.replace(/(^|\/)src\/$/, '$1');
  var basePath = decodeURIComponent(new URL(base, location.href).pathname).replace(/\/$/, '');
  var rel = decodeURIComponent(location.pathname || '/');
  if(basePath && rel.indexOf(basePath) === 0) rel = rel.slice(basePath.length);
  rel = rel.replace(/^\/(zh-CN|en|ja|ko)(?=\/)/, '') || '/';
  var bar = document.getElementById('langBar');
  if(!bar || bar.querySelector('.lang-btn')) return;
  var html = '';
  for(var i=0;i<LANGS.length;i++){
    var href = (LANGS[i][0] === 'zh-CN') ? base.replace(/\/$/, '') + rel : base + LANGS[i][0] + rel;   /* 简体中文为根路径，无 /zh-CN/ 目录 */
    var act = (LANGS[i][0] === cur) ? ' is-active' : '';
    html += '<a class="lang-btn' + act + '" data-lang="' + LANGS[i][0] + '" href="' + href + '" aria-label="' + LANGS[i][1] + '">' + LANGS[i][2] + '</a>';
  }
  bar.innerHTML = html;

  /* 主题切换按钮：注入语言栏首位；白天 / 黑夜 / 新年红三态切换 + localStorage 记忆 + meta theme-color 同步 */
  var THEMES = ['light', 'dark', 'festive'];
  var THEME_META = { light: '#F6F0E2', dark: '#16281C', festive: '#C9171F' };
  var THEME_LABEL = {
    'zh-CN': { light: '白天模式', dark: '黑夜模式', festive: '新年红', hint: '点击切换主题' },
    'en': { light: 'Day mode', dark: 'Night mode', festive: 'New Year Red', hint: 'Click to switch theme' },
    'ja': { light: '昼モード', dark: '夜モード', festive: '新年レッド', hint: 'クリックでテーマ切替' },
    'ko': { light: '낮 모드', dark: '밤 모드', festive: '새해 레드', hint: '클릭하여 테마 전환' }
  };
  var KEY = 'ms-theme';
  var savedTheme = null;
  try { savedTheme = localStorage.getItem(KEY); } catch (e) {}
  if (THEMES.indexOf(savedTheme) < 0) savedTheme = null;
  if (!savedTheme) {
    /* 未手动选择过：默认使用新年红主题 */
    savedTheme = 'festive';
  }
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var tBtn = null;
  function syncThemeMeta(t) {
    if (themeMeta) themeMeta.setAttribute('content', THEME_META[t] || '#16281C');
  }
  function refreshThemeButton(t) {
    if (!tBtn) return;
    var dict = THEME_LABEL[cur] || THEME_LABEL['zh-CN'];
    var text = (dict[t] || t) + ' · ' + dict.hint;
    tBtn.setAttribute('aria-label', text);
    tBtn.setAttribute('title', text);
  }
  function applyTheme(t, persist) {
    if (THEMES.indexOf(t) < 0) t = 'light';
    document.documentElement.setAttribute('data-theme', t);
    syncThemeMeta(t);
    refreshThemeButton(t);
    if (persist) {
      try { localStorage.setItem(KEY, t); } catch (e) {}
    }
  }
  applyTheme(savedTheme, false);
  /* 未手动选择时，按浏览器本地时间自动切换主题（每分钟检查一次） */
  function followDayTime() {
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    if (THEMES.indexOf(stored) >= 0) return; // 用户手动选择过，不自动覆盖
    var want = 'festive';
    if (document.documentElement.getAttribute('data-theme') !== want) {
      applyTheme(want, false);
    }
  }
  setInterval(followDayTime, 60000);
  tBtn = document.createElement('button');
  tBtn.type = 'button';
  tBtn.className = 'theme-toggle';
  tBtn.setAttribute('aria-label', '切换主题');
  tBtn.setAttribute('title', '切换主题');
  tBtn.innerHTML = '<svg class="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg><svg class="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="ic-festive" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v1.8"/><rect x="8.2" y="4.3" width="7.6" height="1.9" rx=".9"/><path d="M7.4 6.2C5.5 8 4.6 10.1 4.6 12.2c0 3.2 3.1 5.2 7.4 5.2s7.4-2 7.4-5.2c0-2.1-.9-4.2-2.8-6"/><path d="M9.6 6.4v10.8M14.4 6.4v10.8"/><path d="M9 17.4v1.4h6v-1.4"/><path d="M12 18.8v2.7"/></svg>';
  tBtn.addEventListener('click', function () {
    var current = document.documentElement.getAttribute('data-theme');
    var idx = THEMES.indexOf(current);
    var next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next, true);
  });
  if (bar && !bar.querySelector('.theme-toggle')) bar.insertBefore(tBtn, bar.firstChild);
  refreshThemeButton(document.documentElement.getAttribute('data-theme'));
})();

/* ===== 3. i18n 语言核心（URL 权威：/<lang>/ 决定当前语言；静态化页面无需本地改写） ===== */
(function(){
  var LANGS = ['zh-CN','en','ja','ko'];
  window.__langHooks = window.__langHooks || [];
  var cur = 'zh-CN';
  var mm = (location.pathname || '/').match(/^\/(zh-CN|en|ja|ko)(\/|$)/);
  if(mm) cur = mm[1];
  else if(location.protocol === 'file:'){
    var pm = (location.pathname || '').match(/\/(zh-CN|en|ja|ko)\/[^\/]+\.html$/);
    if(pm) cur = pm[1];
  }
  function apply(){
    var d = window.I18N[cur] || window.I18N['zh-CN'];
    document.documentElement.lang = cur;
    if(d.title) document.title = d.title;
    var i, els = document.querySelectorAll('[data-i18n]');
    for(i=0;i<els.length;i++){ var k=els[i].getAttribute('data-i18n'); if(d[k]!=null) els[i].textContent=d[k]; }
    els = document.querySelectorAll('[data-i18n-html]');
    for(i=0;i<els.length;i++){ var k=els[i].getAttribute('data-i18n-html'); if(d[k]!=null) els[i].innerHTML=d[k]; }
    els = document.querySelectorAll('[data-i18n-aria]');
    for(i=0;i<els.length;i++){ var k=els[i].getAttribute('data-i18n-aria'); if(d[k]!=null) els[i].setAttribute('aria-label',d[k]); }
    els = document.querySelectorAll('.lang-btn');
    for(i=0;i<els.length;i++){ els[i].classList.toggle('is-active', els[i].getAttribute('data-lang')===cur); }
    if(window.__rdRebuild) window.__rdRebuild();
    for(i=0;i<window.__langHooks.length;i++){ try{ window.__langHooks[i](cur,d); }catch(e){} }
  }
  /* 语言切换由 /<lang>/ URL 跳转完成（上方 §2 生成 <a> 链接），此处不再本地改写 */
  window.__lang = { get:function(){ return cur; }, apply:apply };
  apply();
})();

/* ===== 3b. 2027 年访客计数器：注入在嫩芽 Logo / 标题下方、导航栏上方 ===== */
(function(){
  var hero = document.querySelector('.hero');
  var nav = document.getElementById('siteNav');
  if(!hero || !nav || document.getElementById('visitCounter')) return;
  var lang = (window.__lang && window.__lang.get()) || 'zh-CN';
  var COPY = {
    'zh-CN': ['您是本站 2027 年来，第', '次访客'],
    'en': ['You are visitor No. ', ' to this site since 2027'],
    'ja': ['2027年以降、当サイトへの', '人目の訪問者です'],
    'ko': ['2027년 이후 본 사이트의 ', '번째 방문자입니다']
  };
  var copy = COPY[lang] || COPY['zh-CN'];
  var el = document.createElement('div');
  el.className = 'visit-counter';
  el.id = 'visitCounter';
  el.setAttribute('aria-live', 'polite');
  var pre = document.createElement('span');
  pre.textContent = copy[0];
  var num = document.createElement('strong');
  num.className = 'vc-num';
  num.id = 'visitCounterNum';
  num.textContent = '…';
  var suf = document.createElement('span');
  suf.textContent = copy[1];
  el.appendChild(pre); el.appendChild(num); el.appendChild(suf);
  var rule = hero.querySelector('.hero-rule');
  if(rule && rule.parentNode === hero) hero.insertBefore(el, rule.nextSibling);
  else hero.appendChild(el);

  if(location.protocol !== 'http:' && location.protocol !== 'https:'){
    el.hidden = true;
    return;
  }
  function loadCount(){
    fetch('/api/visit-count', { cache: 'no-store' })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){
        if(!d || !d.ok || typeof d.count !== 'number') throw new Error('bad');
        num.textContent = Number(d.count).toLocaleString('zh-CN');
        el.hidden = false;
        el.classList.add('is-ready');
      })
      .catch(function(){
        if(num.textContent === '…') el.hidden = true;
      });
  }
  if(document.readyState === 'complete') setTimeout(loadCount, 400);
  else window.addEventListener('load', function(){ setTimeout(loadCount, 400); });
  setInterval(function(){ if(!document.hidden) loadCount(); }, 30000);
})();

/* ===== 4. 站点导航：统一注入 8 个主导航链接（全部可点击，当前页高亮） ===== */
(function(){
  var NAV = [
    ['nav.home',    'index.html',                          '主页'],
    ['nav.sermons', 'sermons.html',                        '讲道'],
    ['nav.qt',      'qt.html',                             'QT'],
    ['nav.discussion', 'discussion.html',                  '讨论'],
    ['nav.testimonies', 'testimonies.html',                '见证'],
    ['nav.guestbook', 'guestbook.html',                    '留言'],
    ['nav.prayer',   'prayer.html',                        '祷告墙'],
    ['nav.about',    'about.html',                         '关于']
  ];
  var nav = document.getElementById('siteNav');
  if(!nav) return;
  var sc = document.currentScript && document.currentScript.src;
  var base = sc ? sc.substring(0, sc.lastIndexOf('/') + 1) : '';
  base = base.replace(/(^|\/)src\/$/, '$1');   /* shared.js 位于 src/，资源基准回到项目根 */
  var lang = (window.__lang && window.__lang.get()) || 'zh-CN';   /* 导航指向当前语言版本 */
  var curPath = decodeURIComponent((location.pathname || '/').split('#')[0]).replace(/\/+$/, '') || '/';
  var curFile = curPath.split('/').pop() || '';
  var basePath = decodeURIComponent(new URL(base + lang + '/', location.href).pathname).replace(/\/+$/, '') || '/';
  var MAIN = { 'index.html':0, 'sermons.html':1, 'qt.html':2, 'discussion.html':3, 'testimonies.html':4, 'testify.html':4, 'testify':4, 'guestbook.html':5, 'prayer.html':6, 'about.html':7, 'ai.html':-1 };
  var activeIdx = -1;
  /* 优先按导航 href 匹配当前路径（兼容：根路径、子目录部署、无 .html 的 clean URL） */
  for(var i=0;i<NAV.length;i++){
    var navHref = (lang === 'zh-CN') ? base + NAV[i][1] : base + lang + '/' + NAV[i][1];   /* 简体中文为根路径，其余语言走 /<lang>/ */
    var hp = decodeURIComponent(new URL(navHref, location.href).pathname).replace(/\/+$/, '');
    if(curPath === hp || curPath === hp.replace(/\.html$/, '')){ activeIdx = i; break; }
  }
  if(activeIdx < 0){
    if(curPath === '/' || curPath === basePath || curFile === 'index.html' || curFile === 'index') activeIdx = 0;   /* 根路径视为主页 */
    else if(curFile === '404.html' || curFile === '404') activeIdx = -1;
    else if(MAIN[curFile] !== undefined) activeIdx = MAIN[curFile];
    else activeIdx = 1;  /* 讲道文字稿页面默认高亮「讲道文字」 */
  }
  var d = (window.I18N && window.__lang && window.I18N[window.__lang.get()]) || (window.I18N && window.I18N['zh-CN']) || {};
  var html = '';
  for(var i=0;i<NAV.length;i++){
    var k = NAV[i][0];
    var href = (lang === 'zh-CN') ? base + NAV[i][1] : base + lang + '/' + NAV[i][1];   /* 简体中文为根路径，其余语言走 /<lang>/ */
    var name = (d[k] != null) ? d[k] : NAV[i][2];
    var active = (i === activeIdx) ? ' is-current' : '';
    html += '<a class="site-link' + active + '" href="' + href + '" data-i18n="' + k + '">' + name + '</a>';
  }
  nav.innerHTML = html;
  var foot = document.getElementById('siteNavFoot');
  if(foot) foot.innerHTML = html;   /* 页脚导航与顶部共用一套注入 */

  /* ---- 手机 App 底部 Tab 栏：7 个核心入口（主页/讲道/灵修/见证/讨论/留言/祷告墙），固定底部，当前页高亮 ---- */
  var TABS = [
    ["nav.home", "index.html", "主页", "<path d=\"M12 5.69l5 4.5V18h-2v-6H9v6H7v-7.81l5-4.5M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z\"/>", "<path d=\"M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z\"/>"],
    ["nav.sermons", "sermons.html", "讲道", "<path d=\"M21,5c-1.11-0.35-2.33-0.5-3.5-0.5c-1.95,0-4.05,0.4-5.5,1.5c-1.45-1.1-3.55-1.5-5.5-1.5S2.45,4.9,1,6v14.65 c0,0.25,0.25,0.5,0.5,0.5c0.1,0,0.15-0.05,0.25-0.05C3.1,20.45,5.05,20,6.5,20c1.95,0,4.05,0.4,5.5,1.5c1.35-0.85,3.8-1.5,5.5-1.5 c1.65,0,3.35,0.3,4.75,1.05c0.1,0.05,0.15,0.05,0.25,0.05c0.25,0,0.5-0.25,0.5-0.5V6C22.4,5.55,21.75,5.25,21,5z M21,18.5 c-1.1-0.35-2.3-0.5-3.5-0.5c-1.7,0-4.15,0.65-5.5,1.5V8c1.35-0.85,3.8-1.5,5.5-1.5c1.2,0,2.4,0.15,3.5,0.5V18.5z M17.5,10.5c0.88,0,1.73,0.09,2.5,0.26V9.24C19.21,9.09,18.36,9,17.5,9c-1.7,0-3.24,0.29-4.5,0.83v1.66 C14.13,10.85,15.7,10.5,17.5,10.5z M13,12.49v1.66c1.13-0.64,2.7-0.99,4.5-0.99c0.88,0,1.73,0.09,2.5,0.26V11.9c-0.79-0.15-1.64-0.24-2.5-0.24 C15.8,11.66,14.26,11.96,13,12.49z M17.5,14.33c-1.7,0-3.24,0.29-4.5,0.83v1.66c1.13-0.64,2.7-0.99,4.5-0.99c0.88,0,1.73,0.09,2.5,0.26v-1.52 C19.21,14.41,18.36,14.33,17.5,14.33z\"/>", "<path d=\"M21,5c-1.11-0.35-2.33-0.5-3.5-0.5c-1.95,0-4.05,0.4-5.5,1.5c-1.45-1.1-3.55-1.5-5.5-1.5S2.45,4.9,1,6v14.65 c0,0.25,0.25,0.5,0.5,0.5c0.1,0,0.15-0.05,0.25-0.05C3.1,20.45,5.05,20,6.5,20c1.95,0,4.05,0.4,5.5,1.5c1.35-0.85,3.8-1.5,5.5-1.5 c1.65,0,3.35,0.3,4.75,1.05c0.1,0.05,0.15,0.05,0.25,0.05c0.25,0,0.5-0.25,0.5-0.5V6C22.4,5.55,21.75,5.25,21,5z M21,18.5 c-1.1-0.35-2.3-0.5-3.5-0.5c-1.7,0-4.15,0.65-5.5,1.5V8c1.35-0.85,3.8-1.5,5.5-1.5c1.2,0,2.4,0.15,3.5,0.5V18.5z M17.5,10.5c0.88,0,1.73,0.09,2.5,0.26V9.24C19.21,9.09,18.36,9,17.5,9c-1.7,0-3.24,0.29-4.5,0.83v1.66 C14.13,10.85,15.7,10.5,17.5,10.5z M13,12.49v1.66c1.13-0.64,2.7-0.99,4.5-0.99c0.88,0,1.73,0.09,2.5,0.26V11.9c-0.79-0.15-1.64-0.24-2.5-0.24 C15.8,11.66,14.26,11.96,13,12.49z M17.5,14.33c-1.7,0-3.24,0.29-4.5,0.83v1.66c1.13-0.64,2.7-0.99,4.5-0.99c0.88,0,1.73,0.09,2.5,0.26v-1.52 C19.21,14.41,18.36,14.33,17.5,14.33z\"/>"],
    ["nav.qt", "qt.html", "QT", "<path d=\"M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79zM1 10.5h3v2H1zM11 .55h2V3.5h-2zm8.04 2.495l1.408 1.407-1.79 1.79-1.407-1.408zm-1.8 15.115l1.79 1.8 1.41-1.41-1.8-1.79zM20 10.5h3v2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm-1 4h2v2.95h-2zm-7.45-.96l1.41 1.41 1.79-1.8-1.41-1.41z\"/>", "<path d=\"M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z\"/>"],
    ["nav.testimonies", "testimonies.html", "见证", "<path d=\"M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z\"/>", "<path d=\"M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z\"/>"],
    ["nav.discussion", "discussion.html", "讨论", "<path d=\"M15 4v7H5.17L4 12.17V4h11m1-2H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1V3c0-.55-.45-1-1-1zm5 4h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1z\"/>", "<path d=\"M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z\"/>"],
    ["nav.guestbook", "guestbook.html", "留言", "<path d=\"M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V8l8 5 8-5v10zm-8-7L4 6h16l-8 5z\"/>", "<path d=\"M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z\"/>"],
    ["nav.prayer", "prayer.html", "祷告墙", "<path d=\"M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zm-8-2h2v-4h4v-2h-4V7h-2v4H7v2h4z\"/>", "<path d=\"M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4v2z\"/>"],
  ];
  var TAB_MAP = [0,1,2,4,3,5,6];   /* 底部 7 个 tab 对应 NAV 的索引：主页0 讲道1 灵修2 见证4 讨论3 留言5 祷告墙6 */
  var tabActive = -1;
  for(var ti=0;ti<TAB_MAP.length;ti++){ if(TAB_MAP[ti] === activeIdx){ tabActive = ti; break; } }
  var tb = document.createElement('nav');
  tb.className = 'app-tabbar';
  tb.setAttribute('data-i18n-aria','nav.aria');
  tb.setAttribute('aria-label', (d['nav.aria'] != null) ? d['nav.aria'] : '站点导航');
  var th = '';
  for(var tj=0;tj<TABS.length;tj++){
    var tk = TABS[tj][0];
    var thr = (lang === 'zh-CN') ? base + TABS[tj][1] : base + lang + '/' + TABS[tj][1];
    var tn = (d[tk] != null) ? d[tk] : TABS[tj][2];
    var ta = (tj === tabActive) ? ' is-current' : '';
    th += '<a class="app-tab' + ta + '" href="' + thr + '" data-i18n="' + tk + '">' +
          '<svg class="ic-off" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + TABS[tj][3] + '</svg>' +
          '<svg class="ic-on" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + TABS[tj][4] + '</svg>' +
          '<span>' + tn + '</span></a>';
  }
  tb.innerHTML = th;
  document.body.appendChild(tb);
})();

/* ===== 4c. App 化：统一状态栏/浏览器主题色（与品牌深绿一致） ===== */
(function(){
  var m = document.querySelector('meta[name="theme-color"]');
  if(!m){
    m = document.createElement('meta');
    m.setAttribute('name','theme-color');
    document.head.appendChild(m);
  }
  m.setAttribute('content','#16281C');
})();

/* ===== 4d. iOS 安全区适配：保留 viewport-fit=cover（env(safe-area-inset-*) 生效的前提），
     顶部标题栏与底部悬浮条通过 site.css 的安全区变量自动避开灵动岛与底部手势条；
     网页端不受影响（env() 在无安全区的设备上为 0） ===== */

/* ===== 4e. Service Worker 注册：App 内启用 GitHub 在线内容更新
     （改 GitHub 推送后，App 打开自动拉取最新页面内容，无需重新安装；
       网页端不注册，避免缓存影响线上站点） ===== */
(function(){
  if (!('serviceWorker' in navigator)) return;
  if (!window.Capacitor) return;
  window.addEventListener('load', function(){
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function(){});
  });
  /* 收到 SW “内容已更新”广播 → 自动重载本页（10 秒内最多一次，避免循环刷新） */
  var lastReload = 0;
  navigator.serviceWorker.addEventListener('message', function(e){
    if (!e.data || e.data.type !== 'MS_UPDATE') return;
    var now = Date.now();
    if (now - lastReload < 10000) return;
    var top = (window.pageYOffset !== undefined) ? window.pageYOffset :
              (document.documentElement.scrollTop || document.body.scrollTop || 0);
    if (top > 60) return;   /* 用户正在浏览页面下方：本次不刷新（新内容已写入 SW 缓存，下次打开即最新） */
    lastReload = now;
    location.reload();
  });
})();

/* ===== 4f. 页面级在线内容更新兜底（App 内）：
     iOS WKWebView 中 capacitor:// 不是安全上下文，Service Worker 无法注册，
     在线更新因此失效；本块在页面层直接拉取 GitHub 最新内容，不依赖 SW。
     流程：打开页面 → 读取内置副本文本与远程同名文件 → 指纹一致（无更新）不动作；
           指纹不同（GitHub 有新内容）→ 整页替换为远程最新版，origin 不变。
     60 秒内至多替换一次，避免循环刷新；网页端不执行。 ===== */
(function(){
  if(!window.Capacitor) return;
  var REMOTE = [
    'https://harpsvials.github.io/mustardseed-app',
    'https://zhuzhouchurch.com',
    'https://cdn.jsdelivr.net/gh/harpsvials/mustardseed-app@main',
    'https://raw.githubusercontent.com/harpsvials/mustardseed-app/main'
  ];
  function curPath(){
    var p = location.pathname || '/';
    if(p === '/' || p.charAt(p.length-1) === '/') p += 'index.html';
    return p;
  }
  function fetchOne(url, ms){
    return Promise.race([
      fetch(url, { mode:'cors', cache:'no-store' }),
      new Promise(function(res, rej){ setTimeout(function(){ rej(new Error('timeout')); }, ms || 4000); })
    ]);
  }
  function fetchRemote(path){
    var chain = Promise.reject(new Error('start'));
    for(var i = 0; i < REMOTE.length; i++){
      (function(base){
        chain = chain.catch(function(){
          return fetchOne(base + path).then(function(r){
            if(r.ok) return r.text();
            throw new Error('bad status ' + r.status);
          });
        });
      })(REMOTE[i]);
    }
    return chain;
  }
  function fp(s){
    var h = 0;
    for(var i = 0; i < s.length; i++){ h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return h;
  }
  window.addEventListener('load', function(){
    var last = 0;
    try { last = parseInt(sessionStorage.getItem('ms_remote_ts') || '0', 10) || 0; } catch(e){}
    if (Date.now() - last < 60000) return;   /* 60 秒内至多替换一次 */
    setTimeout(function(){
      var path = curPath();
      fetch(path, { cache: 'no-store' }).then(function(lr){
        return lr.ok ? lr.text() : null;
      }).then(function(localTxt){
        if(localTxt == null) return;              /* 本地读取失败：不动作 */
        return fetchRemote(path).then(function(remoteTxt){
          if(!remoteTxt) return;
          if(fp(localTxt) === fp(remoteTxt)) return;   /* 与内置一致：无更新 */
          var top = (window.pageYOffset !== undefined) ? window.pageYOffset :
                    (document.documentElement.scrollTop || document.body.scrollTop || 0);
          if (top > 60) return;   /* 用户正在浏览页面下方：本次不替换，避免滚动位置被重置打断阅读 */
          try { sessionStorage.setItem('ms_remote_ts', String(Date.now())); } catch(e){}
          document.open('text/html', 'replace');
          document.write(remoteTxt);
          document.close();
        });
      }).catch(function(){});
    }, 1500);
  });
})();

/* ===== 5.1 支持与合作：App 内 mailto 不可用 → 点击复制邮箱 ===== */
(function(){
  var contact = document.querySelector('.contact-link');
  if(!contact) return;
  contact.addEventListener('click', function(e){
    /* 浏览器保留 mailto 原生行为；仅原生 App（WebView）内改为复制邮箱 */
    if(!(window.Capacitor && window.Capacitor.isNativePlatform())) return;
    e.preventDefault();
    var mail = (contact.getAttribute('href') || '').replace(/^mailto:/i, '');
    if(!mail) return;
    var done = false;
    try{
      var ta = document.createElement('textarea');
      ta.value = mail;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      done = document.execCommand('copy');
      document.body.removeChild(ta);
    }catch(err){ done = false; }
    if(!done && navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(mail).catch(function(){});
      done = true;
    }
    var d = (window.I18N && window.__lang && window.I18N[window.__lang.get()]) || (window.I18N && window.I18N['zh-CN']) || {};
    var msg = (d['contact.copied'] || '邮箱已复制') + '：' + mail;
    var t = document.createElement('div');
    t.className = 'rd-toast';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function(){ t.classList.add('show'); }, 10);
    setTimeout(function(){
      t.classList.remove('show');
      setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); }, 400);
    }, 2600);
  });
})();

/* ===== 6. 背景音乐播放器：悬浮播放列表（多曲目，点选任意曲目均单曲循环） ===== */
(function(){
  /* 脚本顶层同步执行时 currentScript 有效；延迟执行（DOMContentLoaded）时回退到 DOM 查询 */
  var sc = document.currentScript && document.currentScript.src;
  if(!sc){
    var s = document.querySelector('script[src$="shared.js"]');
    if(s) sc = s.src;
  }
  var base = sc ? sc.substring(0, sc.lastIndexOf('/') + 1) : '';
  base = base.replace(/(^|\/)src\/$/, '$1');   /* shared.js 位于 src/，资源基准回到项目根 */
  base = new URL(base, location.href).href;   /* 规范化子目录 ../ 前缀 */
  function msMain(){
    var a = document.getElementById('msAudio');
    if(!a) return;
    var pl = document.getElementById('msPlayer');
    var btn = document.getElementById('msPlay');
    var tm = document.getElementById('msTime');
    if(!pl || !btn) return;
    /* 播放列表（按顺序；单曲循环由 audio 元素 loop 属性保证） */
    var TRACKS = [
      { file: 'mp3/Alleluia.mp3',                      name: 'Alleluia' },
      { file: 'mp3/Healing In Your Presence.mp3',      name: 'Healing In Your Presence' }
    ];
    var cur = 0, playing = false, listOpen = false;
    var icPlay = btn.querySelector('.ms-ic-play'), icPause = btn.querySelector('.ms-ic-pause');
    var nameEl = pl.querySelector('.ms-name');
    var listEl = document.createElement('div');
    listEl.className = 'ms-list';
    listEl.setAttribute('role', 'listbox');
    var html = '';
    for(var i=0;i<TRACKS.length;i++){
      html += '<button type="button" class="ms-item" data-i="' + i + '" role="option" aria-label="' + TRACKS[i].name + '">' +
        '<span class="ms-item-name">' + TRACKS[i].name + '</span>' +
        '<span class="ms-item-ic"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>' +
        '</button>';
    }
    listEl.innerHTML = html;
    listEl.hidden = true;   /* 初始收起 */
    pl.appendChild(listEl);
    var itemEls = listEl.querySelectorAll('.ms-item');
    function fmt(s){
      s = Math.floor(s || 0);
      var m = Math.floor(s / 60), ss = s % 60;
      return m + ':' + (ss < 10 ? '0' : '') + ss;
    }
    function lbl(p){
      var d = (window.I18N && window.__lang && window.I18N[window.__lang.get()]) || (window.I18N && window.I18N['zh-CN']) || {};
      return d[p ? 'ms.pause' : 'ms.play'];
    }
    function setPlaying(p){
      playing = p;
      if(p) pl.classList.add('playing'); else pl.classList.remove('playing');
      /* 播放中显示暂停图标，停止时恢复音符图标 */
      icPlay.style.display = p ? 'none' : '';
      icPause.style.display = p ? '' : 'none';
      btn.setAttribute('aria-label', lbl(p));
      for(var k=0;k<itemEls.length;k++){
        itemEls[k].classList.toggle('is-playing', p && k === cur);
      }
    }
    function setCur(i){
      cur = i;
      if(nameEl) nameEl.textContent = TRACKS[i].name;
      for(var k=0;k<itemEls.length;k++){
        itemEls[k].classList.toggle('is-active', k === i);
        itemEls[k].setAttribute('aria-selected', k === i ? 'true' : 'false');
      }
    }
    /* 跨导航续播：把曲目/进度/播放状态写入 localStorage，页面切换（导航跳转）后自动恢复 */
    function saveState(){
      try {
        localStorage.setItem('ms_state', JSON.stringify({ cur: cur, time: a.currentTime || 0, playing: playing }));
      } catch (e) {}
    }
    function playTrack(i){
      if(i === cur && playing){ a.pause(); return; }
      if(i !== cur){
        a.src = base + TRACKS[i].file;
        a.load();
        setCur(i);
      }
      var pr = a.play();
      if(pr && pr.catch) pr.catch(function(){});
    }
    function setListOpen(open){
      listOpen = open;
      pl.classList.toggle('list-open', open);
      listEl.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if(open) btn.setAttribute('aria-label', (window.I18N && window.I18N[window.__lang.get()] && window.I18N[window.__lang.get()]['ms.list']) || '选择音乐');
      else btn.setAttribute('aria-label', lbl(playing));
    }
    btn.addEventListener('click', function(e){
      e.stopPropagation();
      setListOpen(!listOpen);
    });
    for(var q=0;q<itemEls.length;q++){
      (function(idx, el){
        el.addEventListener('click', function(){
          playTrack(idx);
          setListOpen(false);
        });
      })(q, itemEls[q]);
    }
    document.addEventListener('click', function(e){
      if(listOpen && !pl.contains(e.target)) setListOpen(false);
    });
    a.addEventListener('play', function(){ setPlaying(true); saveState(); });
    a.addEventListener('pause', function(){ setPlaying(false); saveState(); });
    a.addEventListener('timeupdate', function(){
      if(tm) tm.textContent = fmt(a.currentTime);
      var pct = a.duration ? (a.currentTime / a.duration * 100) : 0;
      btn.style.setProperty('--p', pct.toFixed(2));
      saveState();
    });
    if(document.querySelector('.rd-bar')) pl.classList.add('pos-up');
    window.__langHooks.push(function(){
      btn.setAttribute('aria-label', listOpen
        ? ((window.I18N && window.I18N[window.__lang.get()] && window.I18N[window.__lang.get()]['ms.list']) || '选择音乐')
        : lbl(playing));
    });
    setCur(cur);
    /* 跨导航续播：读取上次播放状态，若正在播放则自动恢复曲目与进度 */
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('ms_state') || 'null'); } catch (e) {}
    if (saved && typeof saved.cur === 'number' && TRACKS[saved.cur]) {
      setCur(saved.cur);
      if (saved.playing) {
        a.src = base + TRACKS[saved.cur].file;
        a.load();
        try { a.currentTime = Math.max(0, saved.time || 0); } catch (e) {}
        if (tm) tm.textContent = fmt(saved.time || 0);
        var pr = a.play();
        if (pr && pr.catch) pr.catch(function(){ /* 部分环境（如 iOS 无手势）自动播放会被拒：保留状态，用户点击播放即续播 */ });
      }
    }
  }
  if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', msMain); }
  else { msMain(); }
})();

/* ===== 7. 敏感词检测（留言过滤：色情/暴力/辱骂），供各页留言组件调用 ===== */
window.__hasBlocked = (function(){
  var WORDS = ['色情','淫秽','裸聊','约炮','嫖娼','卖淫','援交','一夜情','三级片','杀人','砍人','爆炸','炸弹','枪杀','恐怖袭击','血腥','分尸','傻逼','傻b','傻比','蠢货','废物','混蛋','王八蛋','贱人','贱货','去死','妈的','他妈的','操你','滚蛋','智障','脑残','fuck','bitch','shit','asshole','bastard','damn','idiot','广告','加微信','加vx','加qq','微信二维码','扫码','代购','微商','刷单','营销','招商','加盟','批发','低价出售','投资理财','博彩','办证','代开发票'];
  return function(text){
    var t = String(text == null ? '' : text).toLowerCase();
    for (var i = 0; i < WORDS.length; i++) {
      if (t.indexOf(WORDS[i]) !== -1) return true;
    }
    return false;
  };
})();

/* ===== 8. 通用留言组件：自动初始化所有带 data-gb-page 的 .gb-section（讲道文字稿页使用） ===== */
(function(){
  var secs = document.querySelectorAll('.gb-section[data-gb-page]');
  if (!secs.length) return;
  function dict(){ return (window.I18N && window.__lang && window.I18N[window.__lang.get()]) || {}; }
  function showMsg(msgEl, text, isErr){
    msgEl.textContent = text;
    msgEl.className = 'gb-msg' + (isErr ? ' err' : '');
    msgEl.style.display = 'block';
  }
  function fmtTime(t){
    var d = new Date(String(t).indexOf('Z') < 0 ? t + 'Z' : t);
    if (isNaN(d)) return String(t);
    function p(n){ return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function init(sec){
    var page = sec.getAttribute('data-gb-page') || 'sermon';
    var form = sec.querySelector('.gb-form');
    var list = sec.querySelector('.gb-list');
    if (!form || !list) return;
    var nameEl = sec.querySelector('.gb-input');
    var contentEl = sec.querySelector('.gb-textarea');
    var msgEl = sec.querySelector('.gb-msg');
    var submitBtn = sec.querySelector('.gb-submit');
    var state = { items: null, failed: false };
    function render(items){
      list.innerHTML = '';
      if (!items || !items.length) {
        var li = document.createElement('li');
        li.className = 'gb-empty';
        li.textContent = dict()['gb.empty'] || '还没有留言，来做第一个分享的人吧';
        list.appendChild(li);
        return;
      }
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var li = document.createElement('li');
        li.className = 'gb-item';
        var top = document.createElement('div');
        top.className = 'gb-top';
        var nm = document.createElement('span');
        nm.className = 'gb-name';
        nm.textContent = it.name;
        var tm = document.createElement('span');
        tm.className = 'gb-time';
        tm.textContent = fmtTime(it.created_at);
        top.appendChild(nm); top.appendChild(tm);
        var ct = document.createElement('div');
        ct.className = 'gb-content';
        ct.textContent = it.content;   /* textContent 渲染，天然防 XSS */
        li.appendChild(top); li.appendChild(ct);
        list.appendChild(li);
      }
    }
    function renderErr(){
      list.innerHTML = '';
      var li = document.createElement('li');
      li.className = 'gb-empty';
      li.textContent = dict()['gb.err.load'] || '留言加载失败，请稍后再试';
      list.appendChild(li);
    }
    function load(){
      state.failed = false;
      fetch('https://zhuzhouchurch.com/api/comments?page=' + encodeURIComponent(page), { cache: 'no-store' })
        .then(function(r){ if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function(d){
          if (!d.ok) throw new Error('api');
          state.items = d.items || [];
          render(state.items);
        })
        .catch(function(){ state.failed = true; renderErr(); });
    }
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var D = dict();
      var name = nameEl.value.trim();
      var content = contentEl.value.trim();
      if (!name) { showMsg(msgEl, D['gb.err.name'] || '请填写昵称', true); return; }
      if (!content) { showMsg(msgEl, D['gb.err.content'] || '请填写留言内容', true); return; }
      if (window.__hasBlocked && (window.__hasBlocked(name) || window.__hasBlocked(content))) {
        showMsg(msgEl, D['gb.err.blocked'] || '留言包含不当内容，请修改后重试', true);
        return;
      }
      showMsg(msgEl, D['gb.sending'] || '发送中…', false);
      submitBtn.disabled = true;
      fetch('https://zhuzhouchurch.com/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, content: content, page: page })
      })
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d.ok) {
            contentEl.value = '';
            showMsg(msgEl, D['gb.ok'] || '留言已发出，感谢你的分享', false);
            load();
          } else if (d.error === 'blocked') {
            showMsg(msgEl, D['gb.err.blocked'] || '留言包含不当内容，请修改后重试', true);
          } else {
            showMsg(msgEl, D['gb.err.send'] || '发送失败，请稍后再试', true);
          }
          submitBtn.disabled = false;
        })
        .catch(function(){
          showMsg(msgEl, D['gb.err.send'] || '发送失败，请稍后再试', true);
          submitBtn.disabled = false;
        });
    });
    (window.__langHooks = window.__langHooks || []).push(function(cur, d){
      if (nameEl) nameEl.placeholder = d['gb.name.placeholder'] || nameEl.placeholder;
      if (contentEl) contentEl.placeholder = d['gb.content.placeholder'] || contentEl.placeholder;
      if (state.failed) renderErr();
      else if (state.items) render(state.items);
    });
    load();
  }
  for (var i = 0; i < secs.length; i++) init(secs[i]);
})();

/* 吸顶高度自适应：语言切换导致导航按钮换行为两行时，朗读条/段落导航吸顶跟随导航实际高度 */
(function(){
  function syncStickyTops(){
    var nav = document.querySelector('.site-nav');
    if(!nav) return;
    var h = Math.round(nav.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--nav-h', h + 'px');
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(syncStickyTops, 60); });
  } else {
    setTimeout(syncStickyTops, 60);
  }
  window.addEventListener('load', syncStickyTops);
  window.addEventListener('resize', syncStickyTops);

  /* 悬浮按钮贴合底部导航栏：以导航栏实际高度（含安全区、含换行后增高的 tab 文字）定位，
     任何设备/语言下都与导航栏无缝贴合 */
  function syncFloatBtns(){
    var tb = document.querySelector('.app-tabbar');
    var row = document.querySelector('.contact-row');
    if(!row) return;
    if(tb && tb.offsetHeight > 0){ row.style.bottom = tb.offsetHeight + 'px'; }
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(syncFloatBtns, 80); });
  } else {
    setTimeout(syncFloatBtns, 80);
  }
  window.addEventListener('load', function(){ setTimeout(syncFloatBtns, 50); });
  window.addEventListener('resize', syncFloatBtns);
  /* 语言切换后按钮文字变化可能导致导航换行，同步刷新吸顶高度 */
  if(window.__langHooks){ window.__langHooks.push(function(){ setTimeout(syncStickyTops, 80); }); }
})();

/* ===== 通知提示：拉取 notice.json，网页打开时弹出小窗口（与 App 通知共用同一份消息） ===== */
(function(){
  /* 运行环境判定（只用于选择数据源，不再按域名屏蔽网页端）：
     - 所有网页域名（正式域名 / workers.dev / GitHub Pages / 本地预览）都显示；
     - App 内 WebView（Capacitor 的 capacitor:// 或 https://localhost，UA 含 Capacitor）：显示（无原生通知，靠网页弹窗）；
     - file:// 直开：fetch 必失败，静默跳过。 */
  var protocol = (location.protocol || '').toLowerCase();
  var isAppEnv = (protocol !== 'http:' && protocol !== 'https:') ||
                 /capacitor/i.test(navigator.userAgent);
  var shownKey = 'ms_notice_shown';
  try { if (sessionStorage.getItem(shownKey)) return; } catch (e) { return; }
  var sc = document.currentScript && document.currentScript.src;
  var base = sc ? sc.substring(0, sc.lastIndexOf('/') + 1) : '';
  base = base.replace(/(^|\/)src\/$/, '$1');   /* shared.js 位于 src/，资源基准回到项目根（notice.json 在根目录） */
  /* App 内：优先从 GitHub 拉取线上最新 notice.json（多源依次尝试），失败回退内置快照，
     实现"App 从 GitHub 更新数据、不用重新安装"；
     网页端：优先本站文件（天然最新），失败再回退正式域名，任何域名下都能弹出 */
  var sources = isAppEnv
    ? [
        'https://cdn.jsdelivr.net/gh/harpsvials/mustardseed-app@main/notice.json',
        'https://raw.githubusercontent.com/harpsvials/mustardseed-app/main/notice.json',
        'https://zhuzhouchurch.com/notice.json',
        base + 'notice.json'
      ]
    : [
        base + 'notice.json',
        'https://zhuzhouchurch.com/notice.json'
      ];
  function tryFetch(i, cb){
    if (i >= sources.length) { cb(null); return; }
    fetch(sources[i], { cache: 'no-store' })
      .then(function(r){ if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function(d){ cb(d); })
      .catch(function(){ tryFetch(i + 1, cb); });
  }
  tryFetch(0, function(d){
    if (!d) return;
    var list = d && d.notices;
    if (!list || !list.length) return;
    /* 与 App 端一致：取最后一条；notice.json 实际字段为 text，兼容历史 message 格式 */
    var n = list[list.length - 1];
    if (!n) return;
    var message = n.text || n.message;
    if (!message) return;
    try { sessionStorage.setItem(shownKey, '1'); } catch (e) {}
    showNotice(n.title || '', message);
  });
  function showNotice(title, message){
    var el = document.createElement('div');
    el.className = 'notice-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '通知');
    el.innerHTML =
      '<button class="notice-pop-x" type="button" aria-label="关闭">×</button>' +
      (title ? '<p class="notice-pop-title"></p>' : '') +
      '<p class="notice-pop-msg"></p>';
    if (title) el.querySelector('.notice-pop-title').textContent = title;
    el.querySelector('.notice-pop-msg').textContent = message;
    el.querySelector('.notice-pop-x').addEventListener('click', function(){ dismiss(); });
    document.body.appendChild(el);
    requestAnimationFrame(function(){ el.classList.add('show'); });
    function dismiss(){
      el.classList.remove('show');
      setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 300);
    }
  }

  // 辅助导航：鼠标悬停到被横向裁切的章节按钮时，平滑滚动使其居中可见
  var chapNavs = document.querySelectorAll('.chap-nav');
  for (var ci = 0; ci < chapNavs.length; ci++){
    (function(nav){
      var chips = nav.querySelectorAll('.chap');
      for (var cj = 0; cj < chips.length; cj++){
        (function(chip){
          chip.addEventListener('mouseenter', function(){
            var l = chip.offsetLeft, r = l + chip.offsetWidth;
            var sl = nav.scrollLeft, sr = sl + nav.clientWidth;
            if (l < sl - 1 || r > sr + 1){
              var to = Math.round(l - (nav.clientWidth - chip.offsetWidth) / 2);
              var max = nav.scrollWidth - nav.clientWidth;
              to = Math.max(0, Math.min(to, max));
              var from = nav.scrollLeft;
              if (to === from) return;
              if (nav._raf) cancelAnimationFrame(nav._raf);
              var start = null;
              var step = function(ts){
                if (start === null) start = ts;
                var p = Math.min(1, (ts - start) / 2000);
                var e = 1 - Math.pow(1 - p, 3);
                nav.scrollLeft = from + (to - from) * e;
                if (p < 1){ nav._raf = requestAnimationFrame(step); }
                else { nav._raf = null; }
              };
              nav._raf = requestAnimationFrame(step);
            }
          });
        })(chips[cj]);
      }
    })(chapNavs[ci]);
  }
})();


/* ===== 9. 阅读页字号（关于 / 见证 / 所有讲稿详情；85%–140%，本机记忆） ===== */
(function(){
  var path = decodeURIComponent(location.pathname || '/');
  var isAbout = /(?:^|\/)about\.html$/.test(path);
  var isTestimonies = /(?:^|\/)testimonies\.html$/.test(path);
  var isSermon = /(?:^|\/)sermons\/[^\/]+\.html$/.test(path);
  if(!(isAbout || isTestimonies || isSermon)) return;
  var main = document.querySelector('main');
  if(!main) return;
  document.body.classList.add('reader-page');

  var lang = (window.__lang && window.__lang.get && window.__lang.get()) || 'zh-CN';
  var COPY = {
    'zh-CN': {label:'字号', smaller:'减小', larger:'加大', group:'正文字号'},
    'en': {label:'Text size', smaller:'Smaller', larger:'Larger', group:'Text size'},
    'ja': {label:'文字サイズ', smaller:'縮小', larger:'拡大', group:'本文の文字サイズ'},
    'ko': {label:'글자 크기', smaller:'작게', larger:'크게', group:'본문 글자 크기'}
  };
  var c = COPY[lang] || COPY['zh-CN'];

  var bar = document.createElement('div');
  bar.className = 'reader-size';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', c.group);
  bar.innerHTML =
    '<button type="button" class="reader-size-down" aria-label="' + c.smaller + '">' +
      '<span class="reader-size-glyph">A<span class="reader-size-sign">-</span></span>' +
    '</button>' +
    '<button type="button" class="reader-size-up" aria-label="' + c.larger + '">' +
      '<span class="reader-size-glyph">A<span class="reader-size-sign">+</span></span>' +
    '</button>' +
    '<span class="reader-size-value" aria-live="polite">100%</span>';
  var down = bar.querySelector('.reader-size-down');
  var up = bar.querySelector('.reader-size-up');
  var value = bar.querySelector('.reader-size-value');

  var KEY = 'ms_reader_text_scale';
  var MIN = 0.85, MAX = 1.4, STEP = 0.1;
  var scale = 1;
  try{
    var saved = parseFloat(localStorage.getItem(KEY));
    if(isFinite(saved)) scale = saved;
  }catch(e){}

  function apply(next, save){
    scale = Math.min(MAX, Math.max(MIN, Math.round(next * 100) / 100));
    document.documentElement.style.setProperty('--reader-ts', String(scale));
    value.textContent = Math.round(scale * 100) + '%';
    down.disabled = scale <= MIN + 0.001;
    up.disabled = scale >= MAX - 0.001;
    if(save){
      try{ localStorage.setItem(KEY, String(scale)); }catch(e){}
    }
  }
  down.addEventListener('click', function(){ apply(scale - STEP, true); });
  up.addEventListener('click', function(){ apply(scale + STEP, true); });

  main.insertBefore(bar, main.firstChild);
  apply(scale, false);
})();
