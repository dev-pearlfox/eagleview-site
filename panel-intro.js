/* Panel intro on the landing page. The CSS is panel-intro.css; this only runs the clock.
   Sequence (the same as Product 1 on pearlfox.io, without the click): slide out + one whole-panel shine together, then the three boxes one after another,
   then everything goes back to normal (the class is removed, so the page is exactly the ordinary page).
   Loaded in <head> so the panel is already tucked away before the first paint; it does nothing for reduced motion, or without IntersectionObserver. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  root.classList.add('ev-intro');

  var started = false;
  var give_up = function () { root.classList.remove('ev-intro'); };

  var run = function (hm) {
    var slide = hm.querySelector('.asb-slide'), shine = hm.querySelector('.asb-shine'), img = hm.querySelector('.asb img');
    if (!slide || !shine) return give_up();
    var settled = false, chips = false, ended = false;
    var settle = function () { if (settled) return; settled = true; hm.classList.add('ev-settled'); };
    var chipsOn = function () {
      if (chips) return; chips = true;
      shine.classList.remove('ev-shining');
      hm.classList.add('ev-chips');
      setTimeout(end, 1800);                                  // last box: .6s wait + .9s arrival
    };
    var end = function () { if (ended) return; ended = true; settle(); chipsOn(); give_up(); };
    slide.addEventListener('transitionend', function (e) { if (e.propertyName === 'translate') settle(); });
    shine.addEventListener('animationend', function (e) { if (e.target === shine || e.animationName === 'evShineSweep') chipsOn(); });
    // The picture is decoded first, so the slide does not start (and stick) while the browser is still unpacking it.
    var ready = img && img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    ready.then(function () {
      requestAnimationFrame(function () {
        hm.classList.add('ev-in');
        shine.classList.add('ev-shining');
        setTimeout(settle, 1000);                             // fallbacks, in case an event never comes
        setTimeout(chipsOn, 1300);
      });
    });
  };

  var watch = function () {
    var hm = document.querySelector('.hm');
    if (!hm) return give_up();
    var io = new IntersectionObserver(function (entries) {
      if (started || !entries.some(function (e) { return e.isIntersecting; })) return;
      started = true; io.disconnect(); run(hm);
    }, { threshold: 0.25 });
    io.observe(hm);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
