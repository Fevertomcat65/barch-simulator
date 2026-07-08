// sw.js — BArch Simulator Service Worker
// 缓存所有静态资源，支持离线游玩

var CACHE_NAME = "barch-v1.0beta";
var ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./data/names.js",
  "./data/npcs.js",
  "./data/scenes_intro.js",
  "./data/scenes_y1.js",
  "./data/scenes_y2.js",
  "./data/scenes_y3.js",
  "./data/scenes_y4.js",
  "./data/scenes_y5.js",
  "./data/scenes_finale.js",
  "./data/data.js",
  "./engine/core.js",
  "./engine/renderer.js",
  "./modes/menu.js",
  "./modes/character.js",
  "./modes/text.js",
  "./modes/savemanager.js"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener("fetch", function(event) {
  event.respondWith(
    caches.match(event.request).then(function(response) {
      return response || fetch(event.request);
    })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    })
  );
});
