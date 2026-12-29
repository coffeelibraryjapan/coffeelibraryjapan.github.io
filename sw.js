// いつも最新を取りに行き、電波がないときだけ保存した分を見せる
const N='mame-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok&&!u.search.includes('q=')){const c=r.clone();e.waitUntil(caches.open(N).then(x=>x.put(u.origin+u.pathname,c)))}return r}).catch(()=>caches.match(u.origin+u.pathname).then(r=>r||caches.match(u.origin+'/index.html')).then(r=>r||Response.error())))});
