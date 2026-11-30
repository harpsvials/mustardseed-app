/* ===== 网站问答：首页卡片（index.html）与整页（ai.html）共用一套逻辑与同一接口 =====
   · 同源：都 POST /api/chat，检索同一个 chat-kb 知识库，回答不会分叉
   · 多实例：页面上每个 .ms-chat 独立成会话，互不干扰
   · data-restore：带此属性的实例会恢复本次浏览器会话里的问答记录（sessionStorage）
   · data-endpoint：可换接口地址，默认 /api/chat
   · 任何带 data-ask 的元素点一下即提问（示例问题卡）
*/
(function () {
  var KEY = 'mschat:history.v1', KEEP = 40;

  function loadHistory() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveHistory(list) {
    try { sessionStorage.setItem(KEY, JSON.stringify(list.slice(-KEEP))); } catch (e) {}
  }

  function initChat(root) {
    var log = root.querySelector('.ms-chat-log');
    var form = root.querySelector('.ms-chat-form');
    var input = root.querySelector('.ms-chat-input');
    var send = root.querySelector('.ms-chat-send');
    if (!log || !form || !input || !send) return;
    var endpoint = root.getAttribute('data-endpoint') || '/api/chat';
    var busy = false;

    function addMsg(text, who) {
      var d = document.createElement('div');
      d.className = 'ms-chat-msg ' + who;
      d.textContent = text;
      log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      return d;
    }
    function addTyping() {
      var d = document.createElement('div');
      d.className = 'ms-chat-msg bot typing';
      d.innerHTML = '<i></i><i></i><i></i>';
      log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      return d;
    }
    function remember(q, a) {
      var list = loadHistory();
      list.push({ q: q, a: a });
      saveHistory(list);
    }

    if (root.hasAttribute('data-restore')) {
      var past = loadHistory();
      if (past.length) {
        log.innerHTML = '';
        for (var i = 0; i < past.length; i++) {
          if (past[i] && past[i].q) addMsg(past[i].q, 'user');
          if (past[i] && past[i].a) addMsg(past[i].a, 'bot');
        }
      }
    }

    function ask(q) {
      q = String(q || '').trim();
      if (busy || !q) return;
      busy = true; send.disabled = true;
      addMsg(q, 'user');
      var t = addTyping();
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q })
      })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (j) {
          t.remove();
          var a = (j && j.answer) ? j.answer : '抱歉，暂时无法回答，请稍后再试。';
          addMsg(a, 'bot');
          if (j && j.answer) remember(q, a);
        })
        .catch(function () {
          t.remove();
          addMsg('网络好像不太稳定，请稍后再试。', 'bot');
        })
        .finally(function () { busy = false; send.disabled = false; input.focus(); });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (!q) return;
      input.value = '';
      ask(q);
    });

    var chips = root.querySelector('.ms-chat-chips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        var b = e.target.closest('.ms-chat-chip');
        if (b) ask(b.textContent.trim());
      });
    }
    return { root: root, ask: ask };
  }

  /* 示例问题卡可以放在问答区之外（ai.html 的整页排法）：点一下找到最近的问答区提问 */
  function bindAskCards(instances) {
    var cards = document.querySelectorAll('[data-ask]');
    for (var i = 0; i < cards.length; i++) {
      (function (el) {
        if (el.__msAskBound) return;
        el.__msAskBound = true;
        el.addEventListener('click', function () {
          var root = el.closest('.ms-chat');
          var inst = null;
          for (var j = 0; j < instances.length; j++) {
            if (instances[j].root === root) { inst = instances[j]; break; }
          }
          if (!inst && instances.length) inst = instances[0];
          if (!inst) return;
          if (inst.root.scrollIntoView) inst.root.scrollIntoView({ block: 'start', behavior: 'smooth' });
          inst.ask(el.getAttribute('data-ask'));
        });
      })(cards[i]);
    }
  }

  function boot() {
    var list = document.querySelectorAll('.ms-chat');
    var instances = [];
    for (var i = 0; i < list.length; i++) {
      var inst = initChat(list[i]);
      if (inst) instances.push(inst);
    }
    bindAskCards(instances);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
