const cacheName='mandalart-3e2d3231-a0f1-4b3e-8170-cb941f881849',assets=["index.html","app.webmanifest","lock.js","plan.json","icon-180.png","icon-192.png","icon-512.png"]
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
