const cacheName='mandalart-e8008b0f-7566-4dbc-a89f-dc3e3788ff38',assets=["index.html","app.webmanifest","lock.js","plan.json","icon-180.png","icon-192.png","icon-512.png"]
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(name=>new Request(new URL(name,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('mandalart-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})())
self.onfetch=e=>{
 const base=self.registration.scope,url=new URL(e.request.url)
 if(!url.href.startsWith(base)||e.request.method!=='GET')return
 const name=url.pathname.slice(new URL(base).pathname.length)||'index.html'
 if(assets.includes(name))e.respondWith(caches.open(cacheName).then(c=>c.match(name)).then(r=>r||fetch(e.request)))
}
