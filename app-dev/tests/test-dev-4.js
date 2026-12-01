// Tes headless DEV 1.18 — alasan error di notice "Sebagian sumber gagal
// dimuat" (Beranda + Cari):
//  (1) failedSourcesHtml(): nama platform di-dedup (Beranda fetch Latest +
//      Movie per platform — Donghive yang gagal dua-duanya tampil sekali,
//      bukan "Donghive, Donghive"); alasan error yang berbeda ikut
//      di-dedup dan ditampilkan ("Penyebab: ..."), seperti Jelajah yang
//      menampilkan error mentah.
//  (2) Integrasi Beranda: /ongoing + /movie Donghive 429 "Request limit
//      exceeded for this API key" -> notice berisi alasannya.
//  (3) Integrasi Cari: /search Donghive 429 -> notice berisi alasannya.
// Jalankan: node tests/test-dev-4.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-dev-2.js) ---------- */
function makeEl(id) {
  const classes = new Set();
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '', hidden: false,
    parentNode: null, scrollLeft: 0,
    scrollBy: function (o) { this.scrollLeft += (o && o.left) || 0; },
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
const docStub = {
  getElementById: function (id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll: function () { return []; },
  addEventListener: function () {}
};
const lsData = { va_key: 'test-key' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};
const LIMIT_ERR = 'Request limit exceeded for this API key';
function okRes(data) {
  return Promise.resolve({ ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: data })); } });
}
function errRes(status, message) {
  return Promise.resolve({ ok: false, status: status,
    text: function () { return Promise.resolve(JSON.stringify({ success: false, message: message })); } });
}
function fetchStub(url) {
  // Donghive gagal di semua endpoint list/search (key limit habis).
  if (url.indexOf('/apps_v1/donghive/') >= 0) return errRes(429, LIMIT_ERR);
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/latest/);
  if (m) return okRes({ items: [{ title: 'Anime A', thumbnail: 'https://x/a.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', slug: 'anime-a' }], pagination: { has_next: false } });
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/ongoing/);
  if (m) return okRes({ items: [{ title: 'Anime A', thumbnail: 'https://x/a.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', slug: 'anime-a' }], pagination: { has_next: false } });
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/movie/);
  if (m) return okRes({ items: [{ title: 'Movie X', thumbnail: 'https://x/mx.jpg', slug: 'movie-x' }], pagination: { has_next: false } });
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/search/);
  if (m) return okRes({ items: [{ title: 'Slime Taoshite', thumbnail: 'https://x/s.jpg', episode: 'Episode 1', type: 'TV', status: 'Ongoing', slug: 'slime-taoshite' }], pagination: { has_next: false } });
  return okRes({ items: [], pagination: { has_next: false } });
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
  addEventListener: function () {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(appJs, sandbox);

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }
function count(str, sub) { return (str.split(sub).length - 1); }

(async function () {
  console.log('== failedSourcesHtml(): unit ==');
  const fsh = sandbox.failedSourcesHtml;
  check('daftar kosong -> string kosong',
    fsh([]) === '' && fsh(null) === '');
  check('satu gagal: nama + alasan tampil',
    fsh([{ platform: 'donghive', error: LIMIT_ERR }]).indexOf('Donghive') >= 0 &&
    fsh([{ platform: 'donghive', error: LIMIT_ERR }]).indexOf('Penyebab: ' + LIMIT_ERR) >= 0);
  const dup = fsh([
    { platform: 'donghive', error: LIMIT_ERR },
    { platform: 'donghive', error: LIMIT_ERR }
  ]);
  check('Donghive gagal 2x (Latest + Movie): nama tampil sekali',
    count(dup, 'Donghive') === 1 && dup.indexOf('Donghive, Donghive') < 0, dup);
  check('Donghive gagal 2x: alasan tampil sekali',
    count(dup, LIMIT_ERR) === 1, dup);
  const two = fsh([
    { platform: 'donghive', error: LIMIT_ERR },
    { platform: 'anoboy', error: 'Tidak bisa terhubung ke server. Periksa koneksi internet.' }
  ]);
  check('dua platform, alasan berbeda: keduanya tampil',
    two.indexOf('Donghive') >= 0 && two.indexOf('Anoboy') >= 0 &&
    two.indexOf(LIMIT_ERR) >= 0 &&
    two.indexOf('Tidak bisa terhubung ke server') >= 0, two);
  check('gagal tanpa pesan error: tanpa baris Penyebab',
    fsh([{ platform: 'donghive', error: '' }]).indexOf('Penyebab:') < 0);

  console.log('== Integrasi Beranda: Donghive 429 ==');
  sandbox.storeJsonSet('va_history', []);
  sandbox.renderHome(sandbox.state.token);
  await flush(80);
  let html = viewHtml();
  check('notice Beranda berisi alasan limit key',
    html.indexOf('Penyebab: ' + LIMIT_ERR) >= 0);
  check('notice Beranda TIDAK berisi "Donghive, Donghive"',
    html.indexOf('Donghive, Donghive') < 0);
  check('notice Beranda: "Sebagian sumber gagal dimuat:</b> Donghive."',
    html.indexOf('Sebagian sumber gagal dimuat:</b> Donghive.') >= 0);

  console.log('== Integrasi Cari: Donghive 429 ==');
  sandbox.renderSearch(sandbox.state.token, 'slime');
  await flush(80);
  html = elements['search-results'] ? elements['search-results'].innerHTML : '';
  check('notice Cari berisi alasan limit key',
    html.indexOf('Penyebab: ' + LIMIT_ERR) >= 0);
  check('notice Cari: Donghive tampil sekali',
    count(html, 'Donghive') === 1, html.slice(0, 300));

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
