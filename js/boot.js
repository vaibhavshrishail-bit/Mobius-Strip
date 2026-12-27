/* The first script on the page, written in the oldest JavaScript a television browser still runs (no modules, no
   arrow functions), because its whole job is to keep the game alive on browsers the rest of the code was not written for.
   It does five things:
     1. records every error and every file that failed to load, so nothing fails silently;
     2. fills in the browser features that Samsung and LG televisions from 2019 to 2022 lack;
     3. works out what this browser can do and picks a quality tier from that, never from its name;
     4. shows a plain message with ways forward if the game cannot start, instead of an empty screen;
     5. with ?debug=1 in the address, draws all of the above on the screen, large enough to photograph. */
(function () {
  'use strict';
  var W = window, D = document;
  var B = W.GC_BOOT = { t0: Date.now(), stage: 'page', stages: [], errors: [], assets: [], caps: {}, notes: {}, build: 'dev' };
  var q = (function () { var o = {}, s = (location.search || '').replace(/^\?/, '').split('&'); for (var i = 0; i < s.length; i++) { var kv = s[i].split('='); if (kv[0]) o[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); } return o; })();
  B.query = q;
  var store = { get: function (k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { W.localStorage.setItem(k, v); } catch (e) { /* no storage */ } } };
  if (q.debug === '1') store.set('gc-debug', 'on'); if (q.debug === '0') store.set('gc-debug', 'off');
  B.debug = q.debug === '1' || (q.debug !== '0' && store.get('gc-debug') === 'on');

  // The two panels this script draws carry their own styles, so they still read if the game's style sheet never arrives.
  // Sizes are in shares of the screen's width, so they are as large on a 720p television as on a 4K one.
  (function () {
    var st = D.createElement('style'); st.setAttribute('data-boot', '');
    st.textContent = '#gc-fail{position:fixed;top:0;right:0;bottom:0;left:0;z-index:99990;display:flex;align-items:center;justify-content:center;background:rgba(5,8,24,.94);font-family:Arial,Helvetica,sans-serif}' +
      '#gc-fail .gc-fail-card{width:74%;max-width:1100px;padding:3.2vw;border-radius:1.4vw;background:#fbf6e9;color:#1d2038;border:.3vw solid #1d2038;text-align:left}' +
      '#gc-fail h1{margin:0 0 1.2vw;font:800 3.4vw/1.05 Arial,Helvetica,sans-serif}#gc-fail p{margin:0 0 1vw;font-size:1.9vw;line-height:1.3}#gc-fail p.more{color:#4a4d66}#gc-fail p.ver{margin:1.4vw 0 0;font-size:1.2vw;color:#6a6d85}' +
      '#gc-fail .acts{margin-top:1.8vw}#gc-fail button{margin:0 1vw 1vw 0;padding:1vw 2vw;font:700 1.9vw/1 Arial,Helvetica,sans-serif;border-radius:.8vw;border:.25vw solid #1d2038;background:#fff;color:#1d2038;cursor:pointer}#gc-fail button:first-child{background:#f2b632}#gc-fail button:focus{outline:.4vw solid #2f6fb5;outline-offset:.3vw}' +
      '@media (max-width:700px){#gc-fail .gc-fail-card{width:88%;padding:22px}#gc-fail h1{font-size:26px}#gc-fail p{font-size:17px}#gc-fail p.ver{font-size:13px}#gc-fail button{font-size:17px;padding:12px 16px;margin:0 8px 8px 0}}' +
      '#gc-debug{position:fixed;left:0;right:0;bottom:0;z-index:99999;max-height:72%;overflow:auto;background:rgba(8,10,28,.95);color:#fff;border-top:.3vw solid #ffda80;font:500 1.25vw/1.3 Arial,Helvetica,sans-serif;padding:.8vw 1.2vw 1vw}' +
      '#gc-debug .gc-debug-head{display:flex;align-items:center;margin-bottom:.5vw}#gc-debug .gc-debug-head b{font-size:1.6vw;color:#ffda80;margin-right:1.2vw}#gc-debug .gc-debug-head span{flex:1 1 auto;color:#c8cce2}#gc-debug button{font:700 1.2vw/1 Arial,Helvetica,sans-serif;padding:.5vw 1vw;border-radius:.5vw;border:.15vw solid #fff;background:transparent;color:#fff}' +
      '#gc-debug dl{margin:0}#gc-debug dt{float:left;clear:left;width:9vw;font-weight:700;color:#ffda80}#gc-debug dd{margin:0 0 .25vw 9.5vw;word-break:break-word}' +
      '@media (max-width:900px){#gc-debug{font-size:12px}#gc-debug .gc-debug-head b{font-size:15px}#gc-debug button{font-size:12px;padding:6px 10px}#gc-debug dt{width:78px}#gc-debug dd{margin-left:84px}}';
    (D.head || D.documentElement).appendChild(st);
  })();

  // ---------- 1. nothing fails silently ----------
  B.at = function (stage, note) { B.stage = stage; B.stages.push([Date.now() - B.t0, stage, note || '']); if (B.stages.length > 60) B.stages.shift(); if (B.paint) B.paint(); };
  B.note = function (key, value) { B.notes[key] = value; if (B.paint) B.paint(); };
  B.err = function (kind, message, where) {
    var text = String(message || 'unknown error').slice(0, 240), w = where ? String(where).replace(/^.*\//, '').slice(0, 60) : '';
    for (var i = 0; i < B.errors.length; i++) if (B.errors[i].text === text && B.errors[i].where === w) { B.errors[i].n++; return; }
    B.errors.push({ at: Date.now() - B.t0, kind: kind, text: text, where: w, stage: B.stage, n: 1 }); if (B.errors.length > 30) B.errors.shift();
    if (B.paint) B.paint();
    if (B.onError) { try { B.onError(B.errors[B.errors.length - 1]); } catch (e) { /* the reporter must not throw */ } }
  };
  W.addEventListener('error', function (e) {
    var t = e && e.target;
    if (t && t !== W && t.tagName) { // a script, style sheet, picture or film that did not load
      var url = t.src || t.href || t.currentSrc || '', tag = t.tagName.toLowerCase();
      if (/supabase\.co/.test(url)) return;
      B.assets.push({ at: Date.now() - B.t0, tag: tag, url: String(url).replace(location.origin, '').slice(0, 120) }); if (B.assets.length > 30) B.assets.shift();
      if (tag === 'script' && !W.GC_STARTED) B.fail('A file the game needs did not load (' + String(url).replace(/^.*\//, '').replace(/\?.*$/, '') + ').');
      if (B.paint) B.paint();
      return;
    }
    B.err('error', e && e.message, e && e.filename ? e.filename + ':' + e.lineno : '');
    if (!W.GC_STARTED) B.fail('This browser stopped on an error while starting the game.');
  }, true);
  W.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; B.err('promise', r && (r.message || r), r && r.stack ? String(r.stack).split('\n')[1] : ''); });

  // ---------- 2. features that older television browsers lack ----------
  var filled = [];
  function fill(name, has, make) { if (!has) { try { make(); filled.push(name); } catch (e) { B.err('polyfill', name + ': ' + e.message); } } }
  fill('globalThis', typeof globalThis !== 'undefined', function () { W.globalThis = W; });
  fill('Object.fromEntries', !!Object.fromEntries, function () { Object.fromEntries = function (list) { var o = {}; Array.from(list).forEach(function (kv) { o[kv[0]] = kv[1]; }); return o; }; });
  fill('queueMicrotask', !!W.queueMicrotask, function () { W.queueMicrotask = function (fn) { Promise.resolve().then(fn); }; });
  fill('Array.flat', !!Array.prototype.flat, function () {
    Object.defineProperty(Array.prototype, 'flat', { configurable: true, writable: true, value: function (depth) { var d = depth === undefined ? 1 : Number(depth) || 0, out = []; (function walk(a, n) { for (var i = 0; i < a.length; i++) { if (!(i in a)) continue; if (Array.isArray(a[i]) && n > 0) walk(a[i], n - 1); else out.push(a[i]); } })(this, d); return out; } });
    Object.defineProperty(Array.prototype, 'flatMap', { configurable: true, writable: true, value: function (fn, self) { return Array.prototype.map.call(this, fn, self).flat(1); } });
  });
  fill('Array.at', !!Array.prototype.at, function () { Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true, value: function (n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return this[n]; } }); });
  fill('String.replaceAll', !!String.prototype.replaceAll, function () { String.prototype.replaceAll = function (find, to) { if (find instanceof RegExp) return this.replace(find, to); return this.split(String(find)).join(typeof to === 'function' ? to(String(find)) : to); }; });
  fill('String.matchAll', !!String.prototype.matchAll, function () { String.prototype.matchAll = function (re) { var r = new RegExp(re.source, re.flags.indexOf('g') < 0 ? re.flags + 'g' : re.flags), out = [], m; while ((m = r.exec(this))) { out.push(m); if (m[0] === '') r.lastIndex++; } return out[Symbol.iterator](); }; });
  fill('Promise.allSettled', !!Promise.allSettled, function () { Promise.allSettled = function (list) { return Promise.all(Array.from(list).map(function (p) { return Promise.resolve(p).then(function (value) { return { status: 'fulfilled', value: value }; }, function (reason) { return { status: 'rejected', reason: reason }; }); })); }; });
  if (W.Element) {
    fill('toggleAttribute', !!Element.prototype.toggleAttribute, function () { Element.prototype.toggleAttribute = function (name, force) { var has = this.hasAttribute(name), on = force === undefined ? !has : !!force; if (on) this.setAttribute(name, ''); else this.removeAttribute(name); return on; }; });
    fill('replaceChildren', !!Element.prototype.replaceChildren, function () { Element.prototype.replaceChildren = function () { while (this.lastChild) this.removeChild(this.lastChild); for (var i = 0; i < arguments.length; i++) this.appendChild(typeof arguments[i] === 'string' ? D.createTextNode(arguments[i]) : arguments[i]); }; });
    fill('getAnimations', !!Element.prototype.getAnimations, function () { Element.prototype.getAnimations = function () { return []; }; });
    // An animation that cannot be awaited is treated as finished when its own "finish" event fires.
    fill('Animation.finished', !W.Animation || 'finished' in W.Animation.prototype, function () { Object.defineProperty(W.Animation.prototype, 'finished', { configurable: true, get: function () { var a = this; if (!a.__done) a.__done = new Promise(function (res) { if (a.playState === 'finished' || a.playState === 'idle') return res(a); a.addEventListener('finish', function () { res(a); }); a.addEventListener('cancel', function () { res(a); }); }); return a.__done; } }); });
    // With no animation support at all, "animate" does nothing and says it has finished, so the game state never waits on it.
    fill('Element.animate', !!Element.prototype.animate, function () { Element.prototype.animate = function () { var done = Promise.resolve(); return { finished: done, cancel: function () {}, finish: function () {}, pause: function () {}, play: function () {}, addEventListener: function (k, fn) { if (k === 'finish') setTimeout(fn, 0); }, removeEventListener: function () {}, set onfinish(fn) { if (fn) setTimeout(fn, 0); }, playState: 'finished' }; }; });
  }
  fill('AbortController', !!W.AbortController, function () { W.AbortController = function () { var s = this.signal = { aborted: false, _fns: [], addEventListener: function (k, fn) { s._fns.push(fn); }, removeEventListener: function () {} }; this.abort = function () { if (s.aborted) return; s.aborted = true; s._fns.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } }); }; }; });
  // Sizes are then watched the old way: on every resize, and a few times a second in case a toolbar came or went.
  fill('ResizeObserver', !!W.ResizeObserver, function () {
    W.ResizeObserver = function (cb) { this.cb = cb; this.els = []; this.sizes = []; var self = this; this.check = function () { var changed = []; for (var i = 0; i < self.els.length; i++) { var el = self.els[i], key = el.clientWidth + 'x' + el.clientHeight; if (key !== self.sizes[i]) { self.sizes[i] = key; changed.push({ target: el, contentRect: { width: el.clientWidth, height: el.clientHeight } }); } } if (changed.length) { try { self.cb(changed, self); } catch (e) { B.err('resize', e.message); } } }; };
    W.ResizeObserver.prototype.observe = function (el) { if (this.els.indexOf(el) < 0) { this.els.push(el); this.sizes.push(''); } if (!this.timer) { this.timer = setInterval(this.check, 400); W.addEventListener('resize', this.check); W.addEventListener('orientationchange', this.check); } setTimeout(this.check, 0); };
    W.ResizeObserver.prototype.unobserve = function (el) { var i = this.els.indexOf(el); if (i >= 0) { this.els.splice(i, 1); this.sizes.splice(i, 1); } };
    W.ResizeObserver.prototype.disconnect = function () { clearInterval(this.timer); this.timer = null; W.removeEventListener('resize', this.check); W.removeEventListener('orientationchange', this.check); this.els = []; this.sizes = []; };
  });
  B.filled = filled;

  // ---------- 3. what this browser can do ----------
  var css = function (prop, value) { try { return !!(W.CSS && CSS.supports && CSS.supports(prop, value)); } catch (e) { return false; } };
  var C = B.caps;
  C.modules = 'noModule' in D.createElement('script');
  C.aspectRatio = css('aspect-ratio', '1 / 1');
  C.inset = css('inset', '0');
  C.cssMin = css('width', 'min(1px, 2px)');
  C.grid = css('display', 'grid');
  C.gridGap = css('gap', '1px') || css('grid-gap', '1px');
  C.gapProp = css('gap', '1px');
  C.colorMix = css('color', 'color-mix(in srgb, red 50%, blue)');
  C.webAnimations = filled.indexOf('Element.animate') < 0;
  C.animationFinished = filled.indexOf('Animation.finished') < 0;
  C.resizeObserver = filled.indexOf('ResizeObserver') < 0;
  C.webSocket = typeof W.WebSocket === 'function' || typeof W.WebSocket === 'object';
  C.broadcastChannel = typeof W.BroadcastChannel !== 'undefined';
  C.mediaSource = typeof W.MediaSource !== 'undefined';
  C.storage = (function () { try { W.localStorage.setItem('gc-probe', '1'); W.localStorage.removeItem('gc-probe'); return true; } catch (e) { return false; } })();
  C.fullscreen = !!(D.documentElement.requestFullscreen || D.documentElement.webkitRequestFullscreen || D.documentElement.webkitRequestFullScreen);
  C.optionalChaining = (function () { try { new Function('var a = null; return a?.b'); return true; } catch (e) { return false; } })();
  C.video = (function () { try { var v = D.createElement('video'); return { h264: v.canPlayType('video/mp4; codecs="avc1.640028"') || '', hls: v.canPlayType('application/vnd.apple.mpegurl') || '' }; } catch (e) { return { h264: '', hls: '' }; } })();
  C.touch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in W;
  C.tv = /SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|BRAVIA|AFT[A-Z]|HbbTV|\bTV\b|Roku|CrKey/i.test(navigator.userAgent); // used only to describe the device in diagnostics, never to choose what it gets
  // Whether a row of flex items honours "gap" can only be found out by laying one out.
  C.flexGap = null;
  function measureFlexGap() {
    if (C.flexGap !== null || !D.body) return C.flexGap;
    var f = D.createElement('div'); f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;gap:1px;position:absolute;visibility:hidden;left:-99px';
    f.appendChild(D.createElement('div')); f.appendChild(D.createElement('div')); D.body.appendChild(f); C.flexGap = f.scrollHeight === 1; D.body.removeChild(f);
    return C.flexGap;
  }

  // ---------- quality tiers ----------
  // standard: everything. compat: the same game with fewer moving effects and a still picture in place of the film.
  // basic: no animation at all, every state drawn at once. Chosen from what the browser showed it can do, and from how
  // fast it draws; the table can override it from the Menu, or with ?tier=standard|compat|basic.
  var TIERS = ['standard', 'compat', 'basic'];
  B.tierOf = function () {
    var forced = TIERS.indexOf(q.tier) >= 0 ? q.tier : TIERS.indexOf(store.get('gc-tier')) >= 0 ? store.get('gc-tier') : '';
    if (q.tier && TIERS.indexOf(q.tier) >= 0) store.set('gc-tier', q.tier);
    if (q.tier === 'auto') { store.set('gc-tier', 'auto'); forced = ''; }
    B.tierForced = forced;
    if (forced) return forced;
    // Page features an older browser lacks are filled in or stepped around elsewhere; they say nothing about how well
    // a television draws or plays video. So every screen starts with the full experience, and steps down only if it
    // shows, by the frames it actually draws, that it cannot keep up.
    if (!C.webAnimations || !C.grid) return 'basic';
    if (B.slow === 2) return 'basic';
    if (B.slow === 1 || (B.fps && B.fps < 24)) return 'compat';
    return 'standard';
  };
  B.setTier = function (t) { store.set('gc-tier', TIERS.indexOf(t) >= 0 ? t : 'auto'); B.applyTier(); };
  B.applyTier = function () {
    var t = B.tier = B.tierOf(), h = D.documentElement;
    for (var i = 0; i < TIERS.length; i++) h.classList.toggle('tier-' + TIERS[i], TIERS[i] === t);
    h.classList.toggle('no-flexgap', C.flexGap === false); h.classList.toggle('no-aspect', !C.aspectRatio);
    if (B.onTier) { try { B.onTier(t); } catch (e) { B.err('tier', e.message); } }
    if (B.paint) B.paint();
  };
  // A short look at how fast this screen really draws: the best of three one-second counts, taken only while the page is in
  // front and in use (a page in a background tab or a hidden pane draws slowly however good the screen is). A television
  // that cannot manage 24 frames a second in any of them gets the calmer tier.
  function probeFps() {
    if (!W.requestAnimationFrame) return; var n = 0, t0 = 0, round = 0, best = 0, clean = true;
    function inFront() { return D.visibilityState !== 'hidden' && (!D.hasFocus || D.hasFocus()); }
    function tick(t) {
      if (!t0) { t0 = t; n = 0; clean = inFront(); }
      n++; if (!inFront()) clean = false;
      if (t - t0 < 1000) { W.requestAnimationFrame(tick); return; }
      if (clean) best = Math.max(best, Math.round((n - 1) / ((t - t0) / 1000)));
      t0 = 0; round++;
      if (round < 3) { W.requestAnimationFrame(tick); return; }
      if (best) { B.fps = best; B.applyTier(); } else B.note('Frame rate', 'not measured: the page was not in front');
    }
    W.requestAnimationFrame(tick);
  }
  // After that first look, frames go on being counted in two-second stretches for as long as the page is in front. Eight
  // seconds of a screen drawing fewer than 20 frames a second moves it down to Compatibility (calmer effects), and a
  // screen still below 10 after that moves to Basic. It never moves back up by itself, so it cannot flicker between
  // the two, and it never overrides a quality somebody chose by hand.
  function watchFrames() {
    if (!W.requestAnimationFrame) return; var n = 0, t0 = 0, low = 0;
    function inFront() { return D.visibilityState !== 'hidden' && (!D.hasFocus || D.hasFocus()); }
    function tick(t) {
      W.requestAnimationFrame(tick);
      if (!inFront()) { t0 = 0; return; }
      if (!t0) { t0 = t; n = 0; return; }
      n++; if (t - t0 < 2000) return;
      var fps = Math.round(n / ((t - t0) / 1000)); t0 = t; n = 0; B.fpsNow = fps;
      if (B.tierForced || !W.GC_STARTED) { low = 0; return; }
      var floor = B.tier === 'standard' ? 20 : B.tier === 'compat' ? 10 : 0;
      if (fps < floor) low++; else low = Math.max(0, low - 1);
      if (low >= 4) {
        low = 0; B.slow = B.tier === 'standard' ? 1 : 2;
        B.note('Quality', 'moved down to ' + (B.slow === 1 ? 'Compatibility' : 'Basic') + ': this screen was drawing ' + fps + ' frames a second');
        B.applyTier();
      }
    }
    W.requestAnimationFrame(tick);
  }

  // ---------- rows that lack "gap" ----------
  // Browsers before 2020 lay out a row or column of flex items with no space between them, because they do not know
  // "gap" there. The style sheets are read once and, for every rule that sets a gap, a rule that gives the same space
  // with margins is added. In a grid the old name of the property is used instead. Newer browsers skip all of this.
  // Space between the items of a row or a column, written as margins. An item counts only if something visible comes
  // before it, so a hidden first item does not push the next one in.
  function marginRule(sel, column, wraps, row, col) {
    if (wraps) return sel + ' > * { margin-right: ' + col + '; margin-bottom: ' + row + '; }';
    var later = sel + ' > :not([hidden]) ~ :not([hidden])';
    return column ? later + ' { margin-top: ' + row + '; }' : later + ' { margin-left: ' + col + '; }';
  }
  // Rules whose box is a row or a column only because another rule says so. Each is settled the first time such a box
  // is on the page and showing, by asking the browser what the box really is.
  var pending = [], lateStyle = null, lateTimer = 0, lateSeen = 0, lateAt = 0;
  function settleGaps() {
    lateTimer = 0; lateAt = Date.now(); if (!pending.length) return;
    // one question first: is any such box on the page at all? (most are not: a television never draws the phone's screens)
    var now = Date.now(), ask = [];
    for (var a = 0; a < pending.length; a++) if (!pending[a].wait || now > pending[a].wait) ask.push(pending[a].sel);
    if (!ask.length) return;
    try { if (!D.querySelector(ask.join(','))) return; } catch (e) { /* one of them is not a selector this browser knows: found below */ }
    var keep = [], add = [];
    for (var i = 0; i < pending.length; i++) {
      var p = pending[i], cs = null, kind = '', met = false;
      if (p.wait && now <= p.wait) { keep.push(p); continue; }
      try {
        var found = D.querySelectorAll(p.sel); met = found.length > 0;
        for (var j = 0; j < found.length && j < 6 && !kind; j++) { cs = W.getComputedStyle(found[j]); if (cs.display === 'flex' || cs.display === 'inline-flex') kind = 'flex'; else if (cs.display === 'grid' || cs.display === 'inline-grid') kind = 'grid'; }
      } catch (e) { kind = 'bad'; }
      if (!kind) { if (met) p.wait = now + 5000; keep.push(p); continue; } // there, but hidden or not laid out as a row yet: look again in a while
      if (kind !== 'flex') continue;
      var rule = marginRule(p.sel, /column/.test(cs.flexDirection), cs.flexWrap && cs.flexWrap !== 'nowrap', p.row, p.col);
      add.push(p.media.map(function (w) { return w + ' { '; }).join('') + rule + p.media.map(function () { return ' }'; }).join(''));
    }
    pending = keep;
    if (add.length) {
      // before the rules that state "margin: auto" again, so those still win
      if (!lateStyle) { lateStyle = D.createElement('style'); lateStyle.setAttribute('data-gapfill-late', ''); var first = D.querySelector('style[data-gapfill-auto]'); if (first) D.head.insertBefore(lateStyle, first); else D.head.appendChild(lateStyle); }
      lateStyle.appendChild(D.createTextNode(add.join('\n') + '\n')); lateSeen += add.length;
      B.note('gapfill', B.gapTotal + ' rules given margins in place of gap, ' + lateSeen + ' more settled on the page');
    }
    if (!pending.length && B.gapWatch) { try { B.gapWatch.disconnect(); } catch (e) { /* ignore */ } B.gapWatch = null; }
  }
  // at most one look every 300 ms, however often the page changes
  B.settleGaps = function () { if (pending.length && !lateTimer) lateTimer = setTimeout(settleGaps, Math.max(30, 300 - (Date.now() - lateAt))); };
  function gapFill() {
    if ((C.flexGap !== false && C.gapProp) || B.gapFilled) return; B.gapFilled = true;
    var links = D.querySelectorAll('link[rel="stylesheet"]'), left = links.length, out = [], autos = [], total = 0;
    function done() {
      if (--left > 0) return;
      // Placed after the game's own style sheets, so a plain "margin: 0" on a child does not cancel the space. A margin
      // the game sets to "auto" on purpose (to push a button to the far side) is then stated again, so it still wins.
      var st = D.createElement('style'); st.setAttribute('data-gapfill', ''); st.textContent = out.join('\n'); D.head.appendChild(st);
      var au = D.createElement('style'); au.setAttribute('data-gapfill-auto', ''); au.textContent = autos.join('\n'); D.head.appendChild(au);
      B.gapTotal = total; B.gapPending = function () { return pending.map(function (p) { return p.sel; }); };
      B.note('gapfill', total + ' rules given margins in place of gap' + (pending.length ? ', ' + pending.length + ' to settle on the page' : ''));
      if (pending.length) {
        settleGaps();
        if (W.MutationObserver && pending.length) { B.gapWatch = new W.MutationObserver(B.settleGaps); B.gapWatch.observe(D.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
      }
    }
    function read(text) {
      text = text.replace(/\/\*[\s\S]*?\*\//g, '');
      // every rule body that holds no nested braces, with the @media and @supports blocks it sits inside
      var re = /(@[a-zA-Z-]+[^{;}]*)\{|([^{}@;]+)\{([^{}]*)\}|\}/g, m, stack = [], all = [], flexSel = {}, colSel = {}, wrapSel = {};
      while ((m = re.exec(text))) {
        if (m[1]) { stack.push(m[1].trim()); continue; }
        if (!m[2]) { stack.pop(); continue; }
        var plain = true; for (var a = 0; a < stack.length; a++) if (!/^@(media|supports)/.test(stack[a])) plain = false;
        if (!plain) continue; // inside @keyframes, @font-face and the like
        var body = m[3], sels = m[2].split(',');
        all.push([stack.slice(), m[2], body]);
        // margins set to auto on purpose, side by side
        var am = /(?:^|[;\s])margin\s*:\s*([^;]+)/.exec(body), sides = [];
        if (am) { var v = am[1].replace('!important', '').trim().split(/\s+/), t = v[0], r = v[1] || t, bm = v[2] || t, l = v[3] || r; if (t === 'auto') sides.push('top'); if (r === 'auto') sides.push('right'); if (bm === 'auto') sides.push('bottom'); if (l === 'auto') sides.push('left'); }
        var side = /(?:^|[;\s])margin-(left|right|top|bottom)\s*:\s*auto/g, sm; while ((sm = side.exec(body))) if (sides.indexOf(sm[1]) < 0) sides.push(sm[1]);
        if (sides.length) autos.push(stack.map(function (w) { return w + ' { '; }).join('') + m[2].trim() + ' { ' + sides.map(function (x) { return 'margin-' + x + ': auto !important;'; }).join(' ') + ' }' + stack.map(function () { return ' }'; }).join(''));
        for (var i = 0; i < sels.length; i++) {
          var s = sels[i].trim();
          if (/display\s*:\s*(inline-)?flex/.test(body)) flexSel[s] = 1;
          if (/flex-direction\s*:\s*column|flex-flow\s*:[^;]*column/.test(body)) colSel[s] = 1; else if (/flex-direction\s*:\s*row/.test(body)) colSel[s] = 0;
          if (/flex-wrap\s*:\s*wrap|flex-flow\s*:[^;]*wrap/.test(body)) wrapSel[s] = 1;
        }
      }
      for (var k = 0; k < all.length; k++) {
        var b2 = all[k][2], g = /(?:^|[;\s])gap\s*:\s*([^;]+)/.exec(b2), rg = /(?:^|[;\s])row-gap\s*:\s*([^;]+)/.exec(b2), cg = /(?:^|[;\s])column-gap\s*:\s*([^;]+)/.exec(b2);
        if (!g && !rg && !cg) continue;
        var parts = g ? g[1].replace('!important', '').trim().split(/\s+(?![^(]*\))/) : [], row = (rg ? rg[1] : parts[0] || '0').replace('!important', '').trim(), col = (cg ? cg[1] : parts[1] || parts[0] || '0').replace('!important', '').trim();
        var list = all[k][1].split(','), rules = [];
        for (var j = 0; j < list.length; j++) {
          var sel = list[j].trim(); if (!sel || /::|:before|:after/.test(sel)) continue;
          // the same selector with its states taken off, to find the rule that made it a flex box
          var base = sel.replace(/:(hover|focus|active|disabled|first-child|last-child|not\([^)]*\))/g, '');
          var isGrid = /display\s*:\s*(inline-)?grid|grid-template/.test(b2), isFlex = !isGrid && (flexSel[sel] || flexSel[base] || /display\s*:\s*(inline-)?flex/.test(b2));
          if (!isFlex) {
            // a grid, or a box whose kind another rule decides: the old name of the same property covers a grid, and the
            // box itself is asked later, once it is on the page, whether it is a row or a column
            if (!C.gapProp) rules.push(sel + ' { grid-gap: ' + row + ' ' + col + '; }');
            if (!isGrid && C.flexGap === false) pending.push({ sel: sel, row: row, col: col, media: all[k][0] });
            continue;
          }
          if (C.flexGap !== false) continue;
          var column = /flex-direction\s*:\s*column|flex-flow\s*:[^;]*column/.test(b2) || colSel[sel] === 1 || (colSel[sel] === undefined && colSel[base] === 1);
          var wraps = wrapSel[sel] || wrapSel[base] || /flex-wrap\s*:\s*wrap/.test(b2);
          rules.push(marginRule(sel, column, wraps, row, col));
        }
        if (!rules.length) continue;
        total += rules.length;
        var open = all[k][0].map(function (w) { return w + ' { '; }).join(''), close = all[k][0].map(function () { return ' }'; }).join('');
        out.push(open + rules.join(' ') + close);
      }
      done();
    }
    if (!left) return;
    for (var n = 0; n < links.length; n++) (function (href) {
      var x = new XMLHttpRequest(); x.open('GET', href); x.onload = function () { try { read(x.responseText); } catch (e) { B.err('gapfill', e.message); done(); } }; x.onerror = done; x.send();
    })(links[n].href);
  }

  // ---------- 4. a plain message instead of an empty screen ----------
  B.fail = function (why, opts) {
    opts = opts || {};
    if (B.failed && !opts.force) return; B.failed = why;
    B.at('failed', why);
    var run = function () {
      var old = D.getElementById('gc-fail'); if (old) old.parentNode.removeChild(old);
      var el = D.createElement('div'); el.id = 'gc-fail'; el.setAttribute('role', 'alertdialog');
      var btn = function (id, label) { return '<button type="button" id="' + id + '">' + label + '</button>'; };
      el.innerHTML = '<div class="gc-fail-card"><h1>M\u00f6bius could not ' + (opts.what || 'start') + '</h1><p class="why"></p><p class="more"></p><div class="acts">' + btn('gc-fail-retry', 'Try again') + (opts.local ? btn('gc-fail-local', 'Play on one screen') : '') + (opts.home ? btn('gc-fail-home', 'Back to the menu') : '') + btn('gc-fail-debug', 'Show diagnostics') + '</div><p class="ver"></p></div>';
      el.querySelector('.why').textContent = why;
      el.querySelector('.more').textContent = opts.more || (C.modules ? 'Nothing was lost. If it keeps happening, turn on the diagnostics, take a photo of the screen and send it over.' : 'This browser is too old to run the game. Open this page on a laptop, tablet or phone instead and show that screen on the television.');
      el.querySelector('.ver').textContent = 'Build ' + B.build + ' \u00b7 stage ' + B.stage;
      D.body.appendChild(el);
      D.getElementById('gc-fail-retry').onclick = function () { if (opts.retry) { el.parentNode.removeChild(el); B.failed = null; opts.retry(); } else location.reload(); };
      if (opts.local) D.getElementById('gc-fail-local').onclick = function () { el.parentNode.removeChild(el); B.failed = null; opts.local(); };
      if (opts.home) D.getElementById('gc-fail-home').onclick = function () { el.parentNode.removeChild(el); B.failed = null; opts.home(); };
      D.getElementById('gc-fail-debug').onclick = function () { B.debug = true; store.set('gc-debug', 'on'); B.paint(); };
      try { D.getElementById('gc-fail-retry').focus(); } catch (e) { /* ignore */ }
    };
    if (D.body) run(); else D.addEventListener('DOMContentLoaded', run);
  };
  B.clearFail = function () { var el = D.getElementById('gc-fail'); if (el) el.parentNode.removeChild(el); B.failed = null; };
  // The game says when it has started. If it has not after 12 seconds, the screen says so and offers a way on.
  setTimeout(function () { if (!W.GC_STARTED) B.fail(C.modules ? 'The game took too long to load.' : 'This browser cannot run the game.', { more: C.modules ? 'Check this screen\u2019s internet connection, then try again.' : '' }); }, 12000);

  // ---------- 5. diagnostics on the screen ----------
  var panel = null;
  B.report = function () {
    var v = W.visualViewport, lines = [];
    var yes = function (b) { return b ? 'yes' : 'NO'; };
    lines.push(['Build', B.build + '   tier: ' + (B.tier || '?') + (B.tierForced ? ' (set by hand)' : ' (auto)') + (B.fps ? '   ' + B.fps + ' fps' : '')]);
    lines.push(['Browser', navigator.userAgent]);
    lines.push(['Screen', W.innerWidth + ' x ' + W.innerHeight + ' window, ' + (W.screen ? screen.width + ' x ' + screen.height : '?') + ' screen, pixel ratio ' + (W.devicePixelRatio || 1) + (v ? ', visible ' + Math.round(v.width) + ' x ' + Math.round(v.height) : '')]);
    lines.push(['Stage', B.stage + '   (' + ((Date.now() - B.t0) / 1000).toFixed(1) + ' s since load)']);
    lines.push(['Steps', B.stages.slice(-8).map(function (s) { return (s[0] / 1000).toFixed(1) + 's ' + s[1] + (s[2] ? ' [' + s[2] + ']' : ''); }).join('  >  ')]);
    lines.push(['Can do', 'modules ' + yes(C.modules) + ' \u00b7 aspect-ratio ' + yes(C.aspectRatio) + ' \u00b7 inset ' + yes(C.inset) + ' \u00b7 flex gap ' + (C.flexGap === null ? '?' : yes(C.flexGap)) + ' \u00b7 min() ' + yes(C.cssMin) + ' \u00b7 color-mix ' + yes(C.colorMix) + ' \u00b7 animations ' + yes(C.webAnimations) + ' \u00b7 ResizeObserver ' + yes(C.resizeObserver) + ' \u00b7 ?. ' + yes(C.optionalChaining) + ' \u00b7 WebSocket ' + yes(C.webSocket) + ' \u00b7 MediaSource ' + yes(C.mediaSource) + ' \u00b7 storage ' + yes(C.storage) + ' \u00b7 H.264 ' + (C.video.h264 || 'NO') + ' \u00b7 HLS ' + (C.video.hls || 'no')]);
    if (filled.length) lines.push(['Filled in', filled.join(', ')]);
    var keys = Object.keys(B.notes); for (var i = 0; i < keys.length; i++) lines.push([keys[i].charAt(0).toUpperCase() + keys[i].slice(1), String(B.notes[keys[i]])]);
    lines.push(['Errors', B.errors.length ? B.errors.slice(-6).map(function (e) { return '[' + e.stage + '] ' + e.text + (e.where ? ' @' + e.where : '') + (e.n > 1 ? ' x' + e.n : ''); }).join('  |  ') : 'none']);
    lines.push(['Failed files', B.assets.length ? B.assets.slice(-6).map(function (a) { return a.tag + ' ' + a.url; }).join('  |  ') : 'none']);
    return lines;
  };
  B.paint = function () {
    if (!B.debug || !D.body) return;
    if (!panel) {
      panel = D.createElement('div'); panel.id = 'gc-debug'; D.body.appendChild(panel);
      panel.addEventListener('click', function (e) { if (e.target && e.target.getAttribute('data-x') === 'close') { B.debug = false; store.set('gc-debug', 'off'); panel.parentNode.removeChild(panel); panel = null; } });
    }
    var rows = B.report(), html = '<div class="gc-debug-head"><b>M\u00f6bius diagnostics</b><span>Photograph this screen. No passwords or keys are shown.</span><button type="button" data-x="close">Hide</button></div><dl>';
    for (var i = 0; i < rows.length; i++) html += '<dt>' + rows[i][0] + '</dt><dd>' + String(rows[i][1]).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</dd>';
    panel.innerHTML = html + '</dl>';
  };
  setInterval(function () { if (B.debug) B.paint(); }, 1000);

  // ---------- a remote control is a keyboard with four arrows ----------
  // Up, down, left and right move to the nearest button in that direction; OK presses it; Back closes what is open.
  // The first arrow press switches the focus ring on, so a mouse or touch user never sees it.
  var KEY = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 10009: 'back', 461: 'back', 27: 'back', 8: 'back' };
  function focusables() {
    var all = D.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), summary'), out = [];
    // while a sheet or dialog is open, only what is inside the topmost one can be reached
    var scopeSel = '#gc-fail, .qrsheet:not([hidden]), .rulesheet:not([hidden]), .homesheet:not([hidden]), .notice:not([hidden]), .sheet:not([hidden])', scopes = D.querySelectorAll(scopeSel), scope = scopes.length ? scopes[scopes.length - 1] : null;
    for (var i = 0; i < all.length; i++) {
      var el = all[i]; if (el.disabled || el.getAttribute('aria-hidden') === 'true') continue;
      if (scope && !scope.contains(el)) continue;
      var r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
      if (r.bottom < 0 || r.right < 0 || r.top > W.innerHeight || r.left > W.innerWidth) continue;
      var cs = W.getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') continue;
      // something drawn over it (a film, a sheet) means it cannot be pressed
      var top = D.elementFromPoint(Math.min(W.innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(W.innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;
      out.push({ el: el, r: r, x: r.left + r.width / 2, y: r.top + r.height / 2 });
    }
    return out;
  }
  B.focusFirst = function () { var list = focusables(), want = D.querySelector('[data-autofocus]'); for (var i = 0; i < list.length; i++) if (list[i].el === want) { try { want.focus(); } catch (e) { /* ignore */ } return; } if (list.length) { try { list[0].el.focus(); } catch (e2) { /* ignore */ } } };
  function move(dir) {
    var list = focusables(); if (!list.length) return false;
    var cur = null, a = D.activeElement; for (var i = 0; i < list.length; i++) if (list[i].el === a) cur = list[i];
    if (!cur) { B.focusFirst(); return true; }
    var best = null, bestScore = Infinity;
    for (var j = 0; j < list.length; j++) {
      var c = list[j]; if (c === cur) continue;
      var dx = c.x - cur.x, dy = c.y - cur.y, along, across;
      if (dir === 'left') { along = -dx; across = Math.abs(dy); } else if (dir === 'right') { along = dx; across = Math.abs(dy); } else if (dir === 'up') { along = -dy; across = Math.abs(dx); } else { along = dy; across = Math.abs(dx); }
      // it must lie in that direction: its near edge past this one's centre
      var edge = dir === 'left' ? cur.x - c.r.right : dir === 'right' ? c.r.left - cur.x : dir === 'up' ? cur.y - c.r.bottom : c.r.top - cur.y;
      if (along <= 2 || edge < -2) continue;
      // overlapping in the other axis counts as straight ahead
      var overlap = dir === 'left' || dir === 'right' ? Math.min(c.r.bottom, cur.r.bottom) - Math.max(c.r.top, cur.r.top) : Math.min(c.r.right, cur.r.right) - Math.max(c.r.left, cur.r.left);
      var score = along + (overlap > 0 ? 0 : across * 2.5);
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (best) { try { best.el.focus(); if (best.el.scrollIntoView && (best.r.top < 0 || best.r.bottom > W.innerHeight)) best.el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }
    return !!best;
  }
  // Full screen, under whichever name this browser gives it (televisions before 2021 only know the prefixed ones).
  B.fs = (function () {
    var el = D.documentElement;
    var ask = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    var leave = D.exitFullscreen || D.webkitExitFullscreen || D.webkitCancelFullScreen || D.mozCancelFullScreen || D.msExitFullscreen;
    function on() { return !!(D.fullscreenElement || D.webkitFullscreenElement || D.webkitCurrentFullScreenElement || D.mozFullScreenElement || D.msFullscreenElement); }
    function changed() { el.classList.toggle('is-full', on()); if (B.fs.onChange) { try { B.fs.onChange(on()); } catch (e) { B.err('fullscreen', e.message); } } }
    var names = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'];
    for (var i = 0; i < names.length; i++) D.addEventListener(names[i], changed);
    return {
      can: !!ask, on: on, onChange: null,
      toggle: function () {
        if (!ask) return false;
        try { var r = on() ? (leave && leave.call(D)) : ask.call(el); if (r && r.then) r.then(null, function (e) { B.note('Full screen', 'refused: ' + (e && e.message)); }); return true; }
        catch (e) { B.note('Full screen', 'failed: ' + e.message); return false; }
      }
    };
  })();
  B.backs = []; // what Back should do, innermost last: each entry is a function that returns true if it handled it
  // Back, however it arrives: a remote's own Back key, Escape, or (on screens whose Back means "leave this page") a step
  // back in history that main.js catches while a table is open.
  B.back = function () {
    for (var i = B.backs.length - 1; i >= 0; i--) { var done = false; try { done = B.backs[i](); } catch (err) { B.err('back', err.message); } if (done) { B.backAt = Date.now(); return true; } }
    return false;
  };
  D.addEventListener('keydown', function (e) {
    var k = KEY[e.keyCode]; if (!k) return;
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (k === 'back') {
      if (typing && e.keyCode === 8) return;
      if (e.keyCode === 8 && !C.tv) return; // on a computer, Backspace is not "back"
      if (B.back()) e.preventDefault();
      return;
    }
    if (k === 'ok') return; // Enter already presses the focused button
    if (typing && (k === 'left' || k === 'right')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!D.documentElement.classList.contains('dpad')) { D.documentElement.classList.add('dpad'); B.dpad = true; }
    if (move(k)) e.preventDefault();
  });
  var noRing = function () { if (B.dpad) { B.dpad = false; D.documentElement.classList.remove('dpad'); } };
  D.addEventListener('mousemove', function (e) { if (e.movementX || e.movementY) noRing(); }); D.addEventListener('touchstart', noRing, true);

  // ---------- start ----------
  function ready() {
    var m = D.querySelector('script[src*="js/main.js"]'), v = m && /[?&]v=([0-9a-zA-Z]+)/.exec(m.getAttribute('src') || ''); if (v) B.build = v[1];
    measureFlexGap(); B.applyTier(); gapFill(); probeFps(); watchFrames(); B.at('page ready'); B.paint();
    if (!C.modules) B.fail('This browser cannot run the game.');
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', ready); else ready();
})();
