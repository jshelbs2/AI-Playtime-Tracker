/* Offline support for the Playing Time Tracker.
 * Strategy: cache the app shell on install; serve from cache instantly
 * (works with no network at all), and refresh the cache in the background
 * whenever a connection is available so updates arrive on the next launch.
 * Bump CACHE_VERSION when shipping a change you want to force through. */
var CACHE_VERSION = "ptt-v3";
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png"
];

self.addEventListener("install", function(event){
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function(cache){ return cache.addAll(APP_SHELL); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE_VERSION; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event){
  var req = event.request;
  if(req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE_VERSION).then(function(cache){
      return cache.match(req, {ignoreSearch: true}).then(function(cached){
        var network = fetch(req).then(function(res){
          if(res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function(){ return cached; });
        // Cached copy first (instant, offline-safe); network refreshes for next time.
        return cached || network;
      });
    })
  );
});
