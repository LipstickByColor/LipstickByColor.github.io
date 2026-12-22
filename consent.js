// Analytics and consent, shared by every page (loaded in <head>, before any other script).
// Google Analytics and the Pinterest tag (conversions from promoted pins) are only requested once analytics is allowed:
//   - visitors on a European time zone are asked first (banner below), and nothing loads until they accept
//   - browsers sending Global Privacy Control are treated as "no" without asking
//   - everyone else gets analytics by default and can switch it off on /privacy/
// The choice lives in localStorage under 'lipstick-consent' ('granted' | 'denied').
// gtag() and pintrk() are always defined, so calls elsewhere are safe either way.
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
// Pinterest's queue stub, as in its base code: calls wait here until core.js loads
if (!window.pintrk) {
  window.pintrk = function () { window.pintrk.queue.push(Array.prototype.slice.call(arguments)); };
  window.pintrk.queue = []; window.pintrk.version = '3.0';
}

(function () {
  var GA_ID = 'G-3D5R6QNPX3', PIN_TAG_ID = '2613828201378', KEY = 'lipstick-consent';

  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  if (stored !== 'granted' && stored !== 'denied') stored = null;

  var tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  // Unknown time zone counts as "ask first"
  var askFirst = !tz || /^Europe\/|^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$|^Arctic\//.test(tz);
  var gpc = navigator.globalPrivacyControl === true;

  // Local previews (npm exec serve, file://) never load analytics, so testing stays out of the reports
  var local = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0|)$/.test(location.hostname) || /^192\.168\.|^10\.|\.local$/.test(location.hostname);

  var loaded = false;
  function loadAnalytics() {
    if (loaded || local) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    // Pinterest tag: no email is passed (the site never asks for one)
    pintrk('load', PIN_TAG_ID);
    pintrk('page');
    var p = document.createElement('script');
    p.async = true;
    p.src = 'https://s.pinimg.com/ct/core.js';
    document.head.appendChild(p);
  }

  // Best effort: GA's cookies are _ga and _ga_<stream id>; Pinterest's first-party ones are
  // _pin_unauth, _epik, _derived_epik and _pinterest_ct_*
  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (!/^(_ga|_pin_|_pinterest_|_epik|_derived_epik)/.test(name)) return;
      var gone = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      document.cookie = gone;
      document.cookie = gone + '; domain=' + location.hostname;
      document.cookie = gone + '; domain=.' + location.hostname;
    });
  }

  function state() { return stored || (askFirst || gpc ? 'denied' : 'granted'); }

  function set(value) {
    stored = value === 'granted' ? 'granted' : 'denied';
    try { localStorage.setItem(KEY, stored); } catch (e) {}
    gtag('consent', 'update', { analytics_storage: stored });
    if (stored === 'granted') loadAnalytics(); else clearAnalyticsCookies();
    var banner = document.getElementById('consent-banner');
    if (banner) banner.remove();
    window.dispatchEvent(new Event('lipstick-consent'));
  }

  gtag('consent', 'default', {
    analytics_storage: state(),
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  });
  gtag('js', new Date());
  // The page view carries the address the visitor arrived on: the finder rewrites the URL to mirror what's
  // on screen, which drops utm_ tags (e.g. from Pinterest pins) before GA loads, or before an EU visitor accepts
  gtag('config', GA_ID, { send_page_view: false });
  gtag('event', 'page_view', { page_location: location.href });
  if (state() === 'granted') loadAnalytics();

  // state() is 'granted' | 'denied'; chosen() is false until the visitor has picked one
  window.lipstickConsent = { state: state, set: set, chosen: function () { return !!stored; } };

  // Clicks between pages of the site, as nav_link_click { target, location } — the same event
  // the finder sends for its own header and footer links (so links inside #root are skipped).
  function pageName(path) {
    var p = path.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
    return p ? p.split('/').pop().replace(/-/g, '_') : 'finder';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.host !== location.host || a.closest('#root')) return;
    if (a.pathname === location.pathname) return; // same-page anchors
    gtag('event', 'nav_link_click', { target: pageName(a.pathname), location: pageName(location.pathname) });
  });

  // Text copied from the page, as copy_text { where: 'detail' | 'card' | 'page', length }. Never the text
  // itself. Copies inside inputs and text boxes (the visitor's own typing) are skipped.
  document.addEventListener('copy', function () {
    var sel = window.getSelection && window.getSelection();
    var text = sel ? sel.toString() : '';
    if (!text) return;
    var active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
    var n = sel.anchorNode;
    var el = n && (n.nodeType === 1 ? n : n.parentElement);
    var where = !el || !el.closest ? 'page'
      : el.closest('.match-detail, .detail') ? 'detail' // the app's detail view, the shade and dupe pages' dialog
      : el.closest('.match-card, .card') ? 'card'
      : 'page';
    gtag('event', 'copy_text', { where: where, length: text.length });
  });

  // Problems visitors hit, as js_error { message, reason: 'file:line', page_translated }, and app_crash
  // when the error left the finder blank (React unmounts everything on an uncaught error).
  // page_translated is the language a browser translated the page into, or 'no': Google Translate
  // rewrites the page's text, which can break React's updates. Errors from browser extensions and
  // ones with no detail ("Script error.") are skipped; at most 5 per page load, each message once.
  function translatedTo() {
    var html = document.documentElement;
    return /\btranslated-(ltr|rtl)\b/.test(html.className) ? (html.lang || 'unknown') : 'no';
  }
  var errorsSent = {}, errorCount = 0, crashSent = false;
  function reportError(err, file, line) {
    var message = String((err && err.message) || err || '').trim();
    file = String(file || (err && err.stack && (err.stack.match(/(https?:\/\/[^\s)]+?):(\d+):\d+/) || [])[1]) || '');
    if (!message || /^Script error\.?$/.test(message) || /ResizeObserver loop/.test(message)) return;
    if (/^(chrome|moz|safari|safari-web)-extension:/.test(file)) return;
    if (errorsSent[message] || errorCount >= 5) return;
    errorsSent[message] = true; errorCount++;
    var where = (file.split('?')[0].split('/').pop() || 'inline') + (line ? ':' + line : '');
    gtag('event', 'js_error', { message: message.slice(0, 100), reason: where, page_translated: translatedTo() });
    setTimeout(function () {
      var root = document.getElementById('root');
      if (root && !root.firstChild && !crashSent) {
        crashSent = true;
        gtag('event', 'app_crash', { message: message.slice(0, 100), page_translated: translatedTo() });
      }
    }, 0);
  }
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window) return; // a failed image or script download, not a script error
    reportError(e.error || e.message, e.filename, e.lineno);
  }, true);
  window.addEventListener('unhandledrejection', function (e) { reportError(e.reason); });

  // page_translated { page_translated: language } once per page, when a browser translates it,
  // so errors can be compared against how many translated visits there are
  if (window.MutationObserver) {
    var translateSent = false;
    new MutationObserver(function () {
      var lang = translatedTo();
      if (lang === 'no' || /^en\b/i.test(lang) || translateSent) return; // wait for the new lang too
      translateSent = true;
      gtag('event', 'page_translated', { page_translated: lang });
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'lang'] });
  }

  if (stored || gpc || !askFirst) return;

  function showBanner() {
    var el = document.createElement('div');
    el.id = 'consent-banner';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Analytics cookies');
    el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;margin:0 auto;max-width:560px;' +
      'display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px;padding:16px 18px;' +
      'background:#fff;color:#3D2820;border:1px solid #E0D0C4;border-radius:14px;box-shadow:0 8px 30px rgba(42,26,20,0.16);' +
      "font-family:'Hanken Grotesk','DM Sans',system-ui,sans-serif;font-size:13px;line-height:1.5;text-align:left";
    var btn = 'font:inherit;font-weight:500;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;' +
      'padding:10px 16px;border-radius:40px;cursor:pointer;border:1px solid #2A1A14;';
    el.innerHTML =
      '<p style="flex:1 1 260px;margin:0">May we use Google Analytics and Pinterest cookies to see which parts of the site get used and which pins bring visitors? ' +
      '<a href="/privacy/" style="color:#5C3D30">Privacy</a></p>' +
      '<div style="display:flex;gap:8px;flex:none">' +
      '<button type="button" data-consent="denied" style="' + btn + 'background:#fff;color:#2A1A14">No thanks</button>' +
      '<button type="button" data-consent="granted" style="' + btn + 'background:#2A1A14;color:#FAF6F1">Allow</button>' +
      '</div>';
    el.addEventListener('click', function (e) {
      var value = e.target.getAttribute && e.target.getAttribute('data-consent');
      if (value) set(value);
    });
    document.body.appendChild(el);
  }
  if (document.body) showBanner(); else document.addEventListener('DOMContentLoaded', showBanner);
})();
