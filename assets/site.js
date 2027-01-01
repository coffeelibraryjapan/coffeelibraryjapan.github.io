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
  var GW={1:'浅煎り',2:'中煎り',3:'中深煎り',4:'深煎り',5:'極深煎り'},P=null;
  var beans=function(){return P||(P=fetch(ROOT+'assets/beans.json?v='+((me&&me.src.split('v=')[1])||'')).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(e){P=null;throw e}))};
  var cls=function(c){return 'r'+c.g+' t'+(c.d?'d':c.A>=4?'f':c.B>=4?'b':'m')};
  var bag=function(c){return '<img class="bag" src="'+ROOT+'assets/pic/'+c.v+'.webp" width="560" height="560" alt="" loading="lazy">'};
  var pad=function(n){return ('00'+n).slice(-3)};
  var card=function(c,why){return '<a class="card" href="'+ROOT+'beans/'+esc(c.s)+'.html"><img class="pic" src="'+ROOT+'assets/pic/'+c.v+'.webp" width="560" height="560" alt="" loading="lazy"><span class="cb"><strong>'+esc(c.n)+'</strong><span class="sh">'+esc(c.b)+'</span><span class="mt">'+[GW[c.w],c.d?'デカフェ':'',esc(c.l)].filter(Boolean).join('・')+'</span>'+(why?'<span class="why">'+esc(why)+'</span>':'')+'<span class="mt">'+esc(c.y)+'</span></span></a>'};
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
  /* 自分で消したスタンプは覚えておき、投稿からの自動スタンプで戻さない */
  var jget=function(k,f){try{return JSON.parse(localStorage.getItem(k)||'null')||f}catch(e){return f}},jset=function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
  var SLG=/^[a-z]+-\d{3}$/;
  var auto=function(A){var x=load(),no=jget('czUn',{}),n=0;A.forEach(function(s){if(SLG.test(s)&&!x.d[s]&&!no[s]){x.d[s]=Date.now();delete x.w[s];n++}});if(n)save(x);return n};
  auto(Object.keys(jget('czStar',{})).concat(Object.keys(jget('czPoint',{}))));
  window.czStamp=function(s){var no=jget('czUn',{});delete no[s];jset('czUn',no);if(auto([s]))document.dispatchEvent(new Event('czstamp'))};
  var toggle=function(s,k){var x=load();if(k==='d'){var no=jget('czUn',{});if(x.d[s])no[s]=1;else delete no[s];jset('czUn',no)}if(x[k][s])delete x[k][s];else{x[k][s]=Date.now();if(k==='d')delete x.w[s];ev(k==='d'?'stamp_drunk':'stamp_want',{bean:s})}save(x);return x};
  var nD=function(){return Object.keys(load().d).length};
  $$('[data-zn]').forEach(function(b){b.textContent=nD()+(jget('czMine',{}).E||[]).length});
  var st=$('.stamp');
  if(st){var sl=st.dataset.slug,pm=$('p',st);
    var paint=function(){var x=load();$$('button',st).forEach(function(b){b.setAttribute('aria-pressed',!!x[b.dataset.k][sl])})};
    paint();document.addEventListener('czstamp',paint);st.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var x=toggle(sl,b.dataset.k);paint();
      if(x.d[sl])pm.innerHTML='図鑑が'+nD()+'種類になりました。<a href="#reviews">感想を書く</a>　<a href="'+ROOT+'zukan.html">図鑑帳を見る</a>';
      else if(x.w[sl])pm.innerHTML='飲みたい豆に入れました。<a href="'+ROOT+'zukan.html">図鑑帳を見る</a>';
      else pm.textContent='記録を外しました。'});
  }

  /* ===== 図鑑帳 ===== */
  var zl=$('#zlist');
  if(zl){var mode='all',T=[[0,'これから始める人'],[1,'はじめの一杯'],[5,'豆のたまご'],[15,'カップの常連'],[30,'味の旅人'],[60,'豆の博士'],[120,'図鑑の番人'],[300,'図鑑の主'],[835,'完全制覇']];
    beans().then(function(L){
      var B=[];L.forEach(function(c){var g=B.filter(function(x){return x.b===c.b})[0];if(!g)B.push(g={b:c.b,L:[]});g.L.push(c)});
      /* 投稿した豆（M.E＝図鑑にない豆、M.P＝自分で撮った写真） */
      var M=jget('czMine',{}),okp=function(p){return typeof p==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p)};M.E=M.E||[];M.P=M.P||{};
      var mine=function(){if(!M.E.length)return '';return '<details class="zg zmine" open><summary><strong>自分で登録した豆</strong><span></span><em>'+M.E.length+'種類</em></summary><ul class="zc">'+M.E.map(function(c){return '<li class="on"><a class="zph" href="'+ROOT+'community.html#b-'+esc(c.id)+'">'+(okp(c.p)?'<img class="bag real" src="'+c.p+'" alt="">':'<span class="bag nop"></span>')+esc(c.n)+'</a></li>'}).join('')+'</ul></details>'};
      var head=function(){var x=load(),q=L.filter(function(c){return x.d[c.s]}).length,n=q+M.E.length,i=0;T.forEach(function(t,k){if(n>=t[0])i=k});
        $('#zn').textContent=q;var ze=$('#zextra');ze.hidden=!M.E.length;ze.textContent='＋ 自分で登録した豆 '+M.E.length+'種類';$('#zt').textContent=T[i][1];$('#zfill').style.height=Math.max(n?4:0,n/L.length*100)+'%';
        $('#znext').textContent=T[i+1]?'あと'+(T[i+1][0]-n)+'種類で「'+T[i+1][1]+'」':'すべての豆を飲みました。';return q};
      var cell=function(c,x){return '<li class="'+(x.d[c.s]?'on':'')+(x.w[c.s]?' want':'')+'"><button type="button" data-s="'+c.s+'" aria-pressed="'+!!x.d[c.s]+'" aria-label="'+esc(c.n)+'を飲んだ">'+(okp(M.P[c.s])?'<img class="bag real" src="'+M.P[c.s]+'" alt="">':bag(c))+'<small>'+pad(c.i)+'</small></button><a href="'+ROOT+'beans/'+c.s+'.html">'+esc(c.n)+'</a></li>'};
      var draw=function(){var x=load(),has=function(g){return g.L.some(function(c){return x.d[c.s]})?0:1},h=(mode==='w'?'':mine())+B.map(function(g,gi){return [g,gi]}).sort(function(a,b){return has(a[0])-has(b[0])||a[1]-b[1]}).map(function(y){var g=y[0],gi=y[1];var A=g.L.filter(function(c){return mode==='all'||x[mode][c.s]});if(!A.length)return '';var n=g.L.filter(function(c){return x.d[c.s]}).length;
          return '<details class="zg" data-g="'+gi+'"'+(mode!=='all'||n||gi===0?' open':'')+'><summary><strong>'+esc(g.b)+'</strong><span class="zp"><i style="width:'+(n/g.L.length*100)+'%"></i></span><em>'+n+' / '+g.L.length+'</em></summary><ul class="zc">'+A.map(function(c){return cell(c,x)}).join('')+'</ul></details>'}).join('');
        zl.innerHTML=h||'<p class="empty">'+(mode==='d'?'まだスタンプがありません。「すべて」から、飲んだことのある豆を押してみてください。':'まだありません。豆のページで「飲みたい」を押すと、ここに並びます。')+'</p>';head()};
      draw();
      /* 自分の投稿を読みにいって、飲んだ印をつける */
      (function(){var C=window.FB||{},me=localStorage.getItem('czUid')||'',zs=$('#zsync');if(!C.projectId||!/^[A-Za-z0-9]{16,32}$/.test(me)){zs.textContent='';return}
        var V=function(v){return !v?'':'integerValue' in v?+v.integerValue:v.arrayValue?(v.arrayValue.values||[]).map(V):v.stringValue||''};
        var ask=function(c,f,h){return fetch('https://firestore.googleapis.com/v1/projects/'+C.projectId+'/databases/(default)/documents:runQuery?key='+encodeURIComponent(C.apiKey||''),{method:'POST',headers:h||{},body:JSON.stringify({structuredQuery:{from:[{collectionId:c}],select:{fields:f.map(function(x){return{fieldPath:x}})},where:f.ids?{fieldFilter:{field:{fieldPath:'__name__'},op:'IN',value:{arrayValue:{values:f.ids.map(function(i){return{referenceValue:'projects/'+C.projectId+'/databases/(default)/documents/covers/'+i}})}}}}:{fieldFilter:{field:{fieldPath:'uid'},op:'EQUAL',value:{stringValue:me}}},limit:300}})}).then(function(r){if(!r.ok){if(!h&&window.czTok)return window.czTok().then(function(t){return ask(c,f,{'X-Firebase-AppCheck':t})});throw new Error(r.status)}return r.json()}).then(function(J){return J.filter?J.filter(function(d){return d.document||d._id}).map(function(d){if(d._id)return d;var o={_id:d.document.name.split('/').pop()},F=d.document.fields||{};for(var k in F)o[k]=V(F[k]);return o}):[]})};
        var mini=function(p){return new Promise(function(ok){var i=new Image();i.onerror=function(){ok('')};i.onload=function(){var s=Math.min(i.naturalWidth,i.naturalHeight),c=document.createElement('canvas');c.width=c.height=Math.min(220,s);c.getContext('2d').drawImage(i,(i.naturalWidth-s)/2,(i.naturalHeight-s)/2,s,s,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.72))};i.src=p})};
        Promise.all([ask('beans',['shop','name','match','photos']),ask('reviews',['bean'])]).then(function(r){
          var S=[],E=[],P={},W=[];r[1].forEach(function(x){if(SLG.test(x.bean))S.push(x.bean)});
          r[0].forEach(function(c){var p=(c.photos||[]).filter(okp)[0];if(SLG.test(c.match||'')){S.push(c.match);if(p)W.push(mini(p).then(function(d){P[c.match]=d}));return}
            if(!c.name||E.some(function(y){return y.n===c.name&&y.b===c.shop}))return;var y={id:c._id,n:c.name,b:c.shop,p:''};E.push(y);if(p)W.push(mini(p).then(function(d){y.p=d}))});
          auto(S);M.E=E;draw();var d=Object.keys(load().d).filter(function(s){return SLG.test(s)}).slice(0,30),f=['thumb'];f.ids=d;
          return Promise.all(W.concat(d.length?ask('covers',f).then(function(A){return Promise.all(A.filter(function(a){return okp(a.thumb)}).map(function(a){return mini(a.thumb).then(function(t){P[a._id]=t})}))}).catch(function(){}):[])).then(function(){M.P=P;jset('czMine',{E:M.E,P:P});draw();zs.textContent='投稿した豆と点数をつけた豆は、自動で「飲んだ」になります。'})
        }).catch(function(){zs.textContent='投稿した豆を読み込めませんでした。電波のよいところで開き直してください。'})})();
      zl.addEventListener('click',function(e){var b=e.target.closest('button[data-s]');if(!b)return;var x=toggle(b.dataset.s,'d'),li=b.parentNode,on=!!x.d[b.dataset.s];li.className=on?'on pop':'';b.setAttribute('aria-pressed',on);var d=b.closest('.zg'),g=B[+d.dataset.g],n=g.L.filter(function(c){return x.d[c.s]}).length;$('em',d).textContent=n+' / '+g.L.length;$('.zp i',d).style.width=(n/g.L.length*100)+'%';head()});
      $$('[data-z]').forEach(function(b){b.onclick=function(){mode=b.dataset.z;$$('[data-z]').forEach(function(y){y.setAttribute('aria-pressed',y===b)});draw()}});
      $('#zs').onclick=function(){var n=head(),a=document.createElement('a');a.href=share('コーヒー豆図鑑で'+n+'/'+L.length+'種類あつめました。称号は「'+$('#zt').textContent+'」','zukan.html');a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();ev('share',{method:'zukan'})};
    }).catch(function(){zl.innerHTML='<p class="empty">読み込めませんでした。電波のよいところで開き直してください。</p>'});
  }

  /* ===== さがす ===== */
  /* ===== 検索：読み方・言いかえ・打ち間違いに強くする ===== */
  var AL={starbucks:'スターバックス スタバ starbucks スタバックス',tullys:'タリーズ tullys tully\'s',doutor:'ドトール doutor',bluebottle:'ブルーボトル bluebottle ブルボ',verve:'ヴァーヴ バーブ verve ヴァーブ',ogawa:'小川珈琲 おがわ ogawa',woodberry:'ウッドベリー woodberry',onibus:'オニバス onibus オニブス',kaldi:'カルディ kaldi カルデイ',sarutahiko:'猿田彦珈琲 さるたひこ sarutahiko',maruyama:'丸山珈琲 まるやま maruyama',lightup:'ライトアップ lightup',glitch:'グリッチ glitch',leaves:'リーブス リーヴス leaves',kurasu:'クラス kurasu',muji:'無印良品 むじるしりょうひん むじるし 無印 muji',seijoishii:'成城石井 せいじょういしい seijoishii',keycoffee:'キーコーヒー keycoffee',ucc:'ucc 上島珈琲 うえしま ゆーしーしー',katocoffee:'加藤珈琲店 かとう honu ほぬ kato',yanaka:'やなか珈琲 谷中 yanaka',sawai:'澤井珈琲 さわい 沢井 sawai',saza:'サザコーヒー saza',tonya:'珈琲問屋 とんや 問屋 tonya freshroaster フレッシュロースター',horiguchi:'堀口珈琲 ほりぐち horiguchi',nanbanya:'南蛮屋 なんばんや nanbanya',coffeeroastsai:'サイ coffeeroastsai コーヒーローストサイ',koroan:'香炉庵 こうろあん koroan',twentyseven:'27 トゥエンティセブン にじゅうなな twentyseven',kagurazaka:'神楽坂珈琲焙煎所 かぐらざか kagurazaka',philocoffea:'フィロコフィア philocoffea',kimameya:'生豆屋 きまめや kimameya',redpoison:'レッドポイズン redpoison',obscura:'オブスキュラ obscura',passage:'パッセージ passage',nanocoffee:'ナノコーヒー nanocoffee',fuglen:'フグレン fuglen',singleo:'シングルオー singleo',lush:'ラッシュ lush',february:'フェブラリー february',kototoya:'こととや 事と屋 kototoya'};
  var YM=[['中深煎','ちゅうふかいり'],['極深煎','ごくふかいり'],['深煎','ふかいり'],['中煎','ちゅういり'],['浅煎','あさいり'],['酸味','さんみ'],['苦味','にがみ'],['甘','あまい'],['紅茶','こうちゃ'],['柑橘','かんきつ'],['黒糖','こくとう'],['有機','ゆうき オーガニック'],['洋梨','ようなし'],['白桃','はくとう もも'],['黄桃','おうとう もも'],['台湾','たいわん'],['雲南','うんなん ちゅうごく'],['生豆','なままめ'],['昭和','しょうわ'],['京都','きょうと'],['農園','のうえん'],['果実','かじつ フルーツ'],['花','はな フローラル'],['香','かおり'],['濃厚','のうこう'],['定番','ていばん'],['将軍','しょうぐん'],['赤ワイン','あかわいん'],['緑茶','りょくちゃ'],['茜','あかね'],['冬','ふゆ'],['東ティモール','ひがしティモール'],['カカオ','チョコ'],['タンザニア','キリマンジャロ'],['カフェインレス','デカフェ']];
  var key=function(s){return String(s).normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,function(c){return String.fromCharCode(c.charCodeAt(0)+96)})
    .replace(/ヴァ/g,'バ').replace(/ヴィ/g,'ビ').replace(/ヴェ/g,'ベ').replace(/ヴォ/g,'ボ').replace(/ヴ/g,'ブ').replace(/ヂ/g,'ジ').replace(/ヅ/g,'ズ').replace(/ディ/g,'デ').replace(/グァテ|ガテ/g,'グアテ')
    .replace(/珈琲|coffee|コオヒイ/g,'コーヒー').replace(/roaster[sy]*/g,'ロースター').replace(/沢/g,'澤').replace(/炒/g,'煎')
    .replace(/[ァィゥェォャュョッヮ]/g,function(c){return 'アイウエオヤユヨツワ'['ァィゥェォャュョッヮ'.indexOf(c)]}).replace(/[ー\-‐–—―~・&.,'’"“”()\[\]「」『』／\/#＋+!！?？\s]/g,'')};
  var slugS=function(c){return c.s.replace(/-\d+$/,'')};
  var idx=function(c){if(c._)return c._;var t=[c.n,c.b,c.o,c.p,c.f,c.l,GW[c.w],c.d?'デカフェ カフェインレス ディカフェ':'',c.v.replace(/-.*/,'')].join(' ');YM.forEach(function(y){if(t.indexOf(y[0])>=0)t+=' '+y[1]});
    c.k=key(c.n);return c._='|'+(t+' '+(AL[slugS(c)]||'')).split(/\s+/).map(key).concat([c.k,key(c.o),key(c.b)]).filter(Boolean).join('|')+'|'};
  var GEN=/^(コヒ|コヒマメ|マメ|ロスタ|カフエ|オミセ|店)$/,TAIL=/(コヒロスタ|コヒマメ|コヒ店|コヒ|ロスタ|ノマメ|マメ|店|ショツプ|カフエ)$/;
  /* 1語を、その語・語尾を取った語・2つに分けた語、の順でためす */
  var has=function(t,w){if(t.indexOf(w)>=0)return true;var x=w.replace(TAIL,'');if(x!==w&&x.length>1&&t.indexOf(x)>=0)return true;for(var i=2;i<=w.length-2;i++){var y=w.slice(i);if(t.indexOf(w.slice(0,i))>=0&&(t.indexOf(y)>=0||(y[0]==='ノ'&&y.length>2&&t.indexOf(y.slice(1))>=0)))return true}return false};
  var words=function(s){var a=String(s).split(/[\s　]+/).map(key).filter(Boolean),b=a.filter(function(w){return !GEN.test(w)});return b.length?b:[]};
  var shopHit=function(L,x){var y=x.replace(TAIL,'')||x;return L.filter(function(c){return [c.b].concat((AL[slugS(c)]||'').split(/\s+/)).some(function(a){a=key(a);return a.length>1&&(a===x||a===y||a.replace(TAIL,'')===y)})})};
  var hit=function(L,w){var r=w.slice();for(var n=0;n<w.length;n++){var S=shopHit(L,w[n]);if(S.length){L=S;r.splice(r.indexOf(w[n]),1)}}w=r;if(!w.length)return L.slice();var a=w.map(function(x){return [x,x.replace(TAIL,'')]});var st=L.filter(function(c){var t=idx(c);return a.every(function(p){return t.indexOf(p[0])>=0||(p[1].length>1&&t.indexOf(p[1])>=0)})});return st.length?st:L.filter(function(c){var t=idx(c);return w.every(function(x){return has(t,x)})})};
  var VOC=null,voc=function(L){if(VOC)return VOC;var m={},add=function(l,k,n,al){if(!l||key(l).length<2)return;var o=m[l]||(m[l]={l:l,k:k,n:0,a:[]});o.n+=n;[l].concat(al||[]).forEach(function(x){x=key(x);if(x.length>1&&o.a.indexOf(x)<0)o.a.push(x)})};
    L.forEach(function(c){add(c.b,'お店',3,(AL[slugS(c)]||'').split(' '));String(c.o).replace(/グァテ/g,'グアテ').replace(/（.*?）|ほか|中心|他|記載なし|ブレンド.*/g,'').split(/[・\s]+/).forEach(function(o){if(!/県|州|島$/.test(o))add(o,'産地',2)});add(c.n,'豆',1)});
    [['浅煎り','あさいり'],['中煎り','ちゅういり'],['中深煎り','ちゅうふかいり'],['深煎り','ふかいり'],['極深煎り','ごくふかいり'],['デカフェ','カフェインレス'],['チョコ','ちょこれーと'],['ナッツ',''],['キャラメル',''],['ベリー',''],['柑橘','かんきつ'],['フローラル','はなのかおり'],['紅茶','こうちゃ'],['オーガニック','ゆうき'],['ゲイシャ',''],['モカ',''],['マンデリン',''],['キリマンジャロ',''],['ブルーマウンテン','ぶるまん'],['エスプレッソ',''],['アイスコーヒー','水出し みずだし'],['ナチュラル',''],['ウォッシュド','']].forEach(function(x){add(x[0],'味・種類',30,x[1].split(' '))});
    return VOC=Object.keys(m).map(function(x){return m[x]})};
  var suggest=function(L,s){var sn={},bn=0;var w=key(s);if(w.length<1||GEN.test(w))return [];var x=w.replace(TAIL,'')||w,rk={'お店':0,'産地':1,'味・種類':1,'豆':2};return voc(L).map(function(o){var b=9;o.a.forEach(function(a){var p=a.indexOf(w)===0?0:(x.length>1&&a.indexOf(x)===0)||(a.length>2&&w.indexOf(a)===0)?1:w.length>1&&a.indexOf(w)>0?2:9;if(p<b)b=p});return [b,o]}).filter(function(p){return p[0]<9&&!(p[1].k==='豆'&&key(p[1].l)===w)}).sort(function(p,q){return p[0]-q[0]||rk[p[1].k]-rk[q[1].k]||q[1].n-p[1].n||p[1].l.length-q[1].l.length}).filter(function(p){var k=key(p[1].l),n=p[1].k==='豆';if(sn[k]||(n&&++bn>3))return false;return sn[k]=1}).slice(0,6).map(function(p){return p[1]})};
  var soft=function(s){return s.normalize('NFD').replace(/[\u3099\u309a]/g,'').replace(/ヅ/g,'ツ').replace(/ヂ/g,'チ')};
  var dist=function(a,b){var p=[],i,k;for(i=0;i<=b.length;i++)p[i]=i;for(i=1;i<=a.length;i++){var d=p[0];p[0]=i;for(k=1;k<=b.length;k++){var t=p[k];p[k]=Math.min(p[k]+1,p[k-1]+1,d+(a[i-1]===b[k-1]?0:1));d=t}}return p[b.length]};
  /* 見つからないとき、いちばん近い言葉をさがす */
  var near=function(L,s){var w=words(s).join('');if(w.length<3)return null;var c=[w,w.replace(TAIL,'')].filter(function(x){return x.length>2}).map(soft),B=null,bs=.36;voc(L).forEach(function(o){o.a.forEach(function(a){a=soft(a);c.forEach(function(x){if(Math.abs(a.length-x.length)>3)return;var r=dist(x,a)/Math.max(x.length,a.length)+(o.k==='豆'?.05:0);if(r<bs){bs=r;B=o}})})});return B?B.l:null};
  /* 検索をまとめて行う。→ {R:豆, fix:言いかえた言葉, sh:お店} */
  var find=function(L,s){L.forEach(idx);var w=words(s),R=w.length?hit(L,w):(key(s)?L.slice():[]),fix='';if(w.length&&!R.length){fix=near(L,s)||'';if(fix){w=words(fix);R=hit(L,w)}}
    var sh=[],seen={};if(w.length)L.forEach(function(c){var k=slugS(c);if(seen[k])return;var a='|'+[c.b].concat((AL[k]||'').split(/\s+/)).map(key).join('|');if(w.some(function(x){var y=x.replace(TAIL,'');return y.length>1&&a.indexOf('|'+y)>=0})){seen[k]=1;sh.push([k,c.b])}});
    var sc=function(c){return w.every(function(x){return c.k.indexOf(x)>=0})?0:1};R=R.map(function(c){return [sc(c),c.i,c]}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1]}).map(function(a){return a[2]});return {R:R,fix:fix,sh:sh.slice(0,3)}};
  var shopRow=function(sh){return sh.map(function(k){return '<a class="soi shop" href="'+ROOT+'shops/'+k[0]+'.html"><span><strong>'+esc(k[1])+'</strong><small>お店のページを見る</small></span></a>'}).join('')};
  var areaRow=function(s){return '<a class="soi shop" href="'+ROOT+'area.html?q='+encodeURIComponent(s)+'"><span><strong>「'+esc(s)+'」を近くのお店からさがす</strong><small>東京・神奈川・埼玉・千葉のお店</small></span></a>'};
  window.__czFind={key:key,has:has,words:words,AL:AL};
  /* 入力中の候補 */
  var sugBox=function(q,after,pick){var b=document.createElement('div');b.className='sug';b.hidden=true;b.setAttribute('aria-label','候補');after.after(b);
    var draw=function(){var s=q.value;if(!s.trim()){b.hidden=true;return}beans().then(function(L){if(q.value!==s)return;var S=suggest(L,s);b.innerHTML=S.map(function(o){return '<button type="button" data-w="'+esc(o.l)+'">'+esc(o.l)+'<small>'+o.k+'</small></button>'}).join('');b.hidden=!S.length}).catch(function(){})};
    q.addEventListener('input',draw);b.addEventListener('click',function(e){var x=e.target.closest('button');if(x){q.value=x.dataset.w;b.hidden=true;pick(x.dataset.w)}});return b};
  $$('.top-s').forEach(function(f){sugBox(f.q,f,function(){f.submit()})});
  /* 虫眼鏡：その場で検索 */
  $$('[data-search]').forEach(function(a){a.addEventListener('click',function(ev){
    if($('#fq')){ev.preventDefault();$('#fq').focus();$('#ff').scrollIntoView({block:'center'});return}
    ev.preventDefault();var o=$('#so');
    if(!o){o=document.createElement('div');o.id='so';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','コーヒー豆を検索');
      o.innerHTML='<div class="soin"><div class="sot"><form class="hs" action="'+ROOT+'sagasu.html" role="search"><input name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="豆・産地・お店の名前" aria-label="検索する言葉"><button>さがす</button></form><button type="button" class="sox">閉じる</button></div><div class="sow">'+['ケニア','エチオピア','深煎り','デカフェ','チョコ','STARBUCKS','KALDI','ブルーマウンテン'].map(function(w){return '<button type="button">'+w+'</button>'}).join('')+'</div><div class="sor" role="status"></div></div>';
      document.body.append(o);var q=o.querySelector('input'),r=o.querySelector('.sor'),sg=o.querySelector('.sow');
      var shut=function(){o.hidden=true;document.documentElement.classList.remove('lock');a.focus()};
      var go=function(){var s=q.value;sg.hidden=!!s.trim();if(!s.trim()){r.innerHTML='';return}
        beans().then(function(L){if(q.value!==s)return;var F=find(L,s),R=F.R;
          r.innerHTML=(F.fix?'<p class="fix">「'+esc(F.fix)+'」でさがした結果です</p>':'')+shopRow(F.sh)+R.slice(0,8).map(function(c){return '<a class="soi" href="'+ROOT+'beans/'+esc(c.s)+'.html"><img src="'+ROOT+'assets/pic/'+c.v+'.webp" width="60" height="60" alt=""><span><strong>'+esc(c.n)+'</strong><small>'+esc(c.b)+'　'+GW[c.w]+'</small></span></a>'}).join('')+(R.length?'<a class="btn soall" href="'+ROOT+'sagasu.html?q='+encodeURIComponent(F.fix||s.trim())+'">'+R.length+'種類をすべて見る</a>':'<p class="empty">「'+esc(s)+'」の豆は見つかりませんでした。</p>'+areaRow(s.trim()));
        }).catch(function(){r.innerHTML='<p class="empty">読み込めませんでした。もう一度お試しください。</p>'})};
      sugBox(q,o.querySelector('.sot'),go);
      q.addEventListener('input',go);sg.onclick=function(e2){var b=e2.target.closest('button');if(b){q.value=b.textContent;go()}};
      o.querySelector('.sox').onclick=shut;o.addEventListener('click',function(e2){if(e2.target===o)shut()});o.addEventListener('keydown',function(e2){if(e2.key==='Escape')shut()});beans()}
    o.hidden=false;document.documentElement.classList.add('lock');var m=$('details.menu');if(m)m.open=false;o.querySelector('input').focus()})});
  var fr=$('#fr');
  if(fr){var q=$('#fq'),fs=$('#fs'),fo=$('#fo'),fm=$('#fm'),fc=$('#fc'),N=20,F={};
    try{q.value=new URLSearchParams(location.search).get('q')||''}catch(e){}
    beans().then(function(L){var fx=document.createElement('div');fc.before(fx);sugBox(q,$('#ff'),function(){go()});
      var go=function(keep){if(keep!==true)N=20;var s=q.value.trim(),X=s?find(L,s):{R:L.slice(),fix:'',sh:[]},gs=[1,2,3,4,5].filter(function(g){return F['g'+g]});fx.innerHTML=(X.fix?'<p class="fix">「'+esc(X.fix)+'」でさがした結果です</p>':'')+shopRow(X.sh)+(s&&!X.R.length?areaRow(s):'');
        var R=X.R.filter(function(c){return (!gs.length||gs.indexOf(c.w)>=0)&&(!F.d||c.d)&&(!fs.value||c.b===fs.value)}),o=fo.value;
        if(o==='r'){var Z=window.czRate||{};R.sort(function(a,b){return ((Z[b.s]||{}).w||0)-((Z[a.s]||{}).w||0)||a.i-b.i})}else if(o!=='n')R.sort(o==='p'?function(a,b){return (a.q||1e9)-(b.q||1e9)}:function(a,b){return b[o]-a[o]||a.i-b.i});
        fc.textContent=R.length+'種類';fr.innerHTML=R.slice(0,N).map(function(c){return card(c)}).join('')||'<p class="empty">見つかりませんでした。言葉を短くするか、しぼり込みを外してみてください。</p>';fm.hidden=R.length<=N};
      [q,fs,fo].forEach(function(x){x.addEventListener('input',go)});fm.onclick=function(){N+=20;go(true)};$('#ff').addEventListener('submit',function(e){e.preventDefault();go();q.blur();var sb=$('#ff').nextElementSibling;if(sb&&sb.className==='sug')sb.hidden=true;try{history.replaceState(null,'',q.value?'?q='+encodeURIComponent(q.value):location.pathname)}catch(x){}fc.scrollIntoView({behavior:'smooth',block:'start'})});
      $$('[data-f]').forEach(function(b){b.setAttribute('aria-pressed',false);b.onclick=function(){F[b.dataset.f]=!F[b.dataset.f];b.setAttribute('aria-pressed',F[b.dataset.f]);go()}});go();
    }).catch(function(){fc.textContent='読み込めませんでした。ページを開き直してください。'});
  }

  /* お店ページ：焙煎・種類でしぼる */
  var sg=$('#sg'),sgG='0',sgN=24,sgB=null,sgDraw=function(){var n=0,all=0;$$('.card',sg).forEach(function(c){var ok=sgG==='0'||c.dataset.g===sgG;if(ok)all++;c.hidden=!ok||++n>sgN});if(sgB){sgB.hidden=all<=sgN;sgB.textContent='あと'+(all-sgN)+'種類を見る'}};
  if(sg&&sg.children.length>30){sgB=document.createElement('button');sgB.type='button';sgB.className='btn moreb';sg.after(sgB);sgB.onclick=function(){sgN=9999;sgDraw()};sgDraw()}
  $$('.gf').forEach(function(f){f.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;$$('button',f).forEach(function(x){x.setAttribute('aria-pressed',x===b)});
    if(b.dataset.g!=null){sgG=b.dataset.g;if(sgN<9999)sgN=24;if(!sgB)sgN=9999;sgDraw()}
    else $$('.sgrp').forEach(function(s){s.hidden=!!b.dataset.t&&s.dataset.t!==b.dataset.t})})});

  /* ===== 飲んだ人が入れた酸味・苦味・コク（図鑑の目安より優先する） ===== */
  var LV=['とても控えめ','控えめ','ほどよい','しっかり','とても強い'],FC=window.FB||{},FU='https://firestore.googleapis.com/v1/projects/'+FC.projectId+'/databases/(default)/documents',FK='?key='+encodeURIComponent(FC.apiKey||'');
  var fv=function(v){return !v?'':'integerValue' in v?+v.integerValue:v.timestampValue?Date.parse(v.timestampValue):v.arrayValue?(v.arrayValue.values||[]).map(fv):v.stringValue||''};
  var fdoc=function(d){var o={_id:d.name.split('/').pop()},F=d.fields||{};for(var k in F)o[k]=fv(F[k]);return o};
  var fget=function(u,o,h){if(!FC.projectId)return Promise.reject(new Error('no'));o=o||{};o.headers=h||{};return fetch(FU+u,o).then(function(r){if(r.ok)return r.json();if(!h&&r.status!==404&&window.czTok)return window.czTok().then(function(t){return fget(u,o,{'X-Firebase-AppCheck':t})});throw new Error(r.status)})};
  var flist=function(c,f,n){return fget(':runQuery'+FK,{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:c}],select:{fields:f.map(function(x){return{fieldPath:x}})},orderBy:[{field:{fieldPath:'at'},direction:'DESCENDING'}],limit:n}})}).then(function(J){return J.filter(function(d){return d.document}).map(function(d){return fdoc(d.document)})})};
  var postP,posts=function(){if(!postP){postP=flist('beans',['shop','name','match','roast','origin','flavor','price','A','B','K','uid','at'],1000);postP.catch(function(){postP=null})}return postP};
  var taste=function(){return posts().then(function(J){var T={},U={};J.forEach(function(x){var m=x.match;if(!m||!SLG.test(m))return;
      var v={},ok=0;['A','B','K'].forEach(function(k){if(x[k]>=1&&x[k]<=5){v[k]=x[k];ok=1}});if(!ok)return;
      if(x.uid){if(U[m+x.uid])return;U[m+x.uid]=1}/* 同じ人は新しいほうだけ */
      var t=T[m]||(T[m]={n:0,A:[],B:[],K:[]});t.n++;for(var k in v)t[k].push(v[k])});
      for(var m in T)['A','B','K'].forEach(function(k){var a=T[m][k];T[m][k]=a.length?a.reduce(function(x,y){return x+y},0)/a.length:0});return T})};
  /* 点数と、みんなが足した値段 */
  var marks=function(){return flist('reviews',['bean','stars','text','uid','at'],2000).then(function(A){var Z={},U={},Y={};A.forEach(function(r){if(!r.bean||!(r.stars>=1&&r.stars<=5))return;if(/^p-/.test(r.bean)){var b=r.bean.slice(2);if(!Y[b])Y[b]=r.text.replace(/^【値段】/,'');return}
      if(r.uid){if(U[r.bean+r.uid])return;U[r.bean+r.uid]=1}var m=/^(?:【|（10点中)(10|[1-9])点/.exec(r.text||''),o=Z[r.bean]||(Z[r.bean]={n:0,s:0});o.n++;o.s+=m?+m[1]:r.stars*2});for(var k in Z)Z[k].w=(Z[k].s+21)/(Z[k].n+3);return{Z:Z,Y:Y}})};
  var per=function(s){var t=String(s||'').normalize('NFKC').replace(/,/g,''),y=/(\d{2,6})\s*円/.exec(t),g=/(\d+)\s*g/i.exec(t);return y&&g&&+g[1]>=10?Math.round(y[1]/g[1]*100):0};
  /* 図鑑にない豆のうち、点数がついた豆も診断の候補にする */
  var extra=function(J,L,M){var S={};return J.filter(function(x){return !x.match&&x.name&&M.Z['u-'+x._id]&&x.A&&x.B&&x.K}).filter(function(x){var k=x.shop+x.name;if(S[k])return false;S[k]=1;return true}).map(function(x){
      var h=L.filter(function(c){return c.b.toLowerCase()===String(x.shop).toLowerCase()})[0],m=/^【(中深煎り|極深煎り)】/.exec(x.flavor||''),p=M.Y[x._id]||x.price||'',de=/デカフェ|カフェインレス|decaf/i.test(x.name+x.flavor);
      return{s:'u-'+x._id,x:x._id,n:x.name,b:x.shop,t:h?h.t:'senmon',u:h?h.u:0,w:m?(m[1]==='中深煎り'?3:5):({1:1,2:2,3:4})[x.roast]||0,d:de?1:0,l:'',p:'',f:String(x.flavor||'').replace(/^【.*?】/,''),y:per(p)?p:'',q:per(p),A:x.A,B:x.B,K:x.K,i:9999}})};
  var tb=$('[data-taste]');
  if(tb)taste().then(function(T){var t=T[tb.dataset.taste];if(!t)return;var old=[];
    $$('.bar',tb).forEach(function(b,i){var k='ABK'.charAt(i),em=$('em',b);old.push($('span',b).textContent+' '+em.textContent);if(!t[k])return;$('b',b).style.width=t[k]*20+'%';em.textContent=LV[Math.round(t[k])-1]});
    $('.tsrc',tb).textContent='飲んだ人'+t.n+'人の評価です。';var r=$('.tref',tb);r.hidden=false;r.textContent='お店の説明から出した目安：'+old.join('、')}).catch(function(){});

  /* ===== 診断 =====
     ①条件（お店の種類・予算・カフェイン）で先にしぼる ②残った豆を、酸味・苦味・コク・お店の風味の説明で近い順に並べる */
  var QS=[
    {k:'kind',q:'何を大事にして選びたい？',a:[['コスパ','安くておいしい、毎日用の豆','cospa'],['スペシャルティ','産地や農園にこだわった専門店の豆','special'],['買いやすさ','スーパーやカフェチェーンの豆','handy'],['味が合えば何でも','','any']]},
    {k:'yen',q:'100gあたり、いくらまで？',a:[['700円まで','','700'],['1,000円まで','','1000'],['1,500円まで','','1500'],['気にしない','','0']]},
    {k:'drink',q:'どうやって飲む？',a:[['ブラック','','black'],['ミルクを入れる','','milk'],['アイス','','ice'],['いろいろ','','any']]},
    {k:'acid',q:'コーヒーの酸味は？',a:[['好き','果物のようなさわやかさ','like'],['少しなら好き','','some'],['苦手','酸っぱいのはいや','no'],['よく分からない','','any']]},
    {k:'body',q:'苦味と濃さは？',a:[['苦くて濃い','','strong'],['ほどほど','','mid'],['軽くてすっきり','','light'],['よく分からない','','any']]},
    {k:'note',q:'どんな香りが好き？',a:[['果物や花','','fruit'],['ナッツやチョコ','','nut'],['キャラメルや黒糖','香ばしくて甘い','sweet'],['おまかせ','','any']]},
    {k:'caf',q:'カフェインは？',a:[['ふつうでいい','','on'],['カフェインレスがいい','夜に飲むなど','off']]}];
  var KW={fruit:/ベリー|柑橘|オレンジ|レモン|ライム|グレープフルーツ|シトラス|ピーチ|白桃|黄桃|アプリコット|りんご|リンゴ|アップル|チェリー|ぶどう|グレープ|マスカット|トロピカル|マンゴー|パイン|洋梨|和梨|ライチ|プラム|カシス|みかん|果実|果物|フルーツ|フルーティ|フローラル|ジャスミン|紅茶|ベルガモット|花/,
    nut:/ナッツ|アーモンド|くるみ|カシュー|ピーカン|チョコ|ココア|カカオ/,sweet:/カラメル|キャラメル|黒糖|ブラウンシュガー|メープル|はちみつ|蜂蜜|ハチミツ|ハニー|香ばし|トースト/};
  var yen=function(n){return String(n).replace(/\B(?=(\d{3})+$)/g,',')};
  /* 条件に合うか。値段が分からない豆は、予算かコスパを選んだときは出さない */
  var fits=function(c,a){if(!!c.d!==(a.caf==='off'))return false;
    if(a.kind==='special'&&!c.u)return false;if(a.kind==='handy'&&c.t!=='chain'&&c.t!=='ichiba')return false;
    if((+a.yen||a.kind==='cospa')&&!c.q)return false;if(+a.yen&&c.q>+a.yen)return false;
    if(a.acid==='no'&&c.A>=4)return false;if(a.acid==='like'&&c.A<=2)return false;
    if(a.body==='light'&&c.B>=4)return false;if(a.body==='strong'&&c.B<=2)return false;return true};
  var dist=function(c,a){var d=0,A={like:4.5,some:3,no:1.5}[a.acid],B={strong:4.5,mid:3,light:1.5}[a.body],K={strong:4.5,mid:3,light:2}[a.body];
    d+=A?Math.abs(c.A-A):Math.abs(c.A-3)*.25;d+=B?Math.abs(c.B-B)+Math.abs(c.K-K)*.6:(Math.abs(c.B-3)+Math.abs(c.K-3))*.25;
    if(a.drink==='milk')d+=Math.max(0,4-c.K)*.8+Math.max(0,3-c.B)*.6;
    if(a.drink==='ice'&&a.note!=='fruit'&&a.acid!=='like')d+=Math.max(0,3-c.w)*.7;
    if(KW[a.note])d+=KW[a.note].test(c.f)?0:1.6;
    if(a.kind==='cospa')d+=c.q/500;
    if(a.kind==='special')d+=/記載なし/.test(c.p)?.4:0;
    if(c.l)d+=.3;return d};
  var pick=window.__czPick=function(L,a,Z){Z=Z||{};var W=L.filter(function(c){return fits(c,a)}),hit=W.length,loose='';
    if(W.length<3&&+a.yen){var b={};for(var k in a)b[k]=a[k];b.yen='0';var M=L.filter(function(c){return fits(c,b)&&W.indexOf(c)<0}).sort(function(x,y){return (x.q||1e9)-(y.q||1e9)}).slice(0,3-W.length);if(M.length){W=W.concat(M);loose='予算に合う豆が少なかったので、予算を超えるか、値段が分からない豆も入れました。'}}
    if(W.length<3){var b2={caf:a.caf,acid:a.acid,body:'any',yen:a.yen,kind:a.kind,drink:a.drink,note:a.note},M2=L.filter(function(c){return fits(c,b2)&&W.indexOf(c)<0}).sort(function(x,y){return dist(x,a)-dist(y,a)}).slice(0,3-W.length);if(M2.length){W=W.concat(M2);loose+='味の条件を少し広げました。'}}
    if(W.length<3){var b3={caf:a.caf,acid:a.acid,body:'any',yen:'0',kind:'any',drink:a.drink,note:a.note},M3=L.filter(function(c){return fits(c,b3)&&W.indexOf(c)<0}).sort(function(x,y){return dist(x,a)-dist(y,a)}).slice(0,3-W.length);if(M3.length){W=W.concat(M3);loose+='お店の種類も広げました。'}}
    if(!loose)W=W.slice().sort(function(x,y){return dist(x,a)-dist(y,a)||(x.q||1e9)-(y.q||1e9)||x.i-y.i});
    /* 同じお店ばかりにならないよう、1店ずつ順番に */
    var out=[],n={};if(loose)out=W;else for(var r=0;out.length<W.length&&out.length<30;r++)W.forEach(function(c){if(out.length<30&&out.indexOf(c)<0&&(n[c.b]||0)<=r&&(r||out.length<3||dist(c,a)<dist(W[0],a)+3)){n[c.b]=(n[c.b]||0)+1;out.push(c)}});
    /* 条件に合う豆のうち、飲んだ人の点数が6点以上のものを先に出す。味が大きく離れた豆は上げない */
    var F=W.slice(0,hit),bd=F.length?Math.min.apply(null,F.map(function(c){return dist(c,a)})):0,top=F.filter(function(c){var z=Z[c.s];return z&&z.s/z.n>=6&&dist(c,a)<=bd+3.5}).sort(function(x,y){return (dist(x,a)-Z[x.s].w*.5)-(dist(y,a)-Z[y.s].w*.5)});
    out=top.concat(out.filter(function(c){var z=Z[c.s];return top.indexOf(c)<0&&!(z&&z.s/z.n<6)}));
    return {L:out,hit:hit,loose:loose,top:top.length}};
  var why=function(c,a){var w=[],m=KW[a.note]&&KW[a.note].exec(c.f);
    if(c.q)w.push('100gあたり約'+yen(c.q)+'円');else w.push(c.x?'値段はまだ登録なし':'値段は公式ページで確認');
    if(a.acid==='no'&&c.A<=2)w.push('酸味ひかえめ');if(a.acid==='like'&&c.A>=4)w.push('明るい酸味');if(a.acid==='some'&&c.A===3)w.push('酸味ほどよい');
    if(a.body==='strong'&&c.B>=4)w.push('しっかり苦い');if(a.body==='light'&&c.B<=2)w.push('苦味ひかえめ');if(a.body==='mid'&&c.B===3)w.push('苦味ほどよい');
    if(a.drink==='milk'&&c.K>=4)w.push('ミルクに負けないコク');if(m)w.push('説明に「'+m[0]+'」');return w.join('、')};
  var title=function(a){var A={like:'さわやかな酸味の',some:'酸味はほどほどの',no:'酸味ひかえめの'}[a.acid]||'',B={strong:'苦くて濃い',mid:'苦味ほどほどの',light:'軽くてすっきりした'}[a.body]||'',N={fruit:'果物や花の香りの',nut:'ナッツやチョコの香りの',sweet:'甘く香ばしい'}[a.note]||'';
    return ((A&&B?A.replace(/の$/,'で、')+B:A||B||N)||{cospa:'コスパのいい',special:'スペシャルティの',handy:'買いやすい'}[a.kind]||'クセのない')+(a.caf==='off'?'カフェインレス':'豆')};
  /* 診断の結果カード。点数を出し、投稿された写真があれば入れかえる */
  var qcard=function(c,w,z){var h=c.x?'<a class="card" href="'+ROOT+'community.html#b-'+esc(c.x)+'"><span class="pic nop"></span><span class="cb"><strong>'+esc(c.n)+'</strong><span class="sh">'+esc(c.b)+'</span><span class="mt">'+[GW[c.w],'みんなの投稿'].filter(Boolean).join('・')+'</span><span class="why">'+esc(w)+'</span></span></a>':card(c,w);
    if(z)h=h.replace('<a class="card"','<a class="card" data-rt="1" data-ph="'+esc(c.s)+'"').replace('</strong>','</strong><span class="crt"><b>★'+(z.s/z.n).toFixed(1)+'</b><span>/10（'+z.n+'件）</span></span>');return h};
  var photos=function(bx){$$('[data-ph]',bx).forEach(function(a){var s=a.dataset.ph,u=/^u-/.test(s);a.removeAttribute('data-ph');fget('/'+(u?'beans/'+s.slice(2):'covers/'+s)+FK+'&mask.fieldPaths='+(u?'photos':'thumb')).then(function(d){var o=fdoc(d),p=u?(o.photos||[])[0]:o.thumb,im=$('.pic',a);if(!im||!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p||''))return;var n=document.createElement('img');n.className='th';n.src=p;n.alt=$('strong',a).textContent+'の写真';im.replaceWith(n)}).catch(function(){})})};
  $$('[data-quiz]').forEach(function(bx){var a=[],moved=false;
    var ans=function(){var o={};QS.forEach(function(q,i){o[q.k]=a[i]});return o};
    var ask=function(){var i=a.length,Q=QS[i];bx.innerHTML='<div class="qh"><span>質問 '+(i+1)+' / '+QS.length+'</span><span class="qp" aria-label="'+QS.length+'問中'+(i+1)+'問目">'+QS.map(function(_,k){return '<i class="'+(k<=i?'on':'')+'"></i>'}).join('')+'</span></div><p class="qq" tabindex="-1">'+Q.q+'</p><div class="qa">'+Q.a.map(function(x){return '<button type="button" data-v="'+x[2]+'">'+x[0]+(x[1]?'<small>'+x[1]+'</small>':'')+'</button>'}).join('')+'</div>'+(i?'<button type="button" class="qb">ひとつ戻る</button>':'');if(moved)$('.qq',bx).focus({preventScroll:true})};
    var done=function(){var o=ans();bx.innerHTML='<p class="note">選んでいます…</p>';var soon=function(p,f){return Promise.race([p.catch(function(){return f}),new Promise(function(ok){setTimeout(function(){ok(f)},5000)})])};
      Promise.all([beans(),soon(taste(),{}),soon(posts(),[]),soon(marks(),{Z:{},Y:{}})]).then(function(z){var T=z[1],M=z[3],L0=z[0],L=L0.map(function(c){var t=T[c.s];if(!t)return c;var d={};for(var k in c)d[k]=c[k];['A','B','K'].forEach(function(k){if(t[k])d[k]=Math.round(t[k])});return d}).concat(extra(z[2],L0,M));
        var R=pick(L,o,M.Z),t=title(o),sh=3,tags=QS.map(function(q,i){var x=q.a.filter(function(y){return y[2]===a[i]})[0];return /^(any|0|on)$/.test(a[i])?'':x[0].replace(/^苦手$/,'酸味は苦手').replace(/^好き$/,'酸味が好き').replace(/^少しなら好き$/,'酸味は少しなら')}).filter(Boolean);
        var items=function(f,n){return R.L.slice(f,n).map(function(c){return qcard(c,why(c,o),M.Z[c.s])}).join('')};
        bx.innerHTML='<p class="qs">あなたに合うのは</p><p class="qt" tabindex="-1">'+t+'</p>'+(tags.length?'<p class="qtag">'+tags.map(function(x){return '<span>'+x+'</span>'}).join('')+'</p>':'')+'<p class="qd">'+(R.hit?L.length+'種類のうち、条件に合う豆は'+R.hit+'種類。'+(R.top?'飲んだ人の評価がある豆を先に、そのあとは味が近い順です。':'その中から、味が近い順です。'):'条件がぴったり合う豆は見つかりませんでした。')+(R.loose?R.loose:'')+'</p><div class="grid">'+items(0,3)+'</div><div class="buy">'+(R.L.length>3?'<button type="button" class="btn ghost" data-more>ほかの候補も見る</button>':'')+'<a class="btn" data-sh href="'+share('コーヒー豆診断の結果は「'+t+'」でした','shindan.html')+'" target="_blank" rel="noopener">Xで結果をシェア</a><button type="button" class="btn ghost" data-re>もう一度</button></div>';
        var mb=$('[data-more]',bx);if(mb)mb.onclick=function(e){e.stopPropagation();$('.grid',bx).insertAdjacentHTML('beforeend',items(sh,sh+6));sh+=6;photos(bx);if(sh>=R.L.length)mb.remove()};
        photos(bx);ev('shindan_done',{type:o.kind});$('.qt',bx).focus({preventScroll:true});var r=bx.getBoundingClientRect();if(r.top<0||r.top>innerHeight*.5)bx.scrollIntoView({block:'start'})
      }).catch(function(){bx.innerHTML='<p>豆のデータを読み込めませんでした。</p><button type="button" class="btn ghost" data-re>もう一度ためす</button>'})};
    bx.addEventListener('click',function(e){var b=e.target.closest('button,a[data-sh]');if(!b)return;moved=true;
      if('v' in b.dataset){if(!a.length)ev('shindan_start');a.push(b.dataset.v);a.length<QS.length?ask():done()}
      else if(b.className==='qb'){a.pop();ask()}else if('re' in b.dataset){a=[];ask()}else if('sh' in b.dataset)ev('share',{method:'shindan'})});
    ask()});

  /* 長い一覧は少しずつ出す */
  $$('main .grid').forEach(function(b){if(b.id||b.children.length<=36)return;var K=[].slice.call(b.children),n=24,m=document.createElement('button');m.type='button';m.className='btn moreb';
    var d=function(){K.forEach(function(x,i){x.style.display=i<n?'':'none'});m.textContent='あと'+(K.length-n)+'種類を見る';if(n>=K.length)m.remove()};b.after(m);m.onclick=function(){n=n+48;d()};d()});

  /* ホーム画面に追加 */
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(function(){});
  var isApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,ua=navigator.userAgent,ip=null,ap=$('#appbox');
  if(isApp)document.documentElement.classList.add('isapp');
  var appDraw=function(st){if(!ap)return;$$('[data-st]',ap).forEach(function(x){x.hidden=x.dataset.st!==st})};
  if(ap){appDraw(isApp?'done':/iPhone|iPad/.test(ua)?'ios':/Android/.test(ua)?(/Chrome\//.test(ua)&&!/MiuiBrowser|SamsungBrowser|YaBrowser|OPR\/|EdgA|; wv\)|Line\//.test(ua)?'chrome':'other'):'pc')}
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();ip=e;appDraw('ready')});
  addEventListener('appinstalled',function(){ip=null;appDraw('done');ev('app_installed')});
  $$('[data-install]').forEach(function(b){b.onclick=function(){if(ip){ip.prompt();ev('install_prompt')}}});
  /* アプリに戻ってきたとき、新しい写真や口コミを読み直す（入力中はしない） */
  var gone=0,busy=function(){var a=document.activeElement;return ($('#so')&&!$('#so').hidden)||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))||$$('main textarea,main input[type=text],main input:not([type])').some(function(x){return x.value&&x.value!==x.defaultValue})||$$('input[type=file]').some(function(x){return x.files&&x.files.length})};
  document.addEventListener('visibilitychange',function(){if(document.hidden){gone=Date.now();return}if(gone&&Date.now()-gone>60000&&!busy()&&navigator.onLine)location.reload()});
})();
/* 首都圏のお店さがし */
(function(){var ul=document.getElementById('al');if(!ul)return;var L=[].slice.call(ul.children),q=document.getElementById('aq');try{q.value=new URLSearchParams(location.search).get('q')||''}catch(e){}var c=document.getElementById('ac'),m=document.getElementById('am'),p='',f={ar:0,ah:0},lim=40,here=null;
var Z=window.__czFind;L.forEach(function(x){var a=x.querySelector('a[href*="shops/"]'),m=a&&a.getAttribute('href').match(/shops\/([a-z0-9]+)/);x._t='|'+(x.dataset.q+' '+x.dataset.y+' '+(m&&Z.AL[m[1]]||'')).split(/\s+/).map(Z.key).join('|')+'|'+Z.key(x.dataset.q)});
function run(){var w=Z.words(String(q.value).replace(/駅(?=\s|　|$)/g,' ')),n=0;L.forEach(function(x){var d=x.dataset,ok=(!p||d.p===p)&&w.every(function(z){return Z.has(x._t,z)})&&(!f.ar||d.r==='1')&&(!f.ah||d.h==='1');if(ok)n++;x.hidden=!ok||n>lim});c.textContent=n?n+'店'+(here?'（近い順）':''):'見つかりませんでした。駅名を短くするか、しぼり込みを外してみてください。';m.hidden=n<=lim}
function press(b,on){b.setAttribute('aria-pressed',on?'true':'false')}
q.addEventListener('input',function(){lim=40;run()});m.addEventListener('click',function(){lim+=80;run()});
document.querySelectorAll('#af [data-p]').forEach(function(b){b.addEventListener('click',function(){p=b.dataset.p;lim=40;document.querySelectorAll('#af [data-p]').forEach(function(z){press(z,z===b)});run()})});
['ar','ah'].forEach(function(i){var b=document.getElementById(i);b.addEventListener('click',function(){f[i]=f[i]?0:1;press(b,f[i]);lim=40;run()})});
var an=document.getElementById('an');an.addEventListener('click',function(){if(!navigator.geolocation){c.textContent='この端末では現在地が使えません。駅名で探してください。';return}c.textContent='現在地を調べています…';navigator.geolocation.getCurrentPosition(function(g){here=g.coords;var R=Math.PI/180;L.forEach(function(x){var a=(x.dataset.la-here.latitude)*111,b=(x.dataset.lo-here.longitude)*111*Math.cos(here.latitude*R);x._d=Math.sqrt(a*a+b*b);x.querySelector('em').textContent='ここから約'+(x._d<1?Math.round(x._d*100)*10+'m':x._d.toFixed(1)+'km')});L.sort(function(a,b){return a._d-b._d}).forEach(function(x){ul.appendChild(x)});press(an,true);lim=40;run()},function(){c.textContent='現在地が使えませんでした。位置情報を許可するか、駅名で探してください。'},{timeout:10000,maximumAge:300000})});
run()})();

