// Tes headless DEV 1.20 — ensureDetail menganggap thumbnail kosong sebagai
// cache miss (perbaikan riwayat thumbnail yang tidak sembuh setelah outage):
//  (1) Entri cache sesi dengan episode_list tapi thumbnail '' -> ensureDetail
//      fetch ulang /detail dan entri cache mendapat thumbnail baru
//      (episode_list lama tetap dipakai untuk nav bila fetch gagal).
//  (2) Entri cache dengan thumbnail terisi -> tidak ada fetch (short-circuit
//      lama tetap berlaku, tidak ada request tambahan).
//  (3) Fetch /detail gagal (429) -> ensureDetail mengembalikan entri lama
//      (episode_list utuh, thumbnail tetap ''), tanpa throw; percobaan
//      tonton ulang berikutnya akan mencoba fetch lagi.
//  (4) Tanpa entri cache -> jalur dingin tetap fetch + simpan (regresi).
//  (5) Integrasi renderWatch: riwayat dengan thumbnail '' yang ditonton
//      ulang tersimpan lagi dengan thumbnail dari /detail yang baru.
// Jalankan: node tests/test-dev-6.js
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

/* ---------- stub DOM / browser (pola test-dev-4.js) ---------- */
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
function okRes(data) {
  return Promise.resolve({ ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: data })); } });
}
function errRes(status, message) {
  return Promise.resolve({ ok: false, status: status,
    text: function () { return Promise.resolve(JSON.stringify({ success: false, message: message })); } });
}
const THUMB = 'https://api.vharasc.dev/api/v1/anoboy/image/2026/10/poster.jpg';
const EPS = [
  { episode: '8', title: 'Episode 8', date: '2025-11-29', slug: 'kyouran-reijou-episode-8-subtitle-indonesia' },
  { episode: '7', title: 'Episode 7', date: '2025-11-22', slug: 'kyouran-reijou-episode-7-subtitle-indonesia' }
];
let detailCalls = 0;
function fetchStub(url) {
  const m = url.match(/\/api\/apps_v1\/([a-z]+)\/detail\/([^?]+)/);
  if (m) {
    detailCalls++;
    if (decodeURIComponent(m[2]) === 'gagal-detail') return errRes(429, 'Request limit exceeded for this API key');
    return okRes({ title: 'Kyouran Reijou', thumbnail: THUMB, episode_list: EPS });
  }
  if (url.indexOf('/api/apps_v1/anoboy/watch/') >= 0) {
    return okRes({ title: 'Kyouran Reijou', streams: [{ url: 'https://x/v.mp4', server: 'Server 1' }], downloads: [] });
  }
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

(async function () {
  const ensureDetail = sandbox.ensureDetail;
  const dc = sandbox.state.detailCache;
  const SLUG = 'kyouran-reijou-nia-liston';

  console.log('== ensureDetail(): thumbnail kosong = cache miss ==');
  dc['anoboy|' + SLUG] = { title: 'Kyouran Reijou', episode_list: EPS, thumbnail: '' };
  detailCalls = 0;
  let r = await ensureDetail('anoboy', SLUG);
  check('entri basi (thumbnail \'\') -> fetch /detail dipanggil sekali',
    detailCalls === 1, 'calls=' + detailCalls);
  check('entri cache mendapat thumbnail baru dari /detail',
    dc['anoboy|' + SLUG].thumbnail === THUMB, dc['anoboy|' + SLUG].thumbnail);
  check('episode_list tetap utuh setelah refetch',
    Array.isArray(dc['anoboy|' + SLUG].episode_list) && dc['anoboy|' + SLUG].episode_list.length === 2);
  check('ensureDetail mengembalikan entri yang sudah sembuh',
    r && r.thumbnail === THUMB);

  console.log('== ensureDetail(): thumbnail terisi = short-circuit ==');
  detailCalls = 0;
  r = await ensureDetail('anoboy', SLUG);
  check('entri sehat (thumbnail ada) -> TIDAK ada fetch tambahan',
    detailCalls === 0, 'calls=' + detailCalls);

  console.log('== ensureDetail(): fetch gagal -> entri lama dipakai, tanpa throw ==');
  dc['anoboy|gagal-detail'] = { title: 'Gagal', episode_list: EPS, thumbnail: '' };
  detailCalls = 0;
  r = await ensureDetail('anoboy', 'gagal-detail');
  check('fetch 429 tetap mencoba (1 panggilan)', detailCalls === 1, 'calls=' + detailCalls);
  check('entri lama dikembalikan (episode_list utuh untuk nav)',
    r && Array.isArray(r.episode_list) && r.episode_list.length === 2, JSON.stringify(r));
  check('thumbnail tetap \'\' (percobaan berikut akan fetch lagi)',
    dc['anoboy|gagal-detail'].thumbnail === '');

  console.log('== ensureDetail(): jalur dingin tetap bekerja ==');
  delete dc['anoboy|baru-sekali'];
  detailCalls = 0;
  r = await ensureDetail('anoboy', 'baru-sekali');
  check('tanpa entri cache -> fetch /detail sekali', detailCalls === 1, 'calls=' + detailCalls);
  check('entri baru tersimpan dengan thumbnail', r && r.thumbnail === THUMB);

  console.log('== Integrasi renderWatch: tonton ulang menyembuhkan riwayat ==');
  sandbox.storeJsonSet('va_history', [{
    platform: 'anoboy', seriesSlug: SLUG, ep: 'kyouran-reijou-episode-8-subtitle-indonesia',
    title: 'Kyouran Reijou', thumbnail: '', ts: Date.now() - 1000
  }]);
  dc['anoboy|' + SLUG] = { title: 'Kyouran Reijou', episode_list: EPS, thumbnail: '' };
  detailCalls = 0;
  sandbox.renderWatch(sandbox.state.token, 'anoboy', SLUG, { ep: 'kyouran-reijou-episode-8-subtitle-indonesia' });
  await flush(80);
  const hist = sandbox.storeJson('va_history', []);
  check('tonton ulang dari Riwayat memanggil /detail (refetch)',
    detailCalls === 1, 'calls=' + detailCalls);
  check('entri riwayat tersimpan ulang dengan thumbnail baru',
    hist.length === 1 && hist[0].thumbnail === THUMB, JSON.stringify(hist));
  check('halaman watch tetap tampil (player + server)',
    viewHtml().indexOf('Server 1') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.log('ERROR: ' + (e && e.stack || e)); process.exit(1); });
