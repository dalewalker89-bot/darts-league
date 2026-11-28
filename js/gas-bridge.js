/* google.script.run emulation for the static (GitHub Pages) front end.
 *
 * The pages were written for Apps Script, where they call
 *   google.script.run.withSuccessHandler(ok).withFailureHandler(bad).someServerFn(a, b)
 * This file provides the same chain, but sends the call to the Apps Script web
 * app as a JSON POST: { fn: 'someServerFn', args: [a, b] }
 * and expects back { ok: true, result } or { ok: false, error }.
 *
 * Content-Type is text/plain on purpose: it is a CORS "simple request", so the
 * browser sends no preflight (Apps Script cannot answer OPTIONS). The POST is
 * answered with a 302 to googleusercontent.com, which fetch follows.
 */
(function () {
  'use strict';
  var cfg = window.MWDL_CONFIG || {};

  function post(fn, args) {
    var url = cfg.apiUrl;
    if (!url || /^PASTE_/.test(url)) {
      return Promise.reject(new Error('The app is not connected to a server yet (config.js apiUrl is not set).'));
    }
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, cfg.requestTimeoutMs || 45000) : null;
    return fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, args: args }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('Server answered ' + res.status + '.');
      return res.text();
    }).then(function (txt) {
      var j;
      try { j = JSON.parse(txt); } catch (e) { throw new Error('The server sent back something unexpected. Try again.'); }
      if (!j || j.ok !== true) throw new Error((j && j.error) || 'Server error.');
      return j.result;
    }).catch(function (e) {
      if (e && e.name === 'AbortError') throw new Error('The server took too long to answer. Try again.');
      if (e && e.name === 'TypeError') throw new Error('Could not reach the server. Check your connection.');
      throw e;
    }).then(function (v) { if (timer) clearTimeout(timer); return v; },
            function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  // Reads are safe to repeat; try once more on a network blip.
  function call(fn, args) {
    var isRead = /^get/.test(fn);
    return post(fn, args).catch(function (e) {
      if (isRead && /Could not reach|too long/.test(String(e && e.message))) return post(fn, args);
      throw e;
    });
  }

  // ── Speed: show last-known data at once, refresh behind it ─────────────
  // Apps Script needs a few seconds to read the sheet. For the handful of calls
  // listed in <html data-swr="getData,..."> the FIRST call of a page load is
  // answered from the last saved copy straight away, then the real answer
  // replaces it only if it differs. Later calls (live polling) go to the
  // network only, so a TV or phone never re-renders from stale data.
  // <html data-prefetch="getData"> starts that call at page load, so on the
  // sign-in screen the data is already on its way while the player types.
  var root = document.documentElement;
  function listAttr(n) { var v = root.getAttribute(n); return v ? v.split(',').map(function (x) { return x.trim(); }) : []; }
  var swr = {}; listAttr('data-swr').forEach(function (f) { swr[f] = true; });
  var firstDone = {};
  var prefetched = {};
  function ckey(fn) { return 'mwdl:' + (cfg.apiUrl || '') + ':' + fn; }
  function cacheGet(fn) { try { var v = localStorage.getItem(ckey(fn)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function cachePut(fn, v) { try { localStorage.setItem(ckey(fn), JSON.stringify(v)); } catch (e) {} }
  listAttr('data-prefetch').forEach(function (f) {
    if (!/^PASTE_/.test(cfg.apiUrl || 'PASTE_')) { prefetched[f] = call(f, []); prefetched[f].catch(function () {}); }
  });

  function Runner(ok, bad, user) { this._ok = ok; this._bad = bad; this._user = user; }
  Runner.prototype.withSuccessHandler = function (f) { return new Runner(f, this._bad, this._user); };
  Runner.prototype.withFailureHandler = function (f) { return new Runner(this._ok, f, this._user); };
  Runner.prototype.withUserObject    = function (o) { return new Runner(this._ok, this._bad, o); };

  function run(t, name, args) {
    var ok = function (v) { if (typeof t._ok === 'function') t._ok(v, t._user); };
    var bad = function (e) {
      if (typeof t._bad === 'function') t._bad(e, t._user);
      else if (window.console) console.error('[server] ' + name + ' failed:', e);
    };
    if (swr[name] && !firstDone[name] && (!args || !args.length)) {
      firstDone[name] = true;
      var cached = cacheGet(name);
      var net = prefetched[name] || call(name, []);
      delete prefetched[name];
      if (cached !== null) setTimeout(function () { ok(cached); }, 0);
      net.then(function (res) {
        var changed = cached === null || JSON.stringify(res) !== JSON.stringify(cached);
        cachePut(name, res);
        if (changed) ok(res);
      }, function (err) {
        if (cached === null) bad(err);
        else if (window.console) console.warn('[server] ' + name + ' refresh failed, showing saved copy:', err);
      });
      return;
    }
    call(name, args).then(ok, bad);
  }

  function makeRunner(r) {
    return new Proxy(r, {
      get: function (t, name) {
        if (name in t) {
          var v = t[name];
          if (typeof v === 'function' && /^with/.test(String(name))) {
            return function () { return makeRunner(v.apply(t, arguments)); };
          }
          return v;
        }
        if (typeof name !== 'string' || name === 'then') return undefined;
        return function () { run(t, name, Array.prototype.slice.call(arguments)); };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = makeRunner(new Runner(null, null, undefined));
})();
