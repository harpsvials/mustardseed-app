/* replies.js — 留言板 / 祷告墙回复组件
   依赖：window.I18N（i18n.js）；API：POST https://zhuzhouchurch.com/api/replies
   列表由页面渲染，每条 item 的 replies 字段由 GET 接口一并返回 */
(function(){
  var API = 'https://zhuzhouchurch.com/api/replies';

  function getLang(){
    if (window.__lang && typeof window.__lang.get === 'function') return window.__lang.get();
    return document.documentElement.lang || 'zh-CN';
  }
  function dict(){
    var lg = getLang();
    return (window.I18N && window.I18N[lg]) || (window.I18N && window.I18N['zh-CN']) || {};
  }
  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmtTime(t){
    var d = new Date(String(t).indexOf('Z') < 0 ? t + 'Z' : t);
    if (isNaN(d)) return String(t);
    function p(n){ return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* item: 当前留言/祷告；kind: 'comment' | 'prayer'；reload: 发送成功后重新拉取列表 */
  function build(item, kind, reload){
    var D = dict();
    var isPrayer = kind === 'prayer';
    var replies = Array.isArray(item.replies) ? item.replies : [];
    var wrap = el('div', 'gb-replies');

    if (replies.length) {
      var replyList = el('div', 'gb-reply-list');
      for (var i = 0; i < replies.length; i++) {
        var r = replies[i];
        var box = el('div', 'gb-reply');
        var meta = el('div', 'gb-reply-meta');
        meta.appendChild(el('span', 'gb-reply-name', r.name));
        meta.appendChild(el('span', 'gb-reply-time', fmtTime(r.created_at)));
        box.appendChild(meta);
        box.appendChild(el('div', 'gb-reply-content', r.content));
        replyList.appendChild(box);
      }
      wrap.appendChild(replyList);
    }

    var actions = el('div', 'gb-reply-actions');
    var toggle = el('button', 'gb-reply-toggle',
      (D['reply.toggle'] || '回复') + (replies.length ? ' ' + replies.length : ''));
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    actions.appendChild(toggle);
    wrap.appendChild(actions);

    var formWrap = el('div', 'gb-reply-form-wrap');
    formWrap.style.display = 'none';
    var form = document.createElement('form');
    form.className = 'gb-reply-form';
    form.noValidate = true;

    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 20;
    nameInput.autocomplete = 'off';
    nameInput.placeholder = D[isPrayer ? 'pw.name.placeholder' : 'gb.name.placeholder'] || D['reply.name.placeholder'] || '你的昵称';
    nameInput.setAttribute('aria-label', D['reply.name.placeholder'] || D['reply.name.label'] || '昵称');

    var contentInput = document.createElement('textarea');
    contentInput.maxLength = 500;
    contentInput.rows = 2;
    contentInput.placeholder = D['reply.content.placeholder'] || '写下你的回复…（最长 500 字）';
    contentInput.setAttribute('aria-label', D['reply.content.placeholder'] || D['reply.toggle'] || '回复');

    var btns = el('div', 'gb-reply-form-btns');
    var sendBtn = el('button', 'gb-reply-send', D['reply.submit'] || '发送回复');
    sendBtn.type = 'submit';
    var cancelBtn = el('button', 'gb-reply-cancel', D['reply.cancel'] || '取消');
    cancelBtn.type = 'button';
    btns.appendChild(sendBtn);
    btns.appendChild(cancelBtn);

    var msg = el('p', 'gb-reply-msg');
    msg.setAttribute('role', 'status');
    form.appendChild(nameInput);
    form.appendChild(contentInput);
    form.appendChild(btns);
    form.appendChild(msg);
    formWrap.appendChild(form);
    wrap.appendChild(formWrap);

    function showMsg(text, isErr){
      msg.textContent = text;
      msg.className = 'gb-reply-msg' + (isErr ? ' err' : '');
      msg.style.display = 'block';
    }
    function closeForm(){
      formWrap.style.display = 'none';
      toggle.setAttribute('aria-expanded', 'false');
      msg.style.display = 'none';
      msg.textContent = '';
      contentInput.value = '';
    }

    toggle.addEventListener('click', function(){
      var opening = formWrap.style.display === 'none';
      if (!opening) { closeForm(); return; }
      formWrap.style.display = 'block';
      toggle.setAttribute('aria-expanded', 'true');
      var mainName = document.getElementById(isPrayer ? 'pwName' : 'gbName');
      if (!nameInput.value.trim() && mainName && mainName.value.trim()) {
        nameInput.value = mainName.value.trim();
      }
      if (window.innerWidth > 640) contentInput.focus();
    });
    cancelBtn.addEventListener('click', closeForm);

    form.addEventListener('submit', function(e){
      e.preventDefault();
      var name = nameInput.value.trim();
      var content = contentInput.value.trim();
      if (!name) { showMsg(D['reply.err.name'] || '请填写昵称', true); return; }
      if (!content) { showMsg(D['reply.err.content'] || '请填写回复内容', true); return; }
      if (window.__hasBlocked && (window.__hasBlocked(name) || window.__hasBlocked(content))) {
        showMsg(D['reply.err.blocked'] || '回复包含不当内容，请修改后重试', true);
        return;
      }
      showMsg(D['reply.sending'] || '发送中…', false);
      sendBtn.disabled = true;
      fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: kind, parent_id: item.id, name: name, content: content })
      })
        .then(function(r){ return r.json(); })
        .then(function(d){
          if (d && d.ok) {
            showMsg(D['reply.ok'] || '回复已发送', false);
            if (typeof reload === 'function') reload();
          } else if (d && d.error === 'blocked') {
            showMsg(D['reply.err.blocked'] || '回复包含不当内容，请修改后重试', true);
          } else if (d && (d.error === 'not-found' || d.error === 'parent-required')) {
            showMsg(D['reply.err.send'] || '回复发送失败，请稍后再试', true);
          } else {
            showMsg(D['reply.err.send'] || '回复发送失败，请稍后再试', true);
          }
          sendBtn.disabled = false;
        })
        .catch(function(){
          showMsg(D['reply.err.send'] || '回复发送失败，请稍后再试', true);
          sendBtn.disabled = false;
        });
    });

    return wrap;
  }

  window.MSReplies = { build: build };
})();
