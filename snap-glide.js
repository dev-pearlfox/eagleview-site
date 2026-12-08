// Landing page snap scroll (owner, 2026-12-08: "implement the snap scroll"). The page is a stack of one-screen sections
// (index-snap.css). One swipe, wheel flick, key press or nav click glides to the NEXT resting place, however long or fast
// the gesture was, exactly like pearlfox.io (this is the same engine as pearlfox-site/home-glide.js, minus everything that is
// specific to that page: no product pin, no end screen). A section taller than the window (a phone, a very short browser
// window) is split into one resting place per screenful, so nothing is ever skipped unseen.
//
// Why not CSS scroll-snap: the browser snaps to the NEAREST place, so one small wheel notch fell back to where it started,
// and the glide here is scrolled by this file frame by frame (same timing as pearlfox, measured), which a CSS snap would fight.
// Why touch-action:none on phones (html.ev-snap, index-snap.css): a browser fling is its own scroll and goes on past the stop
// after preventDefault stops working (tested on pearlfox.io); with it off, only this file moves the page.
(function () {
  'use strict';
  var sections = Array.prototype.slice.call(document.querySelectorAll('main > section'));
  if (sections.length < 2) return;
  // People who ask for less motion get normal scrolling.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var MAX_GLIDE_MS = 1600;   // safety: the glide itself never runs longer than this
  var MAX_LOCK_MS = 4500;    // safety: input is never locked longer than this in total
  var COOLDOWN_MS = 60;      // swallow input for this long after arriving (was 300: a scroll started just after landing was lost)
  var QUIET_MS = 180;        // one swipe = one gesture: input unlocks only after this long with NO wheel/key events
  var TOUCH_MIN_PX = 12;     // a swipe shorter than this is just a tap
  var SETTLE_IDLE_MS = 260;  // the page rests between places: after this long with no scrolling it glides to the nearest one
  var gliding = false, hardUntil = 0, calmUntil = 0, touchStartY = null, touching = false, gestureTaken = false;

  // Touchpad tail handling, copied as-is from home-glide.js (all of it was found with real Windows touchpads; see that file for the why).
  var NEW_SWIPE_MIN_PX = 12, NEW_SWIPE_RATIO = 1.7, NEWEST_MS = 70, RECENT_MS = 600, MIN_EVENTS = 3, SETTLE_MS = 40;
  var TAIL_GUARD_MS = 1200, TAIL_WEAK_RATIO = 0.5, SWIPE_GAP_MS = 1500;
  var PAUSE_MS = 180;        // events stopped for this long, then restarted: that is a new gesture, not the old tail
  var arrivedAt = 0, recentWheel = [], lastSign = 0, peakPx = 0, lastPx = 0, lastWheelAt = 0, afterPause = false, rising = 0;

  // The things inside a section that must not be cut in half by the top or bottom of the screen: the heading block, and every card /
  // step / pill (the children of any grid or flex row directly inside the section's .si). Measured live.
  var itemsOf = function (section) {
    var out = [];
    Array.prototype.forEach.call(section.querySelectorAll('.si > *'), function (el) {
      var kids = el.children, d = kids.length > 1 ? getComputedStyle(el).display : '';
      if (d === 'grid' || d === 'flex' || d === 'inline-flex') Array.prototype.forEach.call(kids, function (k) { out.push(k); }); else out.push(el);
    });
    return out.map(function (el) { var r = el.getBoundingClientRect(); return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }; })
      .sort(function (x, y) { return x.top - y.top; });
  };
  var navHeight = function () { var n = document.querySelector('nav'); return n ? n.getBoundingClientRect().height : 0; };

  // The resting places, top to bottom. A section no taller than the window has one: its top. A taller one (a phone, a very short
  // window) has several: each next place puts the first card/step that would be cut off by the bottom of the screen at the top
  // of the screen (just under the nav), so no card is shown half; the last one shows the section's bottom. Never past the page end.
  var stops = function () {
    var vh = window.innerHeight, nav = navHeight(), last = document.documentElement.scrollHeight - vh, out = [];
    sections.forEach(function (s, n) {
      var top = Math.round(s.getBoundingClientRect().top + window.scrollY), y = top;
      var bottom = n === sections.length - 1 ? document.documentElement.scrollHeight : top + s.offsetHeight;   // the last section owns the footer
      var mine = [top];
      if (bottom - top > vh * 1.02) {
        var items = itemsOf(s), guard = 0;
        while (bottom > y + vh + 4 && guard++ < 40) {
          var edge = y + vh, cut = null, i;
          for (i = 0; i < items.length; i++) if (items[i].bottom > edge - 2 && items[i].top > y + nav + 8) { cut = items[i]; break; }   // first item that does not fit whole
          var next = cut && cut.top < edge ? cut.top - nav - 14 : edge - nav - 14;
          if (next < y + vh * 0.35) next = y + vh - nav - 14;    // an item taller than the screen (or no progress): one screen further
          next = Math.round(Math.min(next, bottom - vh));
          if (next <= y + 3) break;
          mine.push(next); y = next;
        }
        if (y < bottom - vh - 3) mine.push(bottom - vh);
        // no tiny hops: of two places closer than a quarter screen, the lower one wins (it is the one that shows more of the bottom)
        mine = mine.filter(function (v, k) { return k === 0 || k === mine.length - 1 || mine[k + 1] - v >= vh * 0.25; });
      }
      out = out.concat(mine);
    });
    out = out.map(function (v) { return Math.max(0, Math.min(v, last)); });
    if (out[out.length - 1] < last - 3) out.push(last);        // the footer end
    out.sort(function (x, y) { return x - y; });
    return out.filter(function (v, i) { return i === 0 || v > out[i - 1] + 3; });
  };

  var glideTarget = function (direction) {
    var y = window.scrollY, all = stops(), i;
    if (direction > 0) { for (i = 0; i < all.length; i++) if (all[i] > y + 4) return all[i]; return null; }
    for (i = all.length - 1; i >= 0; i--) if (all[i] < y - 2) return all[i];
    return null;
  };
  var nearest = function () {
    var y = window.scrollY, all = stops();
    return all.reduce(function (best, s) { return Math.abs(s - y) < Math.abs(best - y) ? s : best; }, all[0]);
  };

  // Scrolled by THIS file, one step per frame (not the browser's smooth scroll), with the browser's own glide curve and timing
  // (measured on pearlfox.io: cubic-bezier(0.37, 0.08, 0.01, 0.955), 260 ms + 0.225 ms per px; phones 700 + 0.35).
  var EASE = { x1: 0.37, y1: 0.08, x2: 0.01, y2: 0.955 };
  var easeAt = function (x) {
    var lo = 0, hi = 1, t = 0.5, i;
    for (i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      var bx = 3 * (1 - t) * (1 - t) * t * EASE.x1 + 3 * (1 - t) * t * t * EASE.x2 + t * t * t;
      if (bx < x) lo = t; else hi = t;
    }
    return 3 * (1 - t) * (1 - t) * t * EASE.y1 + 3 * (1 - t) * t * t * EASE.y2 + t * t * t;
  };
  var glideTo = function (target) {
    var started = performance.now(), from = window.scrollY, dist = Math.abs(target - from);
    var phone = window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
    var duration = Math.min(MAX_GLIDE_MS, phone ? 700 + 0.35 * dist : 260 + 0.225 * dist);
    gliding = true; afterPause = false; hardUntil = started + MAX_LOCK_MS; calmUntil = started + QUIET_MS;   // this glide uses up the run that started it
    var step = function () {
      var now = performance.now(), done = now - started >= duration;
      window.scrollTo({ top: done ? target : from + (target - from) * easeAt((now - started) / duration), behavior: 'instant' });   // 'instant': the page has CSS scroll-behavior:smooth
      if (done) { gliding = false; arrivedAt = now; calmUntil = Math.max(calmUntil, now + COOLDOWN_MS); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  var locked = function () { var now = performance.now(); return now < hardUntil && (gliding || now < calmUntil); };
  // One decision point for wheel, touch and keys. Returns true if it took over.
  var handle = function (event, direction) {
    if (locked()) { if (event.cancelable) event.preventDefault(); calmUntil = Math.max(calmUntil, performance.now() + QUIET_MS); return true; }
    var target = glideTarget(direction);
    if (target === null) return false;
    if (event.cancelable) event.preventDefault();
    glideTo(target);
    return true;
  };

  // Is this wheel event the START OF A NEW SWIPE (and not the dying momentum of the last one)? A momentum tail only ever DECAYS, so a new
  // swipe shows up as the deltas CLIMBING again: compare the newest few events with the lowest point of the decaying part before them
  // (from the strongest event onward, so the ramp-up of the previous swipe does not count as a low point). This catches a gentle
  // swipe that begins while the old tail is still flowing (the old rule needed 2x the average of the last 220 ms and missed it).
  var startsNewSwipe = function (e) {
    var now = performance.now();
    var d = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    var sign = e.deltaY > 0 ? 1 : -1, turned = lastSign !== 0 && sign !== lastSign;
    if (now - lastWheelAt > SWIPE_GAP_MS) peakPx = 0;
    if (now - lastWheelAt > PAUSE_MS) afterPause = true;     // this run of events began after a quiet moment
    peakPx = Math.max(peakPx, d); lastPx = d; lastWheelAt = now;
    recentWheel = recentWheel.filter(function (r) { return now - r.t <= RECENT_MS; });
    recentWheel.push({ t: now, d: d });
    lastSign = sign;
    if (gliding || now < arrivedAt + SETTLE_MS || d < NEW_SWIPE_MIN_PX) { rising = 0; return false; }
    if (turned) return true;
    var newest = [], older = [];
    recentWheel.forEach(function (r) { (now - r.t <= NEWEST_MS ? newest : older).push(r.d); });
    var mean = function (a) { return a.reduce(function (sum, x) { return sum + x; }, 0) / a.length; };
    // one random spike must not pass for a new swipe (some touchpads have very uneven tails): the rise has to show on 2 events in a row
    var confirm = function (hit) { rising = hit ? rising + 1 : 0; return rising >= 2; };
    if (newest.length < MIN_EVENTS) { rising = 0; return false; }
    // a run that began after a pause and has reached real strength is a new swipe (nothing decaying to compare it with)
    if (afterPause && mean(newest) >= NEW_SWIPE_MIN_PX) return confirm(true);
    if (older.length < MIN_EVENTS) { rising = 0; return false; }
    var top = 0; older.forEach(function (x, i) { if (x >= older[top]) top = i; });
    var decaying = older.slice(top);                          // the strongest event and everything after it
    if (decaying.length < MIN_EVENTS) { rising = 0; return false; }   // the swipe is still building up: not a new one
    var trough = Infinity, i;
    for (i = 0; i + MIN_EVENTS <= decaying.length; i++) trough = Math.min(trough, mean(decaying.slice(i, i + MIN_EVENTS)));
    return confirm(mean(newest) >= NEW_SWIPE_MIN_PX && mean(newest) > trough * NEW_SWIPE_RATIO);
  };
  var isTail = function () { return !gliding && performance.now() < arrivedAt + TAIL_GUARD_MS && lastPx < peakPx * TAIL_WEAK_RATIO; };
  var typing = function () {
    var el = document.activeElement, tag = el && el.tagName;
    return !!el && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable);
  };

  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.deltaY === 0) return;                  // pinch zoom / sideways
    var fresh = startsNewSwipe(e);
    if (fresh) { afterPause = false; rising = 0; peakPx = lastPx; if (locked()) { calmUntil = 0; hardUntil = 0; } }  // the old swipe's tail must not swallow a new one
    if (!fresh && !locked() && isTail()) { e.preventDefault(); calmUntil = performance.now() + QUIET_MS; hardUntil = Math.max(hardUntil, calmUntil); return; }
    handle(e, e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('touchstart', function (e) {
    touching = true; touchStartY = e.touches.length === 1 ? e.touches[0].clientY : null; gestureTaken = false;
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (gestureTaken) { if (e.cancelable) e.preventDefault(); return; }   // without this the rest of the swipe scrolls natively on top of the glide
    if (touchStartY === null) return;
    var moved = touchStartY - e.touches[0].clientY;           // positive = finger up = page down
    if (locked()) { if (e.cancelable) e.preventDefault(); return; }
    if (Math.abs(moved) < TOUCH_MIN_PX) return;
    if (handle(e, moved > 0 ? 1 : -1)) { touchStartY = null; gestureTaken = true; }   // one glide per gesture
  }, { passive: false });
  var touchDone = function () { touching = false; };
  window.addEventListener('touchend', touchDone, { passive: true });
  window.addEventListener('touchcancel', touchDone, { passive: true });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || typing()) return;
    var direction = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) direction = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) direction = -1;
    if (direction) { handle(e, direction); return; }
    if (e.key === 'Home' || e.key === 'End') {                // straight to the first / last place
      var all = stops(), to = e.key === 'Home' ? all[0] : all[all.length - 1];
      e.preventDefault();
      if (!locked() && Math.abs(to - window.scrollY) > 3) glideTo(to);
    }
  });

  // Nav / button links (#features ...) glide the same way, to the top of that section, instead of the browser's own jump.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    var target = a && a.getAttribute('href').length > 1 && document.getElementById(a.getAttribute('href').slice(1));
    if (!target || sections.indexOf(target) < 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    var y = Math.max(0, Math.min(Math.round(target.getBoundingClientRect().top + window.scrollY), document.documentElement.scrollHeight - window.innerHeight));
    if (!gliding && Math.abs(y - window.scrollY) > 3) glideTo(y);
  });

  // Anything else that moves the page (dragging the scrollbar, find in page, a resize) can leave it between two places: once it has
  // been still for a moment, glide to the nearest place, so the page always rests on a whole screen.
  var settleTimer = 0;
  var settle = function () {
    settleTimer = 0;
    if (gliding || touching || locked()) { settleTimer = setTimeout(settle, SETTLE_IDLE_MS); return; }
    var to = nearest();
    if (Math.abs(to - window.scrollY) > 3) glideTo(to);
  };
  var queueSettle = function () { clearTimeout(settleTimer); settleTimer = setTimeout(settle, SETTLE_IDLE_MS); };
  window.addEventListener('scroll', function () { if (!gliding) queueSettle(); }, { passive: true });
  window.addEventListener('resize', queueSettle);

  // From here the page is ours: phones and tablets stop scrolling by themselves (see the touch note at the top).
  document.documentElement.classList.add('ev-snap');
})();
