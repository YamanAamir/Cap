/*!
 * StudentLife tracker for studentlife.dk (WordPress).
 * Upload to wp-content/themes/elementra-child/assets/js/studentlife-tracker.js (see README.md).
 *
 * Sends what visitors do on studentlife.dk straight to the StudentLife tracking API, so the
 * dashboard shows the website next to the configurator: every page view, time on page, scroll
 * depth, configurator ("Bestil") clicks, package popup and education choice, contact clicks,
 * outbound links and form submits. No form values, names, emails or phone numbers are collected.
 *
 * The visitor id cookie (studentlife_visitor_id, domain .studentlife.dk) is the same one the
 * configurator uses, so a visitor who goes on to the configurator keeps one history.
 *
 * Cookies denied (or requireConsent and no choice yet): ANONYMOUS mode. Pages, source, time,
 * scroll and clicks are still recorded, but cookieless: no cookie or storage is written or read
 * (except the consent choice itself) and no visitor id. Events of one page load share a random
 * in-memory id; separate page loads cannot be linked.
 */
(function () {
  'use strict';
  if (window.__studentlifeTracker) return;
  window.__studentlifeTracker = true;
  var config = window.STUDENTLIFE_TRACKING || {};
  var API = (config.api || 'https://trackingapi.studentlife.dk').replace(/\/+$/, '');
  var SOURCE_APP = 'wordpress';
  var COOKIE = 'studentlife_visitor_id';
  var CONFIGURATOR_HOSTS = /(^|\.)(studenterhue|studentherre|shop)\.studentlife\.dk$/;
  var QUERY_KEYS = ['program', 'school', 'package', 'pakke', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var onSite = /(^|\.)studentlife\.dk$/.test(location.hostname);

  // ---------- consent ----------
  // Same consent object the configurator uses. No banner on the page = no choice = tracked as today.
  function readConsent() {
    var c = window.studentlifeConsent;
    if (!c) { try { c = JSON.parse(localStorage.getItem('studentlife_consent_v1') || 'null'); } catch (e) { c = null; } }
    if (!c || typeof c !== 'object') return { analytics_storage: 'unknown' };
    return { analytics_storage: c.analytics_storage === 'granted' ? 'granted' : 'denied', ad_storage: c.ad_storage === 'granted' ? 'granted' : 'denied' };
  }
  // Identified tracking (visitor cookie) needs analytics consent; otherwise anonymous mode.
  // Decided again for every event, so a choice made on this page applies at once.
  function identified() {
    var c = readConsent();
    if (c.analytics_storage === 'denied') return false;
    return !(config.requireConsent && c.analytics_storage !== 'granted');
  }

  // ---------- ids ----------
  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
      var r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  var vid = null;
  function visitorId() {
    var id = vid || window.sl_visitor_id || cookie(COOKIE);
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) id = uuid();
    document.cookie = COOKIE + '=' + id + '; path=/; max-age=63072000; SameSite=Lax' + (onSite ? '; domain=.studentlife.dk' : '') + (location.protocol === 'https:' ? '; Secure' : '');
    window.sl_visitor_id = vid = id;
    return id;
  }
  // Withdrawn consent: forget our visitor cookie; following events are anonymous.
  window.addEventListener('studentlife:consent_changed', function () {
    if (identified()) return;
    vid = null; window.sl_visitor_id = undefined;
    document.cookie = COOKIE + '=; max-age=0; path=/';
    if (onSite) document.cookie = COOKIE + '=; max-age=0; path=/; domain=.studentlife.dk';
  });

  // ---------- delivery ----------
  function send(name, params, beacon) {
    var anonymous = !identified();
    var body;
    if (anonymous) {
      var p = {};
      for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k) && k !== 'school') p[k] = params[k];
      body = JSON.stringify({ eventName: name, sourceApp: SOURCE_APP, eventParams: p });
    } else {
      params.event_id = uuid();
      body = JSON.stringify({ visitorId: visitorId(), eventName: name, sourceApp: SOURCE_APP, eventParams: params,
        analyticsOwner: 'browser', consent: readConsent(), eventSourceUrl: location.origin + location.pathname });
    }
    var url = API + (anonymous ? '/api/events/anonymous' : '/api/events/track');
    if (config.debug && window.console) console.log('[studentlife-tracker]', anonymous ? 'anonymous' : 'visitor ' + vid, name, params);
    // text/plain is a "simple" request: no CORS preflight, so it also works from sendBeacon.
    if (beacon && navigator.sendBeacon) {
      try { if (navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return; } catch (e) { /* fall back to fetch */ }
    }
    try { fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: body, keepalive: true, credentials: 'omit' }).catch(function () {}); } catch (e) { /* tracking must never break the page */ }
  }

  // ---------- page context ----------
  var pageViewId = uuid();
  var pageType = null;
  (window.dataLayer || []).forEach(function (e) { if (e && e.pagePostType) pageType = e.pagePostType; });
  function track(name, params, beacon) {
    var base = { page_view_id: pageViewId, page_host: location.hostname, page_path: location.pathname, page_title: document.title.slice(0, 200) };
    for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null && params[k] !== '') base[k] = params[k];
    send(name, base, beacon);
  }

  // ---------- page view ----------
  (function pageView() {
    var p = {};
    var q = new URLSearchParams(location.search);
    QUERY_KEYS.forEach(function (k) { var v = q.get(k); if (v) p[k] = v.slice(0, 100); });
    if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) p.gclid = true;
    if (q.get('fbclid')) p.fbclid = true;
    p.page_referrer = document.referrer ? document.referrer.slice(0, 500) : undefined;
    p.page_type = pageType || undefined;
    p.language = (navigator.language || '').slice(0, 10) || undefined;
    p.screen = window.screen ? screen.width + 'x' + screen.height : undefined;
    p.viewport = window.innerWidth + 'x' + window.innerHeight;
    track('page_view', p);
  })();

  // ---------- engagement & scroll ----------
  var visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
  var engagedMs = 0;
  var maxScroll = 0;
  var scrollMarks = { 25: false, 50: false, 75: false, 90: false };
  function scrollPercent() {
    var doc = document.documentElement;
    var height = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
    return height <= 0 ? 100 : Math.min(100, Math.round(((window.scrollY || doc.scrollTop) / height) * 100));
  }
  var scrollTimer = null;
  window.addEventListener('scroll', function () {
    if (scrollTimer) return;
    scrollTimer = setTimeout(function () {
      scrollTimer = null;
      var pct = scrollPercent();
      if (pct > maxScroll) maxScroll = pct;
      [25, 50, 75, 90].forEach(function (mark) {
        if (!scrollMarks[mark] && maxScroll >= mark) { scrollMarks[mark] = true; track('scroll_depth', { percent_scrolled: mark }); }
      });
    }, 250);
  }, { passive: true });

  var engagementSends = 0;
  var lastSentMs = 0;
  function flushEngagement() {
    if (visibleSince) { engagedMs += Date.now() - visibleSince; visibleSince = null; }
    // pagehide follows visibilitychange on leave: send only when there is new engaged time.
    if (engagementSends >= 5 || engagedMs < 500 || engagedMs - lastSentMs < 1000) return;
    engagementSends += 1;
    lastSentMs = engagedMs;
    track('page_engagement', { engaged_seconds: Math.round(engagedMs / 1000), scroll_percent: Math.max(maxScroll, scrollPercent()) }, true);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushEngagement();
    else visibleSince = Date.now();
  });
  window.addEventListener('pagehide', flushEngagement);

  // ---------- clicks ----------
  function linkText(el) { return (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100) || undefined; }
  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest ? e.target : null;
    if (!target) return;
    var popupOpener = target.closest('.open-program-popup');
    if (popupOpener) track('package_popup_opened', { link_text: linkText(popupOpener) });
    var btn = target.closest('.start-configurator-btn');
    var a = target.closest('a[href]');
    if (!a) {
      if (btn) track('configurator_entry_click', { configurator: btn.getAttribute('data-configurator') || undefined, link_text: linkText(btn) });
      return;
    }
    var href = a.getAttribute('href') || '';
    if (/^mailto:/i.test(href)) return track('contact_click', { contact_type: 'email', link_text: 'email' });
    if (/^tel:/i.test(href)) return track('contact_click', { contact_type: 'phone', link_text: 'phone' });
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (!/^https?:$/.test(url.protocol)) return;
    if (CONFIGURATOR_HOSTS.test(url.hostname) || btn || (config.configuratorHost && url.host === config.configuratorHost)) {
      var q = url.searchParams;
      return track('configurator_entry_click', {
        configurator: (btn && btn.getAttribute('data-configurator')) || url.hostname.split('.')[0],
        link_url: (url.origin + url.pathname).slice(0, 300), link_text: linkText(a),
        program: q.get('program') || undefined, package: q.get('package') || q.get('pakke') || undefined, school: q.get('school') || undefined,
      });
    }
    if (/\.(pdf|docx?|xlsx?|pptx?|zip|csv)$/i.test(url.pathname)) {
      return track('file_download', { link_url: (url.origin + url.pathname).slice(0, 300), link_text: linkText(a) });
    }
    if (!/(^|\.)studentlife\.dk$/.test(url.hostname) && url.host !== location.host) {
      return track('outbound_click', { link_url: (url.origin + url.pathname).slice(0, 300), link_domain: url.hostname, link_text: linkText(a) });
    }
  }, true);

  // ---------- popup choices & forms ----------
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.id === 'program-select' && el.value) track('program_selected', { program: el.value });
  }, true);
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    // Only which form, never what was typed in it.
    track('form_submit', { form_id: (form.id || form.getAttribute('name') || form.className || 'form').toString().slice(0, 80) });
  }, true);

  window.studentlifeTrack = function (name, params) { if (/^[a-z][a-z0-9_]{1,39}$/.test(name)) track(name, params || {}); };
})();
