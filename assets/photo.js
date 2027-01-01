/* 写真つきの豆。Firebaseの部品を待たずに直接読む（部品が読めないブラウザでも写真を出すため） */
(function(){
var g=document.querySelector('[data-photo] .grid'),C=window.FB||{};if(!g||!window.fetch||!window.Promise)return;
var sec=document.querySelector('[data-photo]'),KEY='czPhoto2',me=document.querySelector('script[src*="photo.js"]'),R=(me?me.getAttribute('src'):'assets/photo.js').replace(/assets\/photo\.js.*/,''),last='',why=[];
var GW={1:'浅煎り',2:'中煎り',3:'中深煎り',4:'深煎り',5:'極深煎り'};
function el(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x)n.textContent=x;return n}
function pic(p){return typeof p==='string'&&/^data:image\/jpeg;base64,/.test(p)}
function put(L){while(g.firstChild)g.removeChild(g.firstChild);L.forEach(function(x){g.appendChild(x)})}
function draw(G){var s=JSON.stringify(G.map(function(x){return [x.k,x.a,x.c,x.n]}));if(s===last&&g.querySelector('.card'))return;last=s;
 put(G.map(function(x){var a=el('a','card'),i=el('img','th'),b=el('span','cb');a.href=R+x.u;a.setAttribute('data-rt','1');i.src=x.img;i.alt=x.n+'の写真';b.appendChild(el('strong','',x.n));
 if(x.c){var s=el('span','crt');s.appendChild(el('b','','★'+x.a));s.appendChild(el('span','','/10（'+x.c+'件）'));b.appendChild(s)}
 b.appendChild(el('span','sh',x.b));if(x.r)b.appendChild(el('span','mt',x.r));a.appendChild(i);a.appendChild(b);return a}))}
function val(v){if(!v)return '';if('stringValue' in v)return v.stringValue;if('integerValue' in v)return +v.integerValue;if('doubleValue' in v)return v.doubleValue;if('timestampValue' in v)return Date.parse(v.timestampValue)/1000;if(v.arrayValue)return (v.arrayValue.values||[]).map(val);return ''}
function once(c,f,n){var q={from:[{collectionId:c}],orderBy:[{field:{fieldPath:'at'},direction:'DESCENDING'}],limit:n};if(f)q.select={fields:f.map(function(x){return {fieldPath:x}})};
 return Promise.race([fetch('https://firestore.googleapis.com/v1/projects/'+C.projectId+'/databases/(default)/documents:runQuery?key='+encodeURIComponent(C.apiKey||''),{method:'POST',body:JSON.stringify({structuredQuery:q})}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}),new Promise(function(_,ng){setTimeout(function(){ng(new Error('時間切れ'))},20000)})]).then(function(J){return J.filter(function(d){return d.document}).map(function(d){var o={id:d.document.name.split('/').pop()},F=d.document.fields||{};for(var k in F)o[k]=val(F[k]);return o})})}
