/* Hamburger menu for the top bar (see the end of eagleview-nav.css). Same file on every page. Loaded in <head>, not deferred, so the class that
   switches the narrow-screen layout is on before the first paint (no flash of the old row). It builds only the button; the links are the existing
   .nv element, which the CSS turns into the dropdown at 1000px and below. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('nvm');
  var start = function () {
    var nav = document.getElementById('nav'), menu = nav && nav.querySelector('.nv'), wrap = nav && nav.querySelector('.nwrap');
    if (!menu || !wrap) { root.classList.remove('nvm'); return; }      // e.g. the payment page: logo only, nothing to open
    menu.id = menu.id || 'nv-menu';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'nv-btn';
    btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', menu.id);
    btn.innerHTML = '<span></span><span></span><span></span>';
    wrap.appendChild(btn);

    var set = function (open) { nav.classList.toggle('nv-open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
    var isOpen = function () { return nav.classList.contains('nv-open'); };
    btn.addEventListener('click', function (e) { e.stopPropagation(); set(!isOpen()); });
    menu.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) set(false); });       // a tap on a link closes it
    document.addEventListener('click', function (e) { if (isOpen() && !nav.contains(e.target)) set(false); });         // a tap anywhere else closes it
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); } });
    window.addEventListener('scroll', function () { if (isOpen()) set(false); }, { passive: true });                 // the page moves: the menu goes
    window.addEventListener('resize', function () { if (window.innerWidth > 1000 && isOpen()) set(false); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
