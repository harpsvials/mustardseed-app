/* 全站访客统计上报：每个页面加载时向 Worker 记录一次访问。
 * 失败时静默忽略，不影响页面功能；统计页 visitors.html 自身不上报。
 * 优先读取浏览器 Client Hints 中的设备型号 / 系统版本 / 完整浏览器版本，
 * 服务端仍会从 User-Agent 解析兜底。 */
(function () {
  try {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    if (location.pathname === '/visitors.html' || location.pathname === '/visitors') return;
    var base = {
      page: location.pathname,
      title: document.title || '',
      ref: document.referrer || '',
      lang: document.documentElement.lang || navigator.language || ''
    };
    var url = '/api/visit';
    function send(payloadObj) {
      var payload = JSON.stringify(payloadObj);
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
    }
    function normBrand(b) {
      b = String(b || '');
      if (/Google Chrome/i.test(b)) return 'Chrome';
      if (/Microsoft Edge/i.test(b)) return 'Edge';
      if (/Opera/i.test(b)) return 'Opera';
      if (/Samsung Internet/i.test(b)) return 'Samsung Internet';
      if (/Android WebView/i.test(b)) return 'Android WebView';
      if (/Chromium/i.test(b)) return 'Chromium';
      if (/^Not.?A.?Brand$/i.test(b)) return '';
      return b;
    }
    var uaData = navigator.userAgentData;
    if (uaData && typeof uaData.getHighEntropyValues === 'function') {
      var finished = false;
      var finish = function (extra) {
        if (finished) return;
        finished = true;
        var out = {};
        for (var k in base) out[k] = base[k];
        if (extra) for (var x in extra) out[x] = extra[x];
        send(out);
      };
      var timer = setTimeout(function () { finish(); }, 300);
      try {
        uaData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'uaFullVersion', 'fullVersionList']).then(function (h) {
          clearTimeout(timer);
          var extra = {};
          if (h.model) extra.model = h.model;
          if (h.platform) extra.osName = h.platform;
          if (h.platformVersion) extra.osVersion = h.platformVersion;
          var list = h.fullVersionList || h.brands || [];
          var prefs = [/Google Chrome/i, /Microsoft Edge/i, /Opera/i, /Samsung Internet/i, /Android WebView/i, /Chromium/i];
          var chosen = null;
          for (var i = 0; i < prefs.length && !chosen; i++) {
            for (var j = 0; j < list.length; j++) {
              if (prefs[i].test(String(list[j].brand || ''))) { chosen = list[j]; break; }
            }
          }
          if (!chosen && h.uaFullVersion) chosen = { brand: 'Chrome', version: h.uaFullVersion };
          if (chosen) {
            var bn = normBrand(chosen.brand);
            if (bn) {
              extra.browserName = bn;
              if (chosen.version) extra.browserVersion = chosen.version;
            }
          }
          finish(extra);
        }).catch(function () { clearTimeout(timer); finish(); });
      } catch (e) { clearTimeout(timer); finish(); }
    } else {
      send(base);
    }
  } catch (e) {}
})();
