// Tes headless v1.12 — bug thumbnail riwayat hilang + tombol prev/next hilang:
//  (1) Nonton dari halaman detail -> riwayat tersimpan dengan thumbnail.
//      Nonton ulang dari Riwayat/Lanjutkan menonton (detailCache sesi
//      masih kosong) TIDAK BOLEH menimpa thumbnail dengan '' dan tombol
//      prev/next harus tetap muncul (detail diambil ulang bila perlu).
//  (2) addHistory: entri baru tanpa thumbnail tidak boleh menghapus
//      thumbnail yang sudah tersimpan untuk episode yang sama.
//  (3) Favorit NimeGami: thumbnail diambil dari watchCache (bukan
//      detailCache yang tidak pernah diisi untuk NimeGami).
//  (4) Versi 1.17-prototype / versionCode 28.
// Jalankan: node tests/test-v1.12.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const buildSh = fs.readFileSync(path.join(__dirname, '..', 'build.sh'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.6.js) ---------- */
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
function detailData() {
  return {
    title: 'Test Anime', thumbnail: 'https://x/poster.jpg', synopsis: '',
    rating: '', alter_title: '', metadata: {}, genres: [],
    episode_list: [
      { title: 'Test Anime Episode 1', slug: 'test-anime-episode-1', episode: '1', date: '1 Jan 2026' },
      { title: 'Test Anime Episode 2', slug: 'test-anime-episode-2', episode: '2', date: '8 Jan 2026' },
      { title: 'Test Anime Episode 3', slug: 'test-anime-episode-3', episode: '3', date: '15 Jan 2026' }
    ]
  };
}
function watchData() {
  return {
    title: 'Test Anime Episode 2',
    streams: [{ url: 'https://x/s1', server: 'Server 1' }],
    downloads: []
  };
}
function nimegamiData() {
  return {
    title: 'NG Anime', thumbnail: 'https://x/ng.jpg', synopsis: '', genres: [],
    stream_list: [
      { episode: 'Episode 1', streams: [{ quality: '720p', url: 'https://x/1' }] },
      { episode: 'Episode 2', streams: [{ quality: '720p', url: 'https://x/2' }] }
    ]
  };
}
function fetchStub(url) {
  let data = { items: [], pagination: { has_next: false } };
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/detail\/([^?&]+)/);
  if (m) data = detailData();
  m = url.match(/\/api\/apps_v1\/nimegami\/watch\/([^?&]+)/);
  if (m) data = nimegamiData();
  m = url.match(/\/api\/apps_v1\/anoboy\/watch\/([^?&]+)/);
  if (m) data = watchData();
  return Promise.resolve({
    ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: data })); }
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
  addEventListener: function () {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(appJs, sandbox);

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }

