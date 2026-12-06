/* PearlFox website visitor counter (GoatCounter, https://www.goatcounter.com).
   Counts page views, country, referrer and browser type. No cookies, no ad tracking, no profile of a person.
   One file per website: change the account here, not in each page. Files opened from disk and local
   servers are never counted. To stop counting YOUR OWN browser, open any page with #toggle-goatcounter on the end.
   The domain is put in front of the page name so pearlfox.io and eagleview.pearlfox.io stay apart in one dashboard. */
(function () {
  window.goatcounter = { path: function (p) { return location.host + p; } };
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://pearlfox.goatcounter.com/count');
  document.head.appendChild(s);
})();
