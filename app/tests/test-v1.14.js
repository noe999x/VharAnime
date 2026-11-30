// Tes headless v1.14 — badge status key efektif + alasan error di notice:
//  (1) keyStatus(): pakai `status` dari /me bila ada; kalau tidak ada,
//      hitung lokal dari is_active + pemakaian vs limit + kedaluwarsa.
//      Key limit habis (1008/1000, is_active true) -> "Limit habis".
//  (2) Halaman Akun (login, /me) + kartu info key (belum login,
//      /keycheck) menampilkan badge yang benar.
//  (3) failedSourcesHtml(): alasan error tampil ("Penyebab: ..."), nama
//      platform di-dedup (Donghive gagal 2x tampil sekali) — Beranda +
//      Cari, seperti Jelajah yang menampilkan error mentah.
//  (4) Identitas rilis: 1.17-prototype / versionCode 28, IS_DEV false,
//      tanpa badge DEV.
// Jalankan: node tests/test-v1.14.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const buildSh = fs.readFileSync(path.join(__dirname, '..', 'build.sh'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.13.js) ---------- */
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
const lsData = { va_key: 'ak_test_dummy', va_token: 'tok-test' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};
const LIMIT_ERR = 'Request limit exceeded for this API key';
let meScenario = 'limit';
let kcScenario = 'limit';
function meKey() {
  const base = {
    api_key: 'ak_test_dummy', tier: 'free',
    created_at: '2026-11-25T00:00:00', expires_at: '2026-12-02T00:00:00',
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
  if (meScenario === 'limit') return Object.assign({}, base, { is_active: true, status: 'limit_exceeded', usage: { requests_this_month: 1008 } });
  if (meScenario === 'active') return Object.assign({}, base, { is_active: true, status: 'active', usage: { requests_this_month: 500 } });
  if (meScenario === 'expired') return Object.assign({}, base, { is_active: true, status: 'expired', expires_at: '2026-11-26T00:00:00', usage: { requests_this_month: 10 } });
  if (meScenario === 'inactive') return Object.assign({}, base, { is_active: false, status: 'inactive', usage: { requests_this_month: 0 } });
  return Object.assign({}, base, { is_active: true, usage: { requests_this_month: 1008 } }); // 'nostatus'
}
function kcData() {
  if (kcScenario === 'limit') return {
    valid: true, tier: 'free', user: 'dummy', monthly_requests: 1008,
    total_requests: 1008, monthly_limit: 1000, requests_per_minute: 50,
    expires_at: '2026-12-02T00:00:00', created_at: '2026-11-25T00:00:00',
    last_used: '2026-11-28T15:00:00', is_active: true
  };
  return {
    valid: true, tier: 'free', user: 'dummy', monthly_requests: 500,
    total_requests: 500, monthly_limit: 1000, requests_per_minute: 50,
    expires_at: '2026-12-02T00:00:00', created_at: '2026-11-25T00:00:00',
    last_used: '2026-11-28T15:00:00', is_active: true
  };
}
function okRes(data) {
  return Promise.resolve({ ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: data })); } });
}
function errRes(status, message) {
  return Promise.resolve({ ok: false, status: status,
    text: function () { return Promise.resolve(JSON.stringify({ success: false, message: message })); } });
}
function fetchStub(url) {
  if (url.indexOf('/auth/me') >= 0) {
    return Promise.resolve({ ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify(
        { success: true, email: 'kanza6293114@gmail.com', username: 'dummy', key: meKey() })); } });
  }
  if (url.indexOf('/keycheck') >= 0) {
    return Promise.resolve({ ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify({ success: true, data: kcData() })); } });
  }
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
  console.log('== keyStatus(): unit ==');
  const ks = sandbox.keyStatus;
  check("status 'limit_exceeded' + is_active true -> limit_exceeded",
    ks('limit_exceeded', true, 1008, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check("status 'expired' -> expired",
    ks('expired', true, 10, 1000, '2026-11-26T00:00:00') === 'expired');
  check("status 'inactive' -> inactive",
    ks('inactive', false, 0, 1000, '2026-12-02T00:00:00') === 'inactive');
  check("status 'active' -> active",
    ks('active', true, 500, 1000, '2026-12-02T00:00:00') === 'active');
  check('tanpa status: 1008/1000 -> limit_exceeded (fallback lokal)',
    ks(null, true, 1008, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check('tanpa status: 500/1000 -> active',
    ks(null, true, 500, 1000, '2026-12-02T00:00:00') === 'active');
  check('tanpa status: expires_at lewat -> expired',
    ks(null, true, 10, 1000, '2020-01-01T00:00:00') === 'expired');
  check('tanpa status: is_active false -> inactive',
    ks(null, false, 0, 1000, '2026-12-02T00:00:00') === 'inactive');

  console.log('== Halaman Akun (login): badge dari /me ==');
  meScenario = 'limit'; kcScenario = 'limit';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  let html = viewHtml();
  check('kasus Bro (1008/1000): badge "Limit habis", bukan "Key aktif"',
    html.indexOf('Limit habis') >= 0 && html.indexOf('Key aktif') < 0, html.slice(0, 400));
  check('pemakaian tetap tampil: 1008 / 1000',
    html.indexOf('1008 / 1000') >= 0);
  meScenario = 'active'; kcScenario = 'active';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('key normal (500/1000): badge "Key aktif" hijau',
    html.indexOf('Key aktif') >= 0 && html.indexOf('status-badge on') >= 0);
  meScenario = 'expired'; kcScenario = 'active';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('key kedaluwarsa: badge "Kedaluwarsa"',
    html.indexOf('Kedaluwarsa') >= 0 && html.indexOf('Key aktif') < 0);
  meScenario = 'nostatus'; kcScenario = 'limit';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('server lama tanpa field status: fallback lokal tetap "Limit habis"',
    html.indexOf('Limit habis') >= 0 && html.indexOf('Key aktif') < 0);

  console.log('== Kartu info key (belum login): badge dari /keycheck ==');
  const cardLimit = sandbox.keyInfoCardHtml({
    tier: 'free', monthly_requests: 1008, monthly_limit: 1000,
    is_active: true, expires_at: '2026-12-02T00:00:00'
  });
  check('keycheck 1008/1000 (tanpa status): kartu "Limit habis"',
    cardLimit.indexOf('Limit habis') >= 0 && cardLimit.indexOf('status-badge on') < 0);
  const cardOk = sandbox.keyInfoCardHtml({
    tier: 'free', monthly_requests: 500, monthly_limit: 1000,
    is_active: true, expires_at: '2026-12-02T00:00:00'
  });
  check('keycheck 500/1000: kartu "Aktif" hijau',
    cardOk.indexOf('>Aktif<') >= 0 && cardOk.indexOf('status-badge on') >= 0);

  console.log('== failedSourcesHtml(): unit ==');
  const fsh = sandbox.failedSourcesHtml;
  check('daftar kosong -> string kosong',
    fsh([]) === '' && fsh(null) === '');
  const dup = fsh([
    { platform: 'donghive', error: LIMIT_ERR },
    { platform: 'donghive', error: LIMIT_ERR }
  ]);
  check('Donghive gagal 2x: nama + alasan tampil sekali',
    count(dup, 'Donghive') === 1 && count(dup, LIMIT_ERR) === 1 && dup.indexOf('Donghive, Donghive') < 0, dup);
  check('gagal tanpa pesan error: tanpa baris Penyebab',
    fsh([{ platform: 'donghive', error: '' }]).indexOf('Penyebab:') < 0);

  console.log('== Integrasi Beranda + Cari: Donghive 429 ==');
  sandbox.storeJsonSet('va_history', []);
  sandbox.renderHome(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('notice Beranda berisi alasan limit key',
    html.indexOf('Penyebab: ' + LIMIT_ERR) >= 0);
  check('notice Beranda TIDAK berisi "Donghive, Donghive"',
    html.indexOf('Donghive, Donghive') < 0);
  sandbox.renderSearch(sandbox.state.token, 'slime');
  await flush(80);
  html = elements['search-results'] ? elements['search-results'].innerHTML : '';
  check('notice Cari berisi alasan limit key',
    html.indexOf('Penyebab: ' + LIMIT_ERR) >= 0);
  check('notice Cari: Donghive tampil sekali',
    count(html, 'Donghive') === 1, html.slice(0, 300));

  console.log('== Versi + identitas rilis ==');
  check('APP_VERSION = 1.17-prototype', sandbox.APP_VERSION === '1.17-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 28', sandbox.APP_VERSION_CODE === 28, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = false (cek force-update aktif)',
    sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 28 + 1.17-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="28"') >= 0 &&
    manifest.indexOf('android:versionName="1.17-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.17-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.17-prototype-armeabi-v7a.apk"') >= 0);
  check('index.html: tanpa badge DEV + judul VharAnime',
    indexHtml.indexOf('dev-badge') < 0 && indexHtml.indexOf('VharAnime Dev') < 0);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
