/* Service worker: מאפשר לאתר לעבוד בלי אינטרנט.
   אסטרטגיה: קודם רשת (כדי לקבל תמיד את הגרסה העדכנית), ואם אין רשת – מהזיכרון.
   בהתקנה נשמרים מראש: מעטפת האתר וכל הקבצים המוצפנים שב-data/files.json (נוצר ע"י build.sh). */
const CACHE = "kh-cache";
const SHELL = ["./","index.html","app.js","stats-core.js","diagrams.js","styles.css","fonts/rubik-hebrew.woff2","fonts/rubik-latin.woff2","manifest.webmanifest","icon.svg","icon-180.png","icon-512.png"];

self.addEventListener("install", e=>{
  self.skipWaiting();
  e.waitUntil((async()=>{
    const c = await caches.open(CACHE);
    let data = [];
    try{ const r = await fetch("data/files.json", {cache:"reload"}); if(r.ok) data = await r.json(); }catch(err){}
    await Promise.all(SHELL.concat(data).map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})));
  })());
});
self.addEventListener("activate", e=>{ e.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", e=>{
  const req = e.request;
  if(req.method!=="GET" || new URL(req.url).origin!==location.origin) return;
  e.respondWith((async()=>{
    const cache = await caches.open(CACHE);
    try{
      const net = await Promise.race([ fetch(req), new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),4000)) ]);
      if(net && net.ok) cache.put(req, net.clone());
      return net;
    }catch(err){
      const hit = await cache.match(req, {ignoreSearch:true});
      if(hit) return hit;
      if(req.mode==="navigate"){ const idx = (await cache.match("index.html")) || (await cache.match("./")); if(idx) return idx; }
      return Response.error();
    }
  })());
});
