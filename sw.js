/* Offline support: answer from the saved copy at once, refresh it in the background.
   A change to the app therefore shows up the second time it is opened. */
var CACHE = "verbes-3";
var FILES = ["./","index.html","style.css","verbs.js","engine.js","app.js","manifest.webmanifest","icon-180.png","icon-512.png"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(FILES.map(function(f){ return new Request(f,{cache:"reload"}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k.indexOf("verbes-")===0 && k!==CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  if (e.request.method!=="GET" || new URL(e.request.url).origin!==location.origin) return;
  e.respondWith(caches.open(CACHE).then(function(c){
    return c.match(e.request,{ignoreSearch:true}).then(function(hit){
      var net = fetch(e.request,{cache:"no-cache"}).then(function(r){ if (r.ok) c.put(e.request,r.clone()); return r; });
      if (hit){ e.waitUntil(net.catch(function(){})); return hit; }
      return net;
    });
  }));
});
