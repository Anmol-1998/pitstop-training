/* Offline support. The newest version from the network is always tried first; the saved copy is only a fallback. */
const NAME="pitstop-1";
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(NAME).then(async c=>{
  const page=await fetch("./",{cache:"no-cache"});await c.put("./",page.clone());
  const files=[...(await page.text()).matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
  await Promise.all([...files,"icon.png","manifest.webmanifest","content/kit/seed_data.py","content/kit/check.py","content/kit/check_code.py"].map(f=>c.add(f).catch(()=>{})));
}).catch(()=>{}))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(NAME).then(x=>x.put(e.request,c)).catch(()=>{})}return r}).catch(async()=>(await caches.match(e.request,{ignoreSearch:true}))||(e.request.mode==="navigate"?caches.match("./"):Response.error())))});
