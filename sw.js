const APP='gcp-app-v2', TILES='gcp-tiles-v2';
const FILES=['./','index.html','style.css','app.js','manifest.json','icon.svg','fonts/vazir.woff2','lib/leaflet.js','lib/leaflet.css','lib/jszip.min.js','lib/togeojson.umd.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin===location.origin){e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));return;}
  if(/tile|arcgisonline|openstreetmap|opentopomap|google|virtualearth/.test(u.host+u.pathname)){
    e.respondWith(caches.open(TILES).then(async c=>{
      const hit=await c.match(e.request); if(hit) return hit;
      try{const r=await fetch(e.request); if(r.ok||r.type==='opaque') c.put(e.request,r.clone()); return r;}catch(err){return hit||Response.error();}
    }));
  }
});
