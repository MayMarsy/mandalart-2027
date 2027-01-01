const cacheName='mandalart-f3311049-de03-491b-8b19-6f364915098e',assets=["index.html","app.webmanifest","lock.js","plan.json","icon-180.png","icon-192.png","icon-512.png"]
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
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
