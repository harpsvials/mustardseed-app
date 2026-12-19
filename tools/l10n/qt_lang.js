/* 日文 / 韩文灵修页：QT 正文读取 qt-ja.json / qt-ko.json（由英文原版 QT 翻译而来），不经过中文数据 */
(function(){
  var C=window.__QT_LANG_CFG__||{};
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function $(id){return document.getElementById(id);}
  function setText(id,v){var el=$(id); if(el) el.textContent=v||'';}
  function getJson(f){
    return fetch('/api/data?f='+f,{cache:'no-store'})
      .then(function(r){return r.ok?r.json():null;})
      .catch(function(){return null;});
  }
  function norm(sec){
    var ps=(sec.paragraphs||[]).filter(Boolean);
    var q=sec.question||'';
    if(!q&&ps.length>=2) q=ps.pop();
    return {heading:sec.heading||'',paragraphs:ps,question:q};
  }
  function todayTaipei(){
    try{ return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei'}).format(new Date()); }catch(e){ return ''; }
  }
  function setStale(show,label){
    var note=$('staleNote'); if(!note) return;
    if(show){
      note.innerHTML=esc(C.stalePre)+' <b id="staleDate">'+esc(label||'')+'</b> '+esc(C.stalePost);
      note.hidden=false;
    } else note.hidden=true;
  }

  function renderToday(d){
    if(!d||!d.title) return;
    setText('qtTopic',d.title);
    var sub=$('qtSubtitle'); if(sub){sub.textContent='';sub.hidden=true;}
    var m=String(d.reading||'').match(/^(.*?)\s*(\d+:\d+(?:\s*-\s*\d+)?)$/);
    setText('qtBook', m?m[1]:d.reading);
    setText('qtNum', m?m[2].replace(/\s+/g,''):'');
    var stamp=[d.dateLabel,d.weekday].filter(Boolean).join(' · ');
    setText('headDate',stamp);
    setText('dateA',d.dateLabel); setText('weekA',d.weekday);
    setText('dateB',d.dateLabel); setText('weekB',d.weekday);
    var today=todayTaipei();
    setStale(!!(d.date&&today&&d.date!==today), d.dateLabel);

    /* 经文：本地译自英文原版 QT */
    var vbox=$('qtVerses'), vlist=$('qtVerseList');
    if(vbox&&vlist){
      if(d.verses&&d.verses.length){
        var vh='';
        d.verses.forEach(function(v){ vh+='<li><b>'+esc(v.n)+'</b><span>'+esc(v.text)+'</span></li>'; });
        vlist.innerHTML=vh; vbox.hidden=false;
        var h3=vbox.querySelector('h3'); if(h3) h3.textContent=C.h3Verses;
        var vsrc=vbox.querySelector('.qt-verses-src');
        if(vsrc) vsrc.innerHTML=(C.versePrefix?esc(C.versePrefix):'')+'<a href="'+esc(d.sourceUrl||'https://www.duranno.com/livinglife/qt/')+'" target="_blank" rel="noopener">'+esc(C.qtName||'Duranno · Living Life')+'</a> &middot; '+esc(d.dateLabel||'');
      } else { vbox.hidden=true; }
    }

    /* 默想 + 神への手紙 / 하나님께 드리는 편지 */
    var rbox=$('qtReflect'), rbody=$('qtReflectBody'), letter=$('qtLetter');
    if(rbox&&rbody&&letter){
      if(d.sections&&d.sections.length){
        var rh='';
        d.sections.forEach(function(sec){
          var nb=norm(sec);
          rh+='<div class="qt-ref-block">';
          if(nb.heading) rh+='<h4>'+esc(nb.heading)+'</h4>';
          nb.paragraphs.forEach(function(p){ rh+='<p>'+esc(p)+'</p>'; });
          if(nb.question) rh+='<p class="qt-ref-q">'+esc(nb.question)+'</p>';
          rh+='</div>';
        });
        rbody.innerHTML=rh;
        letter.textContent=d.letter||'';
        var hs=rbox.querySelectorAll('h3');
        if(hs[0]) hs[0].textContent=C.h3Reflect;
        if(hs[1]) hs[1].textContent=C.h3Letter;
        var src=rbox.querySelector('.qt-reflect-src');
        if(src) src.innerHTML='<a href="'+esc(d.sourceUrl||'https://www.duranno.com/livinglife/qt/')+'" target="_blank" rel="noopener">'+esc(d.sourceLabel||'Duranno · Living Life')+'</a>';
        rbox.hidden=false;
      } else { rbox.hidden=true; }
    }

    /* 更新说明与资料来源 */
    var upd=$('updated'); if(upd) upd.textContent=C.updPre+(d.updatedLabel||d.dateLabel||'');
    var meta=document.querySelector('#qtSheet .qt-meta');
    if(meta){
      var spans=meta.querySelectorAll('span');
      var last=spans[spans.length-1];
      if(last) last.innerHTML=C.metaSource;
    }
  }

  /* 往期灵修：最近 3 天 */
  function renderHistory(j){
    var sec=$('qtHistory'), list=$('qtHistList');
    if(!sec||!list) return;
    var items=((j&&j.items)||[]).slice(0,3);
    if(!items.length) return;
    var html='';
    items.forEach(function(it){
      var title=it.title||'', reading=it.reading||'';
      html+='<article class="qt-hist-item">';
      html+='<button type="button" class="qt-hist-head" aria-expanded="false">';
      html+='<span class="qt-hist-date">'+esc(it.dateLabel||it.date||'')+'</span>';
      html+='<span class="qt-hist-main"><span class="qt-hist-title">'+esc(title)+'</span>';
      if(reading) html+='<span class="qt-hist-reading">'+esc(reading)+'</span>';
      html+='</span>';
      html+='<svg class="qt-hist-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
      html+='</button>';
      html+='<div class="qt-hist-body" hidden>';
      if(it.verses&&it.verses.length){
        html+='<section class="qt-verses"><h3>'+esc(C.h3Scripture)+'</h3><ol class="qt-hist-verses">';
        it.verses.forEach(function(v){ html+='<li><b>'+esc(v.n)+'</b><span>'+esc(v.text)+'</span></li>'; });
        html+='</ol></section>';
      }
      var rhtml='';
      (it.sections||[]).forEach(function(sec2){
        var nb=norm(sec2);
        rhtml+='<div class="qt-ref-block">';
        if(nb.heading) rhtml+='<h4>'+esc(nb.heading)+'</h4>';
        nb.paragraphs.forEach(function(p){ if(p) rhtml+='<p>'+esc(p)+'</p>'; });
        if(nb.question) rhtml+='<p class="qt-ref-q">'+esc(nb.question)+'</p>';
        rhtml+='</div>';
      });
      html+='<div class="qt-hist-refl">'+rhtml+'</div>';
      if(it.letter) html+='<p class="qt-letter">'+esc(it.letter)+'</p>';
      html+='<p class="qt-reflect-src">'+esc(C.histSrc)+' <a href="'+esc(it.sourceUrl||'https://www.duranno.com/livinglife/qt/')+'" target="_blank" rel="noopener">'+esc(it.sourceLabel||'Duranno · Living Life')+'</a></p>';
      html+='</div></article>';
    });
    list.innerHTML=html;
    sec.hidden=false;
    var cards=list.querySelectorAll('.qt-hist-item');
    for(var i=0;i<cards.length;i++){
      (function(card){
        var head=card.querySelector('.qt-hist-head'), body=card.querySelector('.qt-hist-body');
        head.addEventListener('click',function(){
          var open=card.classList.toggle('open');
          body.hidden=!open;
          head.setAttribute('aria-expanded',open?'true':'false');
        });
      })(cards[i]);
    }
  }

  function showUnavailable(){
    var topic=$('qtTopic'); if(topic&&!topic.textContent) topic.textContent=C.unavailable;
  }

  getJson(C.file).then(function(d){
    if(d&&d.title){ renderToday(d); } else { showUnavailable(); }
  });
  getJson(C.historyFile).then(renderHistory).catch(function(){});
})();