function get(c,f,n,t){return once(c,f,n).catch(function(e){if(t>1||/^4/.test(e.message)){why.push(c+':'+e.message);throw e}return new Promise(function(ok){setTimeout(ok,1500)}).then(function(){return get(c,f,n,(t||0)+1)})})}
function fail(){if(g.querySelector('.card'))return;var b=el('button','btn','もう一度読み込む');b.type='button';b.onclick=function(){location.reload()};put([el('p','note','写真を読み込めませんでした。通信の状態を確認してください。'+(why.length?'（'+why.join(' ')+'）':'')),b])}
var O=[];try{O=JSON.parse(localStorage.getItem(KEY)||'[]')||[]}catch(e){}
O=O.filter(function(x){return x&&pic(x.img)&&/^(beans|community)[\w\/.#-]+$/.test(x.u)});if(O.length)draw(O);
var B=null,V=null,Z={},L=[];
function list(){var I=[];(V||[]).forEach(function(d){var c=L.filter(function(x){return x.s===d.id})[0];if(c&&pic(d.thumb))I.push({k:c.s,u:'beans/'+c.s+'.html',img:d.thumb,n:c.n,b:c.b,r:GW[c.w]||'',t:d.at||0})});
 (B||[]).forEach(function(c){var f=(c.photos||[]).filter(pic)[0]||(pic(c.photo)?c.photo:''),m=/^【(中深煎り|極深煎り)】/.exec(c.flavor||'');if(f&&!c.match&&c.name)I.push({k:'u-'+c.id,u:'community.html#b-'+c.id,img:f,n:c.name,b:c.shop||'',r:m?m[1]:({1:GW[1],2:GW[2],3:GW[4]})[c.roast]||'',t:c.at||0})});
 /* 点の低い豆は出さない。点の高い順、同じなら新しい順 */
 return I.filter(function(x){var o=Z[x.k];return !o||o.s/o.n>=6}).sort(function(a,b){return w(b.k)-w(a.k)||b.t-a.t}).slice(0,8).map(function(x){var o=Z[x.k];x.a=o?(o.s/o.n).toFixed(1):'';x.c=o?o.n:0;return x})}
function w(k){var o=Z[k];return o?(o.s+21)/(o.n+3):7}
function up(all){var G=list();if(G.length&&(all||!O.length))draw(G);return G}
/* 仮の袋のままのカードを、投稿された写真に替える */
function bags(){(V||[]).forEach(function(d){if(!pic(d.thumb))return;[].forEach.call(document.querySelectorAll('a.card[href*="beans/'+d.id+'.html"]'),function(a){var p=a.querySelector('.pic');if(!p||a.querySelector('.th'))return;var i=el('img','th');i.src=d.thumb;i.alt=((a.querySelector('strong')||{}).textContent||'')+'のパッケージ写真';p.parentNode.replaceChild(i,p)})})}
function small(d){return new Promise(function(ok){var i=new Image();i.onerror=function(){ok(d)};i.onload=function(){var k=Math.min(1,360/Math.min(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=i.naturalWidth*k;c.height=i.naturalHeight*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.7))};i.src=d})}
var rv=get('reviews',['bean','stars','text','uid'],2000).then(function(A){var U={};A.forEach(function(r){if(!(r.stars>=1&&r.stars<=5)||!r.bean||/^p-/.test(r.bean))return;if(r.uid){if(U[r.bean+r.uid])return;U[r.bean+r.uid]=1}var m=/^(?:【|（10点中)(10|[1-9])点/.exec(r.text||'');r.stars=m?+m[1]:r.stars*2;var o=Z[r.bean]||(Z[r.bean]={n:0,s:0});o.n++;o.s+=r.stars})}).catch(function(){});
var cv=Promise.all([get('covers',null,24),fetch(R+'assets/beans.json').then(function(r){return r.json()})]).then(function(x){L=x[1];V=x[0];bags();up();if(window.MutationObserver){var t=0;new MutationObserver(function(){if(!t)t=setTimeout(function(){t=0;bags()},60)}).observe(document.body,{childList:true,subtree:true})}return true}).catch(function(e){if(!why.length)why.push(''+e.message);return false});
var bn=get('beans',['shop','name','roast','flavor','photos','match','at'],40).then(function(x){B=x;up();return true}).catch(function(){return false});
/* ugc.js は、ここがだめだったときだけ自分で読みにいく */
window.czPhotoP=Promise.all([cv,bn,Promise.race([rv,new Promise(function(ok){setTimeout(ok,6000)})])]).then(function(r){var G=up(true);if(!r[0]||!r[1]){setTimeout(fail,30000);return false}
 if(!G.length){sec.hidden=true;return true}
 rv.then(function(){up(true)});
 setTimeout(function(){Promise.all(list().map(function(x){return small(x.img).then(function(d){var y={};for(var k in x)y[k]=x[k];y.img=d;return y})})).then(function(S){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}})},3000);return true});
})();
