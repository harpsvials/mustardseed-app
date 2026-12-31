/* 全站访客统计上报：每个页面加载时向 Worker 记录一次访问。
 * 失败时静默忽略，不影响页面功能；统计页 visitors.html 自身不上报。 */
(function () {
  try {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    if (location.pathname === '/visitors.html') return;
    var payload = JSON.stringify({
      page: location.pathname,
      title: document.title || '',
      ref: document.referrer || '',
      lang: document.documentElement.lang || navigator.language || ''
    });
    var url = '/api/visit';
    if (navigator.sendBeacon) {
      try {
        var blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon(url, blob)) return;
      } catch (e) {}
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'omit'
    }).catch(function () {});
  } catch (e) {}
})();