(async function () {
  console.log('== Bug v1.12: nonton ulang dari Riwayat (detailCache dingin) ==');
  // Alur normal: detail -> nonton ep 2 -> riwayat berisi thumbnail.
  sandbox.renderDetail(sandbox.state.token, 'anoboy', 'test-anime');
  await flush(60);
  check('detail mengisi detailCache (thumbnail + episode_list)',
    sandbox.state.detailCache['anoboy|test-anime'] &&
    sandbox.state.detailCache['anoboy|test-anime'].thumbnail === 'https://x/poster.jpg' &&
    sandbox.state.detailCache['anoboy|test-anime'].episode_list.length === 3);
  sandbox.renderWatch(sandbox.state.token, 'anoboy', 'test-anime', { ep: 'test-anime-episode-2' });
  await flush(60);
  let h = sandbox.getHistory();
  check('nonton pertama: riwayat tersimpan dengan thumbnail',
    h.length === 1 && h[0].thumbnail === 'https://x/poster.jpg',
    'thumbnail=' + (h[0] && h[0].thumbnail));
  check('nonton pertama: tombol prev/next muncul',
    viewHtml().indexOf('◀ Ep 1') >= 0 && viewHtml().indexOf('Ep 3 ▶') >= 0);

  // Jalur resume: buka watch langsung dari Riwayat — detailCache sesi kosong
  // (seolah aplikasi baru dibuka, tidak lewat halaman detail).
  sandbox.state.detailCache = {};
  sandbox.renderWatch(sandbox.state.token, 'anoboy', 'test-anime', { ep: 'test-anime-episode-2' });
  await flush(60);
  h = sandbox.getHistory();
  check('BUG: nonton ulang dari Riwayat tidak menghapus thumbnail riwayat',
    h.length === 1 && h[0].thumbnail === 'https://x/poster.jpg',
    'thumbnail=' + (h[0] && JSON.stringify(h[0].thumbnail)));
  check('BUG: kartu resume tetap menampilkan thumbnail',
    sandbox.resumeCardHtml(h[0]).indexOf('https://x/poster.jpg') >= 0);
  check('BUG: tombol prev/next tetap muncul saat nonton ulang dari Riwayat',
    viewHtml().indexOf('◀ Ep 1') >= 0 && viewHtml().indexOf('Ep 3 ▶') >= 0,
    'nav hilang di: ' + viewHtml().slice(0, 120));

  console.log('== addHistory: jangan timpa thumbnail tersimpan dengan kosong ==');
  sandbox.storeJsonSet('va_history', [
    { platform: 'anoboy', seriesSlug: 'test-anime', ep: 'test-anime-episode-2', title: 'Test Anime', thumbnail: 'https://x/poster.jpg', ts: 1 }
  ]);
  sandbox.addHistory({ platform: 'anoboy', seriesSlug: 'test-anime', ep: 'test-anime-episode-2', title: 'Test Anime', thumbnail: '', ts: 2 });
  h = sandbox.getHistory();
  check('addHistory tanpa thumbnail mempertahankan thumbnail lama',
    h.length === 1 && h[0].thumbnail === 'https://x/poster.jpg' && h[0].ts === 2,
    'thumbnail=' + (h[0] && JSON.stringify(h[0].thumbnail)));
  sandbox.addHistory({ platform: 'anoboy', seriesSlug: 'test-anime', ep: 'test-anime-episode-2', title: 'Test Anime', thumbnail: 'https://x/poster-baru.jpg', ts: 3 });
  h = sandbox.getHistory();
  check('addHistory dengan thumbnail baru tetap memakai yang baru',
    h.length === 1 && h[0].thumbnail === 'https://x/poster-baru.jpg');

  console.log('== Favorit NimeGami: thumbnail dari watchCache ==');
  sandbox.state.watchCache['nimegami|ng-anime'] = nimegamiData();
  sandbox.toggleFavAndRefresh('nimegami', 'ng-anime');
  let favs = sandbox.getFavs();
  check('favorit NimeGami tersimpan dengan thumbnail',
    favs.length === 1 && favs[0].thumbnail === 'https://x/ng.jpg',
    'thumbnail=' + (favs[0] && JSON.stringify(favs[0].thumbnail)));
  await flush(60);

  console.log('== Versi v1.12 ==');
  check('APP_VERSION = 1.17-prototype',
    appJs.indexOf("APP_VERSION = '1.17-prototype'") >= 0);
  check('APP_VERSION_CODE = 28',
    appJs.indexOf('APP_VERSION_CODE = 28') >= 0);
  check('index.html memuat app.js',
    indexHtml.indexOf('<script src="app.js"></script>') >= 0);
  check('AndroidManifest versionName 1.17-prototype + versionCode 28',
    manifest.indexOf('android:versionName="1.17-prototype"') >= 0 &&
    manifest.indexOf('android:versionCode="28"') >= 0);
  check('build.sh OUT = VharAnime-1.17-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.17-prototype-armeabi-v7a.apk"') >= 0);
  check('sandbox pemutar tetap 2',
    (appJs.match(/sandbox="/g) || []).length === 2);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
