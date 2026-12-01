// Tes headless v1.6 — tiga hal:
//  (1) Log error untuk debugging: logError/getErrorLog/clearErrorLog/
//      errorLogText, penangkap error JS + promise, pencatatan kegagalan
//      apiGet/apiAuth, tampilan log di Pengaturan (10 terbaru) + Salin/Hapus.
//  (2) Tentang: tombol "Laporkan Bug" di samping "Buka api.vharasc.dev",
//      direct ke https://t.me/vharasc lewat openExternal.
//      (v1.11: tombol dihapus dari Tentang — kontak Telegram pindah ke
//      popup pengumuman; asersi di bawah disesuaikan.)
//  (3) Klik kanan mati: contextmenu dicegat di app.js + body oncontextmenu
//      di index.html + CSS user-select none (input/textarea dikecualikan).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.6.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.5.js) ---------- */
function makeEl(id) {
  const classes = new Set();
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '', hidden: false,
    parentNode: null,
    classList: {
      add: function (c) { classes.add(c); },
      remove: function (c) { classes.delete(c); },
      toggle: function (c) { classes.has(c) ? classes.delete(c) : classes.add(c); },
      contains: function (c) { return classes.has(c); }
    },
    addEventListener: function () {}, setAttribute: function () {},
    getAttribute: function () { return ''; }
  };
}
const elements = {};
const docEvents = {};
const docStub = {
  getElementById: function (id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll: function () { return []; },
  addEventListener: function (type, fn) { docEvents[type] = fn; }
};
const lsData = { va_key: 'test-key' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};
const winEvents = {};
function fetchStub(url) {
  return Promise.resolve({
    ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: { items: [] } })); }
  });
}
const sandbox = {
  console: console,
  setTimeout: setTimeout, clearTimeout: clearTimeout,
  AbortController: AbortController, URLSearchParams: URLSearchParams,
  location: { hash: '' },
  document: docStub,
  localStorage: lsStub,
  fetch: fetchStub,
  scrollTo: function () {},
  addEventListener: function (type, fn) { winEvents[type] = fn; }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(appJs, sandbox);

(async function () {
  console.log('== Statis: log error ada ==');
  check('logError/getErrorLog/clearErrorLog/errorLogText ada',
    typeof sandbox.logError === 'function' && typeof sandbox.getErrorLog === 'function' &&
    typeof sandbox.clearErrorLog === 'function' && typeof sandbox.errorLogText === 'function');
  check('kunci va_error_log + batas 100 entri',
    appJs.indexOf("ERROR_LOG_KEY = 'va_error_log'") >= 0 && appJs.indexOf('ERROR_LOG_MAX = 100') >= 0);
  check('penangkap error JS terdaftar',
    appJs.indexOf("addEventListener('error'") >= 0 && appJs.indexOf("logError('js'") >= 0);
  check('penangkap unhandledrejection terdaftar',
    appJs.indexOf("addEventListener('unhandledrejection'") >= 0 && appJs.indexOf("logError('promise'") >= 0);
  check('apiGet mencatat HTTP non-OK + timeout + network',
    appJs.indexOf("logError('api', 'HTTP '") >= 0 &&
    appJs.indexOf("logError('api', 'timeout 30 detik'") >= 0 &&
    appJs.indexOf("logError('api', 'gagal terhubung (network)'") >= 0);
  check('apiAuth hanya mencatat 5xx + network (4xx auth = kondisi normal)',
    appJs.indexOf("if (res.status >= 500) logError('api'") >= 0);
  check('splash fallback mencatat log',
    appJs.indexOf("logError('splash'") >= 0);

  console.log('== Runtime: tulis/baca/batas/hapus log ==');
  sandbox.clearErrorLog();
  check('log kosong setelah clear', sandbox.getErrorLog().length === 0);
  sandbox.logError('api', 'HTTP 500', 'anoboy /latest');
  sandbox.logError('js', 'TypeError: x is undefined', 'app.js:123');
  let list = sandbox.getErrorLog();
  check('2 entri tersimpan', list.length === 2, 'dapat ' + list.length);
  check('entri punya ts/type/msg/extra',
    list[0].ts && list[0].type === 'api' && list[0].msg === 'HTTP 500' && list[0].extra === 'anoboy /latest');
  let text = sandbox.errorLogText();
  check('errorLogText memuat kedua entri + versi',
    text.indexOf('HTTP 500') >= 0 && text.indexOf('TypeError') >= 0 && text.indexOf('1.18-prototype') >= 0);
  check('errorLogText terbaru dulu (js di atas api)',
    text.indexOf('TypeError') < text.indexOf('HTTP 500'));
  for (let i = 0; i < 105; i++) sandbox.logError('api', 'spam ' + i);
  check('batas 100: entri lama terbuang', sandbox.getErrorLog().length === 100, 'dapat ' + sandbox.getErrorLog().length);
  check('entri tertua yang tersisa = spam 5 (0-4 terbuang)',
    sandbox.getErrorLog()[0].msg === 'spam 5', 'dapat ' + sandbox.getErrorLog()[0].msg);
  sandbox.clearErrorLog();
  check('clear mengosongkan lagi', sandbox.getErrorLog().length === 0);
  check('errorLogText saat kosong menyebut "Belum ada error tercatat"',
    sandbox.errorLogText().indexOf('Belum ada error tercatat') >= 0);

  console.log('== Integrasi: kartu Log Error di Pengaturan ==');
  sandbox.location.hash = '#/settings';
  sandbox.route();
  await new Promise(function (r) { setTimeout(r, 15); });
  const settingsHtml = elements.view ? elements.view.innerHTML : '';
  check('kartu Log Error ada di Pengaturan',
    settingsHtml.indexOf('Log Error') >= 0 && settingsHtml.indexOf('error-log-list') >= 0);
  check('tombol Salin log + Hapus log ada',
    settingsHtml.indexOf('copyErrorLog()') >= 0 && settingsHtml.indexOf('clearErrorLogUI()') >= 0);
  check('fungsi render/copy/clear UI ada',
    typeof sandbox.renderErrorLogList === 'function' &&
    typeof sandbox.copyErrorLog === 'function' && typeof sandbox.clearErrorLogUI === 'function');
  check('renderErrorLogList menulis "Belum ada error tercatat" saat kosong',
    elements['error-log-count'] && elements['error-log-count'].textContent.indexOf('Belum ada error tercatat') >= 0);
  sandbox.logError('api', 'HTTP 503', 'samehadaku /latest');
  sandbox.renderErrorLogList();
  check('renderErrorLogList menampilkan entri terbaru',
    elements['error-log-list'].innerHTML.indexOf('HTTP 503') >= 0 &&
    elements['error-log-count'].textContent.indexOf('1 entri') >= 0);
  check('entri log di-render dengan escape (tanpa HTML mentah)',
    elements['error-log-list'].innerHTML.indexOf('<script>') < 0);

  console.log('== Tentang: tombol Laporkan Bug (pindah v1.11) ==');
  check('TELEGRAM_URL = https://t.me/vharasc',
    appJs.indexOf("TELEGRAM_URL = 'https://t.me/vharasc'") >= 0);
  check('v1.11: Tentang tidak lagi berisi tombol Laporkan Bug',
    settingsHtml.slice(settingsHtml.indexOf('<h2>Tentang</h2>')).indexOf('Laporkan Bug') < 0);
  check('v1.11: Laporkan Bug pindah ke kartu Log Error, di samping Hapus log',
    settingsHtml.indexOf('Laporkan Bug') > settingsHtml.indexOf('Hapus log') &&
    settingsHtml.indexOf('Laporkan Bug') < settingsHtml.indexOf('<h2>Tentang</h2>') &&
    settingsHtml.indexOf('openExternal(TELEGRAM_URL)') >= 0);

  console.log('== Klik kanan mati ==');
  check('app.js mencegat contextmenu',
    appJs.indexOf("addEventListener('contextmenu'") >= 0 &&
    appJs.indexOf('preventDefault') >= 0);
  check('listener contextmenu terdaftar di document (runtime)',
    typeof docEvents['contextmenu'] === 'function');
  check('body index.html punya oncontextmenu="return false"',
    indexHtml.indexOf('oncontextmenu="return false"') >= 0);
  check('CSS: body user-select none + touch-callout none',
    /body\s*\{[^}]*user-select:\s*none/s.test(appCss) &&
    appCss.indexOf('-webkit-touch-callout: none') >= 0);
  check('CSS: input/textarea tetap bisa diseleksi',
    /input,\s*textarea\s*\{[^}]*user-select:\s*text/s.test(appCss));
  check('CSS: gaya .log-list/.log-entry ada',
    appCss.indexOf('.log-list') >= 0 && appCss.indexOf('.log-entry') >= 0);

  console.log('== Versi ==');
  check('APP_VERSION = 1.18-prototype', sandbox.APP_VERSION === '1.18-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 31 + versionName 1.18-prototype',
    manifest.indexOf('android:versionCode="31"') >= 0 &&
    manifest.indexOf('android:versionName="1.18-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
