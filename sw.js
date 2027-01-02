const cacheName='mandalart-6c1b3bb3-0676-41e7-8cc3-be9c1579dc5b',assets=["index.html","app.webmanifest","lock.js","plan.json","icon-180.png","icon-192.png","icon-512.png"]
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(name=>new Request(new URL(name,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('mandalart-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})())
async function latestPlan(request){
 const cache=await caches.open(cacheName)
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),3500)
 try{
  const url=new URL(request.url)
  url.searchParams.set('fresh',Date.now())
  const res=await fetch(url,{cache:'no-store',signal:abort.signal})
  if(!res.ok)throw Error()
  const box=await res.clone().json()
  if(!box.iv||!box.data||!box.salt)throw Error()
  await cache.put('plan.json',res.clone()).catch(()=>{})
  return res
 }catch{
  return await cache.match('plan.json')||Response.error()
 }finally{clearTimeout(timer)}
}
self.onfetch=e=>{
 const base=self.registration.scope,url=new URL(e.request.url)
 if(!url.href.startsWith(base)||e.request.method!=='GET')return
 const name=url.pathname.slice(new URL(base).pathname.length)||'index.html'
 if(name==='plan.json')e.respondWith(latestPlan(e.request))
 else if(assets.includes(name))e.respondWith(caches.open(cacheName).then(c=>c.match(name)).then(r=>r||fetch(e.request)))
}
