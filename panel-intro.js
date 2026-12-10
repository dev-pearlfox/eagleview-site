/* Panel intro on the landing page. The CSS is panel-intro.css; this only runs the clock.
   Sequence (the same as Product 1 on pearlfox.io, without the click): slide out + one whole-panel shine together, then the three boxes one after another,
   then everything goes back to normal (the class is removed, so the page is exactly the ordinary page).
   Loaded in <head> so the panel is already tucked away before the first paint; it does nothing for reduced motion, or without IntersectionObserver.
   On phones (owner, 2026-12-08: "the panel should slide every time we reach the panel section from the icon first page") it plays AGAIN every time the
   panel screen has been left and is reached again: once the panel is fully out of view the intro is re-armed (class back on, panel tucked away while
   nobody can see it), and the next arrival plays it. On larger screens the panel sits beside the text and it plays once, as before. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  root.classList.add('ev-intro');

  var phone = window.matchMedia && window.matchMedia('(max-width: 720px)');
  var playing = false, visible = false, hmEl = null;
  var give_up = function () { root.classList.remove('ev-intro'); };

  // Put everything back to "tucked away" while the panel is off screen, so the next arrival plays the whole intro again.
  var rearm = function () {
    var shine = hmEl.querySelector('.asb-shine');
    root.classList.add('ev-intro');
    hmEl.classList.remove('ev-in', 'ev-settled', 'ev-chips');
    if (shine) shine.classList.remove('ev-shining');
    playing = false;
  };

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
    var onSlide = function (e) { if (e.propertyName === 'translate') settle(); };
    var onShine = function (e) { if (e.target === shine || e.animationName === 'evShineSweep') chipsOn(); };
    var end = function () {
      if (ended) return; ended = true; settle(); chipsOn(); give_up();
      slide.removeEventListener('transitionend', onSlide); shine.removeEventListener('animationend', onShine);
      if (!visible && phone && phone.matches) rearm();        // the visitor already left while it was playing
    };
    slide.addEventListener('transitionend', onSlide);
    shine.addEventListener('animationend', onShine);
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
    var hm = hmEl = document.querySelector('.hm');
    if (!hm) return give_up();
    var io = new IntersectionObserver(function (entries) {
      var e = entries[entries.length - 1];
      visible = e.intersectionRatio > 0;
      if (!playing && e.intersectionRatio >= 0.25) {
        playing = true;
        if (!(phone && phone.matches)) io.disconnect();       // larger screens: once only
        run(hm);
      } else if (!visible && !root.classList.contains('ev-intro') && phone && phone.matches) {
        rearm();                                              // fully out of view after a finished intro: ready for the next arrival
      }
    // rootMargin 2px: the icon page sits EXACTLY above the panel page (the panel's top edge touches the window's bottom edge), and a touching edge
    // still counts as "intersecting" with ratio 0, which fires no event: without the margin the "left the panel" moment would never be seen.
    }, { threshold: [0, 0.25], rootMargin: '-2px 0px -2px 0px' });
    io.observe(hm);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
