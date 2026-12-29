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

})();

/* ===== 図鑑の共通データ ===== */
(function(){
  var me=document.querySelector('script[src*="assets/site.js"]'),ROOT=me?me.getAttribute('src').split('assets/')[0]:'';
  var $=function(q,r){return (r||document).querySelector(q)},$$=function(q,r){return [].slice.call((r||document).querySelectorAll(q))};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var GW={1:'浅煎り',2:'中煎り',3:'深煎り'},P=null;
  var beans=function(){return P||(P=fetch(ROOT+'assets/beans.json?v='+((me&&me.src.split('v=')[1])||'')).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(e){P=null;throw e}))};
  var cls=function(c){return 'r'+c.g+' t'+(c.d?'d':c.A>=4?'f':c.B>=4?'b':'m')};
  var bag=function(c){return '<img class="bag" src="'+ROOT+'assets/pic/'+c.v+'.webp" width="560" height="560" alt="" loading="lazy">'};
  var pad=function(n){return ('00'+n).slice(-3)};
  var card=function(c,why){return '<a class="card" href="'+ROOT+'beans/'+esc(c.s)+'.html"><img class="pic" src="'+ROOT+'assets/pic/'+c.v+'.webp" width="560" height="560" alt="" loading="lazy"><span class="cb"><strong>'+esc(c.n)+'</strong><span class="sh">'+esc(c.b)+'</span><span class="mt">'+[GW[c.g],c.d?'デカフェ':'',esc(c.l)].filter(Boolean).join('・')+'</span>'+(why?'<span class="why">'+esc(why)+'</span>':'')+'<span class="mt">'+esc(c.y)+'</span></span></a>'};
  var ev=function(n,d){try{window.gtag&&gtag('event',n,d||{})}catch(e){}};
  var share=function(t,u){return 'https://twitter.com/intent/tweet?text='+encodeURIComponent(t+' #コーヒー豆図鑑')+'&url='+encodeURIComponent('https://coffeelibraryjapan.github.io/'+u)};

  /* いまのページをメニューで光らせる */
  var pg=(location.pathname.split('/').pop()||'index.html').replace('.html','');
  if(!/\/(beans|shops|guide|tools|knowledge)\//.test(location.pathname))$$('.tabs a[data-t="'+pg+'"]').forEach(function(a){a.setAttribute('aria-current','page')});
  document.addEventListener('click',function(e){var m=$('.menu[open]');if(m&&!m.contains(e.target))m.open=false});

  /* ===== スタンプ（端末に保存） ===== */
  var KEY='czStamps',mem={d:{},w:{}};
  var load=function(){try{var x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&typeof x==='object')return{d:x.d||{},w:x.w||{}}}catch(e){}return mem};
  var save=function(x){mem=x;try{localStorage.setItem(KEY,JSON.stringify(x));return true}catch(e){return false}};
  var toggle=function(s,k){var x=load();if(x[k][s])delete x[k][s];else{x[k][s]=Date.now();if(k==='d')delete x.w[s];ev(k==='d'?'stamp_drunk':'stamp_want',{bean:s})}save(x);return x};
  var nD=function(){return Object.keys(load().d).length};
  $$('[data-zn]').forEach(function(b){b.textContent=nD()});
  var st=$('.stamp');
  if(st){var sl=st.dataset.slug,pm=$('p',st);
    var paint=function(){var x=load();$$('button',st).forEach(function(b){b.setAttribute('aria-pressed',!!x[b.dataset.k][sl])})};
    paint();st.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var x=toggle(sl,b.dataset.k);paint();
      if(x.d[sl])pm.innerHTML='図鑑が'+nD()+'種類になりました。<a href="#reviews">感想を書く</a>　<a href="'+ROOT+'zukan.html">図鑑帳を見る</a>';
      else if(x.w[sl])pm.innerHTML='飲みたい豆に入れました。<a href="'+ROOT+'zukan.html">図鑑帳を見る</a>';
      else pm.textContent='記録を外しました。'});
  }

  /* ===== 図鑑帳 ===== */
  var zl=$('#zlist');
  if(zl){var mode='all',T=[[0,'これから始める人'],[1,'はじめの一杯'],[5,'豆のたまご'],[15,'カップの常連'],[30,'味の旅人'],[60,'豆の博士'],[120,'図鑑の番人'],[300,'図鑑の主'],[828,'完全制覇']];
    beans().then(function(L){
      var B=[];L.forEach(function(c){var g=B.filter(function(x){return x.b===c.b})[0];if(!g)B.push(g={b:c.b,L:[]});g.L.push(c)});
      var head=function(){var x=load(),n=L.filter(function(c){return x.d[c.s]}).length,i=0;T.forEach(function(t,k){if(n>=t[0])i=k});
        $('#zn').textContent=n;$('#zt').textContent=T[i][1];$('#zfill').style.height=Math.max(n?4:0,n/L.length*100)+'%';
        $('#znext').textContent=T[i+1]?'あと'+(T[i+1][0]-n)+'種類で「'+T[i+1][1]+'」':'すべての豆を飲みました。';return n};
      var cell=function(c,x){return '<li class="'+(x.d[c.s]?'on':'')+(x.w[c.s]?' want':'')+'"><button type="button" data-s="'+c.s+'" aria-pressed="'+!!x.d[c.s]+'" aria-label="'+esc(c.n)+'を飲んだ">'+bag(c)+'<small>'+pad(c.i)+'</small></button><a href="'+ROOT+'beans/'+c.s+'.html">'+esc(c.n)+'</a></li>'};
      var draw=function(){var x=load(),h=B.map(function(g,gi){var A=g.L.filter(function(c){return mode==='all'||x[mode][c.s]});if(!A.length)return '';var n=g.L.filter(function(c){return x.d[c.s]}).length;
          return '<details class="zg" data-g="'+gi+'"'+(mode!=='all'||n||gi===0?' open':'')+'><summary><strong>'+esc(g.b)+'</strong><span class="zp"><i style="width:'+(n/g.L.length*100)+'%"></i></span><em>'+n+' / '+g.L.length+'</em></summary><ul class="zc">'+A.map(function(c){return cell(c,x)}).join('')+'</ul></details>'}).join('');
        zl.innerHTML=h||'<p class="empty">'+(mode==='d'?'まだスタンプがありません。「すべて」から、飲んだことのある豆を押してみてください。':'まだありません。豆のページで「飲みたい」を押すと、ここに並びます。')+'</p>';head()};
      draw();
      zl.addEventListener('click',function(e){var b=e.target.closest('button[data-s]');if(!b)return;var x=toggle(b.dataset.s,'d'),li=b.parentNode,on=!!x.d[b.dataset.s];li.className=on?'on pop':'';b.setAttribute('aria-pressed',on);var d=b.closest('.zg'),g=B[+d.dataset.g],n=g.L.filter(function(c){return x.d[c.s]}).length;$('em',d).textContent=n+' / '+g.L.length;$('.zp i',d).style.width=(n/g.L.length*100)+'%';head()});
      $$('[data-z]').forEach(function(b){b.onclick=function(){mode=b.dataset.z;$$('[data-z]').forEach(function(y){y.setAttribute('aria-pressed',y===b)});draw()}});
      $('#zs').onclick=function(){var n=head(),a=document.createElement('a');a.href=share('コーヒー豆図鑑で'+n+'/'+L.length+'種類あつめました。称号は「'+$('#zt').textContent+'」','zukan.html');a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();ev('share',{method:'zukan'})};
    }).catch(function(){zl.innerHTML='<p class="empty">読み込めませんでした。電波のよいところで開き直してください。</p>'});
  }

  /* ===== さがす ===== */
  var norm=function(s){return String(s).normalize('NFKC').toLowerCase().replace(/[ぁ-ん]/g,function(c){return String.fromCharCode(c.charCodeAt(0)+96)})};
  var idx=function(c){return c._||(c._=norm([c.n,c.b,c.o,c.p,c.f,c.l,GW[c.g],c.d?'デカフェ カフェインレス':''].join(' ')))};
  /* 虫眼鏡：その場で検索 */
  $$('[data-search]').forEach(function(a){a.addEventListener('click',function(ev){
    if($('#fq')){ev.preventDefault();$('#fq').focus();$('#ff').scrollIntoView({block:'center'});return}
    ev.preventDefault();var o=$('#so');
    if(!o){o=document.createElement('div');o.id='so';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','コーヒー豆を検索');
      o.innerHTML='<div class="soin"><div class="sot"><form class="hs" action="'+ROOT+'sagasu.html" role="search"><input name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="豆・産地・お店の名前" aria-label="検索する言葉"><button>さがす</button></form><button type="button" class="sox">閉じる</button></div><div class="sow">'+['ケニア','エチオピア','深煎り','デカフェ','チョコ','スタバ','カルディ','ブルーマウンテン'].map(function(w){return '<button type="button">'+w+'</button>'}).join('')+'</div><div class="sor" role="status"></div></div>';
      document.body.append(o);var q=o.querySelector('input'),r=o.querySelector('.sor'),sg=o.querySelector('.sow');
      var shut=function(){o.hidden=true;document.documentElement.classList.remove('lock');a.focus()};
      var go=function(){var w=norm(q.value).split(/\s+/).filter(Boolean);sg.hidden=!!w.length;if(!w.length){r.innerHTML='';return}
        r.innerHTML='<p class="note">さがしています…</p>';
        beans().then(function(L){if(norm(q.value).split(/\s+/).filter(Boolean).join()!==w.join())return;var R=L.filter(function(c){var t=idx(c);return w.every(function(x){return t.indexOf(x)>=0})}),nm=function(c){return w.every(function(x){return norm(c.n).indexOf(x)>=0})?0:1};
          R.sort(function(x,y){return nm(x)-nm(y)||x.i-y.i});
          var sh={};L.forEach(function(c){if(w.every(function(x){return norm(c.b).indexOf(x)>=0}))sh[c.s.replace(/-\d+$/,'')]=c.b});
          r.innerHTML=Object.keys(sh).slice(0,3).map(function(k){return '<a class="soi shop" href="'+ROOT+'shops/'+k+'.html"><span><strong>'+esc(sh[k])+'</strong><small>お店のページを見る</small></span></a>'}).join('')+R.slice(0,8).map(function(c){return '<a class="soi" href="'+ROOT+'beans/'+esc(c.s)+'.html"><img src="'+ROOT+'assets/pic/'+c.v+'.webp" width="60" height="60" alt=""><span><strong>'+esc(c.n)+'</strong><small>'+esc(c.b)+'　'+GW[c.g]+'</small></span></a>'}).join('')+(R.length?'<a class="btn soall" href="'+ROOT+'sagasu.html?q='+encodeURIComponent(q.value.trim())+'">'+R.length+'種類をすべて見る</a>':'<p class="empty">「'+esc(q.value)+'」は見つかりませんでした。言葉を短くしてみてください。</p>');
        }).catch(function(){r.innerHTML='<p class="empty">読み込めませんでした。もう一度お試しください。</p>'})};
      q.addEventListener('input',go);sg.onclick=function(e2){var b=e2.target.closest('button');if(b){q.value=b.textContent;go()}};
      o.querySelector('.sox').onclick=shut;o.addEventListener('click',function(e2){if(e2.target===o)shut()});o.addEventListener('keydown',function(e2){if(e2.key==='Escape')shut()});beans()}
    o.hidden=false;document.documentElement.classList.add('lock');var m=$('details.menu');if(m)m.open=false;o.querySelector('input').focus()})});
  var fr=$('#fr');
  if(fr){var q=$('#fq'),fs=$('#fs'),fo=$('#fo'),fm=$('#fm'),fc=$('#fc'),N=20,F={};
    try{q.value=new URLSearchParams(location.search).get('q')||''}catch(e){}
    beans().then(function(L){L.forEach(idx);
      var go=function(keep){if(keep!==true)N=20;var w=norm(q.value).split(/\s+/).filter(Boolean),gs=[1,2,3].filter(function(g){return F['g'+g]});
        var R=L.filter(function(c){return w.every(function(x){return c._.indexOf(x)>=0})&&(!gs.length||gs.indexOf(c.g)>=0)&&(!F.d||c.d)&&(!fs.value||c.b===fs.value)}),o=fo.value;
        R.sort(o==='n'?function(a,b){return a.i-b.i}:o==='p'?function(a,b){return (a.q||1e9)-(b.q||1e9)}:function(a,b){return b[o]-a[o]||a.i-b.i});
        fc.textContent=R.length+'種類';fr.innerHTML=R.slice(0,N).map(function(c){return card(c)}).join('')||'<p class="empty">見つかりませんでした。言葉を短くするか、しぼり込みを外してみてください。</p>';fm.hidden=R.length<=N};
      [q,fs,fo].forEach(function(x){x.addEventListener('input',go)});fm.onclick=function(){N+=20;go(true)};$('#ff').addEventListener('submit',function(e){e.preventDefault();go();q.blur();try{history.replaceState(null,'',q.value?'?q='+encodeURIComponent(q.value):location.pathname)}catch(x){}fc.scrollIntoView({behavior:'smooth',block:'start'})});
      $$('[data-f]').forEach(function(b){b.setAttribute('aria-pressed',false);b.onclick=function(){F[b.dataset.f]=!F[b.dataset.f];b.setAttribute('aria-pressed',F[b.dataset.f]);go()}});go();
    }).catch(function(){fc.textContent='読み込めませんでした。ページを開き直してください。'});
  }

  /* ===== 診断 ===== */
  var QS=[
    {q:'コーヒー、いつ飲む？',a:[['朝の一杯に','am'],['仕事や勉強中','work'],['おやつと一緒に','snack'],['夜、のんびり','night']]},
    {q:'いつもの飲み方は？',a:[['ブラック','black'],['ミルクをたっぷり','milk'],['アイスで','ice'],['その日の気分','any']]},
    {q:'ひとつ選ぶなら？',a:[['ベリータルト','berry'],['ナッツクッキー','nut'],['ビターチョコ','choco'],['カステラ','cake']]},
    {q:'苦手なコーヒーは？',a:[['酸っぱい','sour'],['苦い','bitter'],['薄い','thin'],['とくにない','none']]},
    {q:'どこで買いたい？',a:[['スーパー・通販','ichiba'],['カフェチェーン','chain'],['専門店','senmon'],['どこでもいい','all']]}];
  var TY={
    fruit:['朝つみフルーツ派','果物のような明るい酸味と、花の香りが好きなタイプ。浅煎りをブラックで。',4.5,1.8,2.2,'f1'],
    balance:['ひだまりバランス派','酸味も苦味もほどよい、毎日飲める味が好きなタイプ。中煎りのブレンドが合います。',2.8,2.8,3,'m2'],
    nuts:['木の実まろやか派','角のない甘みと香ばしさが好きなタイプ。酸味の少ない中煎りから始めて。',1.8,2.9,3.2,'m2'],
    bitter:['たき火ビター派','どっしりした苦味とコクが好きなタイプ。深煎りをゆっくりどうぞ。',1.3,4.6,4.6,'b3'],
    milk:['ミルクなかよし派','ミルクに負けないコクがほしいタイプ。深煎りを濃いめに淹れて。',1.4,4.2,4.5,'b3'],
    ice:['きりっとアイス派','冷たくしてもぼやけない、後味のよい苦味が好きなタイプ。',1.7,4,3.6,'b3'],
    decaf:['夜ふかしデカフェ派','時間を気にせず飲みたいタイプ。カフェインを抜いた豆から選びました。',2,3.2,3.2,'d2'],
    trip:['きまぐれ冒険派','決まった味より、新しい出会いが好きなタイプ。個性の強い豆を選びました。',3.8,2.4,3,'f1']};
  var tb=function(k){return '<img class="bag xl" src="'+ROOT+'assets/pic/'+{fruit:'ethiopia-10',balance:'blend-20',nuts:'brazil-20',bitter:'indonesia-30',milk:'blend-32',ice:'colombia-30',decaf:'decaf-20',trip:'kenya-10'}[k]+'.webp" width="560" height="560" alt="">'};
  var typeOf=window.__czType=function(a){
    if(a[0]==='night'&&a[1]!=='ice')return 'decaf';
    if(a[1]==='milk')return 'milk';
    if(a[1]==='ice')return a[2]==='berry'&&a[3]!=='sour'?'fruit':'ice';
    if(a[2]==='berry'&&a[3]!=='sour')return a[1]==='any'&&a[3]==='none'?'trip':'fruit';
    if(a[2]==='choco'&&a[3]!=='bitter')return 'bitter';
    if(a[3]==='thin')return 'bitter';
    if(a[3]==='sour'||a[2]==='nut')return 'nuts';
    if(a[1]==='any'&&a[3]==='none')return 'trip';
    return 'balance'};
  var pick=window.__czPick=function(L,k,a){var t=TY[k],A=t[2],B=t[3],K=t[4];
    if(a[3]==='sour')A=Math.min(A,1.6);if(a[3]==='bitter')B=Math.min(B,2.2);if(a[3]==='thin')K=Math.max(K,4);
    var W=L.filter(function(c){return !!c.d===(k==='decaf')});
    var sc=function(c){return Math.hypot((c.A-A)*(a[3]==='sour'?1.6:1),(c.B-B)*(a[3]==='bitter'?1.6:1),c.K-K)+(k==='decaf'||a[3]==='bitter'?0:Math.abs(c.g-t[5][1])*.8)+(a[3]==='bitter'&&c.B>=4||a[3]==='sour'&&c.A>=4?4:0)+(c.l?.25:0)+(a[4]&&a[4]!=='all'&&c.t!==a[4]?3:0)};
    var hs=function(c){var h=7,z=a.join('')+c.s;for(var i=0;i<z.length;i++)h=(h*31+z.charCodeAt(i))%99991;return h};
    W=W.slice().sort(function(x,y){return sc(x)-sc(y)||hs(x)-hs(y)});
    var out=[];W.forEach(function(c){if(out.length<3&&!out.some(function(o){return o.b===c.b}))out.push(c)});W.forEach(function(c){if(out.length<3&&out.indexOf(c)<0)out.push(c)});return out};
  var why=function(c){var w=[];if(c.A>=4)w.push('明るい酸味');else if(c.A<=2)w.push('酸味ひかえめ');if(c.B>=4)w.push('しっかりした苦味');else if(c.B<=2)w.push('苦味ひかえめ');if(c.K>=4)w.push('豊かなコク');if(c.d)w.push('カフェインレス');return (w.slice(0,2).join('、')||'酸味と苦味がほどよい')+'の'+GW[c.g]};
  $$('[data-types]').forEach(function(b){b.innerHTML=Object.keys(TY).map(function(k){return '<div>'+tb(k)+'<strong>'+TY[k][0]+'</strong><p>'+TY[k][1]+'</p></div>'}).join('')});
  $$('[data-quiz]').forEach(function(bx){var a=[],moved=false;
    var ask=function(){var i=a.length,Q=QS[i];bx.innerHTML='<div class="qh"><span>質問 '+(i+1)+' / '+QS.length+'</span><span class="qp" aria-label="'+QS.length+'問中'+(i+1)+'問目">'+QS.map(function(_,k){return '<i class="'+(k<=i?'on':'')+'"></i>'}).join('')+'</span></div><p class="qq" tabindex="-1">'+Q.q+'</p><div class="qa">'+Q.a.map(function(x){return '<button type="button" data-v="'+x[1]+'">'+x[0]+'</button>'}).join('')+'</div>'+(i?'<button type="button" class="qb">ひとつ戻る</button>':'');if(moved)$('.qq',bx).focus({preventScroll:true})};
    var done=function(k,own){bx.innerHTML='<p class="note">選んでいます…</p>';beans().then(function(L){var R=pick(L,k,own?a:[]);
        bx.innerHTML='<div class="qr">'+tb(k)+'<div><span>'+(own?'あなたは':'このタイプは')+'</span><p class="qt" tabindex="-1">'+TY[k][0]+'</p></div></div><p class="qd">'+TY[k][1]+'</p><p class="qs">合う豆はこの3つ</p><div class="grid">'+R.map(function(c){return card(c,why(c))}).join('')+'</div><div class="buy">'+(own?'<a class="btn" data-sh href="'+share('コーヒー豆診断の結果は「'+TY[k][0]+'」でした','shindan.html#'+k)+'" target="_blank" rel="noopener">Xで結果をシェア</a>':'')+'<button type="button" class="btn ghost" data-re>'+(own?'もう一度':'自分も診断する')+'</button></div>';
        if(own){ev('shindan_done',{type:k});$('.qt',bx).focus({preventScroll:true});var r=bx.getBoundingClientRect();if(r.top<0||r.top>innerHeight*.5)bx.scrollIntoView({block:'start'})}
      }).catch(function(){bx.innerHTML='<p>豆のデータを読み込めませんでした。</p><button type="button" class="btn ghost" data-re>もう一度ためす</button>'})};
    bx.addEventListener('click',function(e){var b=e.target.closest('button,a[data-sh]');if(!b)return;moved=true;
      if(b.dataset.v){if(!a.length)ev('shindan_start');a.push(b.dataset.v);a.length<QS.length?ask():done(typeOf(a),true)}
      else if(b.className==='qb'){a.pop();ask()}else if('re' in b.dataset){a=[];ask()}else if('sh' in b.dataset)ev('share',{method:'shindan'})});
    var h=location.hash.slice(1);if(pg==='shindan'&&TY.hasOwnProperty(h))done(h,false);else ask()});

  /* 長い一覧は少しずつ出す */
  $$('main .grid').forEach(function(b){if(b.id||b.children.length<=36)return;var K=[].slice.call(b.children),n=24,m=document.createElement('button');m.type='button';m.className='btn moreb';
    var d=function(){K.forEach(function(x,i){x.style.display=i<n?'':'none'});m.textContent='あと'+(K.length-n)+'種類を見る';if(n>=K.length)m.remove()};b.after(m);m.onclick=function(){n=n+48;d()};d()});

  /* ホーム画面に追加 */
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(function(){});
  var ip=null;addEventListener('beforeinstallprompt',function(e){e.preventDefault();ip=e;var f=$('.foot .wrap');if(!f||$('.inst'))return;var b=document.createElement('button');b.type='button';b.className='btn inst';b.textContent='アプリとしてホーム画面に追加';b.onclick=function(){ip.prompt();b.remove();ev('install_prompt')};f.prepend(b)});
})();
/* 首都圏のお店さがし */
(function(){var ul=document.getElementById('al');if(!ul)return;var L=[].slice.call(ul.children),q=document.getElementById('aq');try{q.value=new URLSearchParams(location.search).get('q')||''}catch(e){}var c=document.getElementById('ac'),m=document.getElementById('am'),p='',f={ar:0,ah:0},lim=40,here=null;
function norm(s){return s.toLowerCase().replace(/駅$/,'').trim()}
function run(){var w=norm(q.value),n=0;L.forEach(function(x){var d=x.dataset,ok=(!p||d.p===p)&&(!w||d.q.indexOf(w)>=0)&&(!f.ar||d.r==='1')&&(!f.ah||d.h==='1');if(ok)n++;x.hidden=!ok||n>lim});c.textContent=n?n+'店'+(here?'（近い順）':''):'見つかりませんでした。駅名を短くするか、しぼり込みを外してみてください。';m.hidden=n<=lim}
function press(b,on){b.setAttribute('aria-pressed',on?'true':'false')}
q.addEventListener('input',function(){lim=40;run()});m.addEventListener('click',function(){lim+=80;run()});
document.querySelectorAll('#af [data-p]').forEach(function(b){b.addEventListener('click',function(){p=b.dataset.p;lim=40;document.querySelectorAll('#af [data-p]').forEach(function(z){press(z,z===b)});run()})});
['ar','ah'].forEach(function(i){var b=document.getElementById(i);b.addEventListener('click',function(){f[i]=f[i]?0:1;press(b,f[i]);lim=40;run()})});
var an=document.getElementById('an');an.addEventListener('click',function(){if(!navigator.geolocation){c.textContent='この端末では現在地が使えません。駅名で探してください。';return}c.textContent='現在地を調べています…';navigator.geolocation.getCurrentPosition(function(g){here=g.coords;var R=Math.PI/180;L.forEach(function(x){var a=(x.dataset.la-here.latitude)*111,b=(x.dataset.lo-here.longitude)*111*Math.cos(here.latitude*R);x._d=Math.sqrt(a*a+b*b);x.querySelector('em').textContent='ここから約'+(x._d<1?Math.round(x._d*100)*10+'m':x._d.toFixed(1)+'km')});L.sort(function(a,b){return a._d-b._d}).forEach(function(x){ul.appendChild(x)});press(an,true);lim=40;run()},function(){c.textContent='現在地が使えませんでした。位置情報を許可するか、駅名で探してください。'},{timeout:10000,maximumAge:300000})});
run()})();
