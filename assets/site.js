(function(){
  var A=window.AFF||{};
  /* アフィリエイトリンク */
  document.querySelectorAll('a.aff').forEach(function(a){
    var q=a.getAttribute('data-q')||'';
    if(a.getAttribute('data-aff')==='amazon'){
      a.href='https://www.amazon.co.jp/s?k='+encodeURIComponent(q)+(A.amazonTag?'&tag='+encodeURIComponent(A.amazonTag):'');
    }else{
      var u='https://search.rakuten.co.jp/search/mall/'+encodeURIComponent(q)+'/';
      a.href=A.rakutenId?'https://hb.afl.rakuten.co.jp/hgc/'+encodeURIComponent(A.rakutenId)+'/?pc='+encodeURIComponent(u)+'&m='+encodeURIComponent(u):u;
    }
  });
  if(A.amazonTag)document.querySelectorAll('.amz').forEach(function(p){p.hidden=false});

  /* 比較表の並べ替え */
  document.querySelectorAll('table.cmp thead th[data-k]').forEach(function(th,i){
    th.tabIndex=0;th.setAttribute('role','button');
    var sort=function(){
      var t=th.closest('table'),tb=t.tBodies[0],rows=[].slice.call(tb.rows),dir=th.dataset.dir==='asc'?'desc':'asc';
      t.querySelectorAll('th').forEach(function(x){delete x.dataset.dir});th.dataset.dir=dir;
      var val=function(r){var s=r.cells[i].textContent.replace(/[約円,]/g,'');var n=parseFloat(s);return isNaN(n)?(s==='—'?Infinity:s):n};
      rows.sort(function(a,b){var x=val(a),y=val(b);if(typeof x==='number'&&typeof y==='number')return dir==='asc'?x-y:y-x;return dir==='asc'?String(x).localeCompare(String(y),'ja'):String(y).localeCompare(String(x),'ja')});
      rows.forEach(function(r){tb.appendChild(r)});
    };
    th.addEventListener('click',sort);th.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();sort()}});
  });
  var tq=document.getElementById('tq');
  if(tq)tq.addEventListener('input',function(){var q=tq.value.trim().toLowerCase();document.querySelectorAll('#all tbody tr').forEach(function(r){r.hidden=q&&r.textContent.toLowerCase().indexOf(q)<0})});

  /* トップの好み検索 */
  var fr=document.getElementById('fr');
  if(fr){
    var GW={1:'浅煎り',2:'中煎り',3:'深煎り'},LV=['とても控えめ','控えめ','ほどよい','しっかり','とても強い'],data=[];
    var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
    var bar=function(l,v){return '<div class="bar"><span>'+l+'</span><i><b style="width:'+(v*20)+'%"></b></i><em>'+LV[v-1]+'</em></div>'};
    var draw=function(){
      var a=+fA.value,b=+fB.value,k=+fK.value,q=fq.value.trim().toLowerCase();
      var L=data.filter(function(c){return !q||[c.n,c.b,c.o,c.p,c.f,c.l,GW[c.g],c.d?'デカフェ':''].join(' ').toLowerCase().indexOf(q)>=0});
      L.sort(function(x,y){var d=function(c){return Math.hypot(c.A-a,(c.B-b)*1.1,c.K-k)};return d(x)-d(y)});
      document.getElementById('fc').textContent=(q?'「'+fq.value.trim()+'」に当てはまる'+L.length+'種類を、':'')+'好みに近い順に表示しています。';
      fr.innerHTML=L.slice(0,12).map(function(c){return '<a class="card" href="beans/'+esc(c.s)+'.html"><span class="sh">'+esc(c.b)+'</span><strong>'+esc(c.n)+'</strong><span class="tg"><span>'+GW[c.g]+'</span>'+(c.d?'<span>デカフェ</span>':'')+(c.l?'<span>'+esc(c.l)+'</span>':'')+'</span><div class="bars">'+bar('酸味',c.A)+bar('苦味',c.B)+bar('コク',c.K)+'</div><span class="mt">'+esc(c.o)+(c.y?'・'+esc(c.y):'')+'</span></a>'}).join('')||'<p class="note">見つかりませんでした。</p>';
    };
    var fA=document.getElementById('fA'),fB=document.getElementById('fB'),fK=document.getElementById('fK'),fq=document.getElementById('fq');
    [fA,fB,fK,fq].forEach(function(x){x.addEventListener('input',draw)});
    try{data=JSON.parse(document.getElementById('bdata').textContent);draw()}catch(e){fr.innerHTML='<p class="note">読み込めませんでした。</p>'}
  }
})();
