/* BURTSA Portfolio Android bridge.
   Provides window.BurtsaNative (same contract as the Electron preload) on top of
   the native BurtsaAndroid JavascriptInterface, plus blob-download and print
   handling that WebView does not provide by itself. */
(function () {
  'use strict';
  const A = window.BurtsaAndroid;
  let nextId = 1;
  const pending = new Map();

  window.__burtsaRelayResolve = function (id, json) {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    try { p.resolve(JSON.parse(json)); } catch (e) { p.reject(e); }
  };
  window.__burtsaRelayReject = function (id, message) {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    p.reject(new Error(message || 'Consulta externa no disponible.'));
  };
  // In-app update download/install shares the pending-promise table.
  window.__burtsaUpdateResolve = window.__burtsaRelayResolve;
  window.__burtsaUpdateReject = window.__burtsaRelayReject;

  function check(result) {
    if (typeof result === 'string' && result.startsWith('ERROR:')) {
      throw new Error(result.slice(6) || 'Operación local no disponible.');
    }
    return result;
  }

  window.BurtsaNative = {
    platform: 'android',
    versionName: function () {
      return typeof A.versionName === 'function' ? A.versionName() : '';
    },
    // Downloads the APK natively (exact GitHub release asset, SHA-256 checked
    // when GitHub provides a digest) and opens the system installer.
    // Resolves 'installing' or 'needs-permission' (unknown-sources setting).
    installUpdate: function (url, name, digest) {
      return new Promise(function (resolve, reject) {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        try {
          A.installUpdate(id, String(url), String(name), String(digest || ''));
        } catch (e) {
          pending.delete(id);
          reject(e);
        }
      });
    },
    openInstallSettings: function () {
      if (typeof A.openInstallSettings === 'function') check(A.openInstallSettings());
    },
    load: function () {
      const raw = A.load();
      return raw === '' || raw === null || raw === undefined ? null : check(raw);
    },
    save: function (raw) { check(A.save(String(raw))); },
    backupForUpdate: function () { check(A.backupForUpdate()); },
    openData: async function () { check(A.openData()); },
    quit: async function () { A.quit(); },
    secretAvailable: function () { return typeof A.secretAvailable === 'function' && A.secretAvailable() === true; },
    secretEncrypt: function (plain) { return check(A.secretEncrypt(String(plain))); },
    secretDecrypt: function (cipher) { return check(A.secretDecrypt(String(cipher))); },
    notificationStatus: function () { return typeof A.notificationStatus === 'function' ? A.notificationStatus() : 'unavailable'; },
    requestNotifications: function () { return typeof A.requestNotifications === 'function' ? A.requestNotifications() : 'unavailable'; },
    notifyAlerts: function (title, body, tag) { return typeof A.notifyAlerts === 'function' && A.notifyAlerts(String(title), String(body), String(tag)) === true; },
    relay: function (req) {
      return new Promise(function (resolve, reject) {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        try {
          A.relay(id, JSON.stringify(req));
        } catch (e) {
          pending.delete(id);
          reject(e);
        }
      });
    }
  };

  // WebView cannot download blob:/data: URLs by itself: intercept export
  // links (JSON backups, CSV reports, templates) and hand the bytes to native
  // code, which saves them in the Downloads folder.
  document.addEventListener('click', function (event) {
    const a = event.target && event.target.closest ? event.target.closest('a[download]') : null;
    if (!a) return;
    const href = a.href || '';
    if (!href.startsWith('blob:') && !href.startsWith('data:')) return;
    event.preventDefault();
    const name = a.getAttribute('download') || 'burtsa-descarga';
    fetch(href)
      .then(r => r.blob())
      .then(blob => blob.arrayBuffer().then(buf => ({ blob, buf })))
      .then(({ blob, buf }) => {
        const bytes = new Uint8Array(buf);
        let binary = '';
        const CHUNK = 0x8000;
        for (let i = 0; i < bytes.length; i += CHUNK) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
        }
        check(A.saveFile(name, blob.type || 'application/octet-stream', btoa(binary)));
      })
      .catch(err => {
        try { alert('No se pudo guardar el archivo: ' + (err && err.message ? err.message : err)); } catch (_) {}
      });
  }, true);

  // Route window.print() to the Android print framework.
  window.print = function () {
    try { A.printPage(); } catch (_) {}
  };
})();
