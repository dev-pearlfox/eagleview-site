/* Row badges shake now and then, like the badges in the real app when a count changes (same rhythm as pearlfox.io, home-badge-shake.js):
   one badge at a time, picked at random, never the same one twice running, every 2 to 5 seconds. The shake itself is CSS (.asb-badge.ev-shake).
   It waits for the panel intro to finish (html.ev-intro is removed then), and skips a shake while the panel is off screen or the tab is hidden.
   Never with reduced motion. */
(function () {
  'use strict';
  var badges = [].slice.call(document.querySelectorAll('.asb-badge')), panel = document.querySelector('.asb');
  if (!badges.length || !panel) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var last = -1, FIRST_SHAKE = 1000;
  var canShake = function () {
    if (document.hidden || document.documentElement.classList.contains('ev-intro')) return false;
    var r = panel.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };
  var shakeOne = function () {
    var i;
    do { i = Math.floor(Math.random() * badges.length); } while (i === last && badges.length > 1);
    last = i;
    var el = badges[i];
    el.classList.add('ev-shake');
    setTimeout(function () { el.classList.remove('ev-shake'); }, 1500);       // same 1.5 s the app uses
  };
  var tick = function () { if (canShake()) shakeOne(); setTimeout(tick, 2000 + Math.random() * 3000); };
  setTimeout(tick, FIRST_SHAKE);
})();
