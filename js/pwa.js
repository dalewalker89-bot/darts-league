/* Registers the service worker. On the TV dashboard (html[data-auto-update]),
 * a freshly activated worker triggers one reload so the TV picks up new code
 * by itself. Player/admin pages are never reloaded under the user's feet. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var auto = document.documentElement.hasAttribute('data-auto-update');
  var hadController = !!navigator.serviceWorker.controller;
  var reloaded = false;
  if (auto) {
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
  }
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      // Check for a new version now and then (the TV stays open for days).
      setInterval(function () { reg.update().catch(function () {}); }, 30 * 60 * 1000);
    }).catch(function () {});
  });
})();
