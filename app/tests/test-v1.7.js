// Tes headless v1.7 — empat hal:
//  (1) Lanjutkan Menonton: strip resume di Beranda dari riwayat (satu
//      kartu per seri, terbaru dulu, maks. 8, ketuk = langsung nonton
//      episode terakhir).
//  (2) Tandai episode sudah ditonton: centang ✓ + redup di daftar episode
//      (detail biasa + NimeGami) untuk episode yang ada di riwayat.
//  (3) Hapus riwayat: konfirmasi dua ketuk (label tombol berubah 5 detik).
//  (4) Hapus pilihan: mode Pilih di halaman Riwayat (checkbox, Pilih semua,
//      Hapus yang dipilih — dua ketuk juga).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.7.js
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
function nimegamiData() {
  return {
    title: 'NG Anime', thumbnail: '', synopsis: '', genres: [],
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
function seedHistory(entries) { sandbox.storeJsonSet('va_history', entries); }

(async function () {
  console.log('== Statis: helper + markup v1.7 ==');
  check('helper watchedEps/resumeList/epNumberFromParam/resumeCardHtml ada',
    typeof sandbox.watchedEps === 'function' && typeof sandbox.resumeList === 'function' &&
    typeof sandbox.epNumberFromParam === 'function' && typeof sandbox.resumeCardHtml === 'function');
  check('helper konfirmasi + pilih hapus ada',
    typeof sandbox.confirmTwice === 'function' && typeof sandbox.clearHistory === 'function' &&
    typeof sandbox.toggleHistorySelect === 'function' && typeof sandbox.toggleHistoryPick === 'function' &&
    typeof sandbox.toggleHistoryPickAll === 'function' && typeof sandbox.deleteSelectedHistory === 'function');
  check('renderHomeBody memuat seksi Lanjutkan Menonton',
    appJs.indexOf('Lanjutkan Menonton') >= 0 && appJs.indexOf('resumeList()') >= 0);
  check('daftar episode memakai class watched + ✓',
    appJs.indexOf("ep-item' + (isWatched ? ' watched' : '')") >= 0 &&
    appJs.indexOf("(isWatched ? '✓' : '▶')") >= 0);
  check('renderHistory punya mode Pilih + checkbox + Hapus yang dipilih',
    appJs.indexOf('toggleHistorySelect()') >= 0 && appJs.indexOf('hist-check') >= 0 &&
    appJs.indexOf('Hapus yang dipilih') >= 0 && appJs.indexOf('toggleHistoryPickAll()') >= 0);
  check('tombol hapus (Riwayat + Pengaturan) memanggil clearHistory(this)',
    appJs.indexOf('onclick="clearHistory(this)"') >= 0 &&
    (appJs.match(/clearHistory\(this\)/g) || []).length === 2);
  check('CSS: .ep-item.watched + .hist-check + .danger-armed ada',
    appCss.indexOf('.ep-item.watched') >= 0 && appCss.indexOf('.hist-check') >= 0 &&
    appCss.indexOf('.danger-armed') >= 0);

  console.log('== Unit: epNumberFromParam + watchedEps + resumeList ==');
  check('slug episode -> nomor', sandbox.epNumberFromParam('anoboy', 'one-piece-episode-1120-sub-indo') === '1120');
  check('Oploverz: nomor langsung', sandbox.epNumberFromParam('oploverz', '12') === '12');
  check('slug tanpa kata episode -> kosong', sandbox.epNumberFromParam('anoboy', 'one-piece') === '');
  seedHistory([
    { platform: 'anoboy', seriesSlug: 'one-piece', ep: 'one-piece-episode-1120-sub-indo', title: 'One Piece', thumbnail: 'https://x/op.jpg', ts: 1000 },
    { platform: 'anoboy', seriesSlug: 'one-piece', ep: 'one-piece-episode-1119-sub-indo', title: 'One Piece', thumbnail: 'https://x/op.jpg', ts: 900 },
    { platform: 'samehadaku', seriesSlug: 'naruto', ep: 'naruto-episode-5-sub-indo', title: 'Naruto', thumbnail: '', ts: 800 }
  ]);
  let w = sandbox.watchedEps('anoboy', 'one-piece');
  check('watchedEps memuat kedua episode One Piece',
    w['one-piece-episode-1120-sub-indo'] === true && w['one-piece-episode-1119-sub-indo'] === true);
  check('watchedEps tidak bocor ke seri lain',
    sandbox.watchedEps('samehadaku', 'one-piece')['one-piece-episode-1120-sub-indo'] !== true);
  let r = sandbox.resumeList();
  check('resumeList: satu kartu per seri (2 seri dari 3 entri)', r.length === 2, 'dapat ' + r.length);
  check('resumeList: terbaru dulu (One Piece ep 1120)',
    r[0].seriesSlug === 'one-piece' && r[0].ep === 'one-piece-episode-1120-sub-indo');

  console.log('== Integrasi: strip Lanjutkan Menonton di Beranda ==');
  sandbox.state.home = { latest: [], movieByPlatform: [], failed: [] };
  sandbox.renderHomeBody(sandbox.state.token);
  let homeHtml = viewHtml();
  check('hero Terakhir Ditonton tampil (banner + tombol Lanjut)',
    homeHtml.indexOf('class="dev-hero"') >= 0 && homeHtml.indexOf('▶ Lanjut') >= 0);
  check('kartu One Piece + Episode 1120 tampil',
    homeHtml.indexOf('One Piece') >= 0 && homeHtml.indexOf('Episode 1120') >= 0);
  check('kartu Naruto + Episode 5 tampil',
    homeHtml.indexOf('Naruto') >= 0 && homeHtml.indexOf('Episode 5') >= 0);
  check('kartu resume langsung ke watch episode terakhir',
    homeHtml.indexOf('#/watch/anoboy/one-piece?ep=one-piece-episode-1120-sub-indo') >= 0);
  sandbox.clearErrorLog && sandbox.storeJsonSet('va_history', []);
  sandbox.renderHomeBody(sandbox.state.token);
  check('tanpa riwayat, hero tampil empty-state (bukan banner resume)',
    viewHtml().indexOf('Belum ada yang ditonton') >= 0 &&
    viewHtml().indexOf('class="dev-hero"') < 0);

  console.log('== Integrasi: centang episode di detail ==');
  seedHistory([
    { platform: 'anoboy', seriesSlug: 'test-anime', ep: 'test-anime-episode-2', title: 'Test Anime', thumbnail: '', ts: 1000 }
  ]);
  sandbox.location.hash = '#/detail/anoboy/test-anime';
  sandbox.route();
  await flush();
  let detailHtml = viewHtml();
  check('episode 2 (ditonton) punya class watched + ✓',
    detailHtml.indexOf('ep-item watched') >= 0 && detailHtml.indexOf('✓') >= 0);
  check('tepat satu ✓ (hanya ep 2)',
    detailHtml.split('✓').length - 1 === 1, 'dapat ' + (detailHtml.split('✓').length - 1));
  check('episode 1 dan 3 tetap ▶',
    detailHtml.split('▶').length - 1 >= 2);

  console.log('== Integrasi: centang episode NimeGami ==');
  seedHistory([
    { platform: 'nimegami', seriesSlug: 'ng-slug', ep: '0', title: 'NG Anime — Episode 1', thumbnail: '', ts: 1000 }
  ]);
  sandbox.location.hash = '#/detail/nimegami/ng-slug';
  sandbox.route();
  await flush();
  let ngHtml = viewHtml();
  check('NimeGami ep 1 (ditonton) punya class watched + ✓',
    ngHtml.indexOf('ep-item watched') >= 0 && ngHtml.indexOf('✓') >= 0);
  check('NimeGami tepat satu ✓', ngHtml.split('✓').length - 1 === 1);

  console.log('== Integrasi: konfirmasi dua ketuk hapus semua ==');
  seedHistory([
    { platform: 'anoboy', seriesSlug: 'a', ep: 'a-episode-1', title: 'A', thumbnail: '', ts: 3 },
    { platform: 'anoboy', seriesSlug: 'b', ep: 'b-episode-1', title: 'B', thumbnail: '', ts: 2 }
  ]);
  sandbox.location.hash = '#/history';
  sandbox.route();
  await flush();
  let btn = makeEl('clear-btn');
  btn.textContent = 'Hapus riwayat';
  sandbox.clearHistory(btn);
  check('ketuk 1: label berubah, riwayat UTUH',
    btn.textContent === 'Ketuk lagi untuk hapus semua' && sandbox.getHistory().length === 2,
    'label=' + btn.textContent + ', len=' + sandbox.getHistory().length);
  sandbox.clearHistory(btn);
  check('ketuk 2: riwayat terhapus', sandbox.getHistory().length === 0);

  console.log('== Integrasi: hapus pilihan ==');
  seedHistory([
    { platform: 'anoboy', seriesSlug: 'a', ep: 'a-episode-1', title: 'A', thumbnail: '', ts: 3 },
    { platform: 'anoboy', seriesSlug: 'b', ep: 'b-episode-1', title: 'B', thumbnail: '', ts: 2 },
    { platform: 'anoboy', seriesSlug: 'c', ep: 'c-episode-1', title: 'C', thumbnail: '', ts: 1 }
  ]);
  sandbox.location.hash = '#/history';
  sandbox.route();
  await flush();
  check('mode normal: ada tombol Pilih, tanpa checkbox',
    viewHtml().indexOf('>Pilih<') >= 0 && viewHtml().indexOf('hist-check') < 0);
  sandbox.toggleHistorySelect();
  check('mode pilih: checkbox tampil + tombol Hapus yang dipilih (nonaktif)',
    viewHtml().indexOf('hist-check') >= 0 && viewHtml().indexOf('Hapus yang dipilih') >= 0);
  sandbox.toggleHistoryPick(0);
  sandbox.toggleHistoryPick(2);
  check('pilih 0 dan 2: tombol menunjukkan (2)',
    viewHtml().indexOf('Hapus yang dipilih (2)') >= 0);
  let delBtn = makeEl('del-btn');
  delBtn.textContent = 'Hapus yang dipilih (2)';
  sandbox.deleteSelectedHistory(delBtn);
  check('hapus pilihan ketuk 1: label konfirmasi, riwayat UTUH',
    delBtn.textContent === 'Ketuk lagi untuk hapus 2 item' && sandbox.getHistory().length === 3,
    'label=' + delBtn.textContent);
  sandbox.deleteSelectedHistory(delBtn);
  let rest = sandbox.getHistory();
  check('hapus pilihan ketuk 2: tersisa 1 (B, indeks tengah)',
    rest.length === 1 && rest[0].title === 'B', 'dapat ' + JSON.stringify(rest.map(function (x) { return x.title; })));
  check('setelah hapus pilihan, mode pilih mati',
    sandbox.state.historySelect.active === false);

  console.log('== Integrasi: Pilih semua ==');
  seedHistory([
    { platform: 'anoboy', seriesSlug: 'a', ep: 'a-episode-1', title: 'A', thumbnail: '', ts: 3 },
    { platform: 'anoboy', seriesSlug: 'b', ep: 'b-episode-1', title: 'B', thumbnail: '', ts: 2 }
  ]);
  sandbox.location.hash = '#/history';
  sandbox.route();
  await flush();
  sandbox.toggleHistorySelect();
  sandbox.toggleHistoryPickAll();
  check('Pilih semua: tombol menunjukkan (2)', viewHtml().indexOf('Hapus yang dipilih (2)') >= 0);
  sandbox.toggleHistoryPickAll();
  check('Pilih semua kedua kali: pilihan kosong lagi', viewHtml().indexOf('Hapus yang dipilih (2)') < 0);

  console.log('== Versi ==');
  check('APP_VERSION = 1.17-prototype', sandbox.APP_VERSION === '1.17-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 28 + versionName 1.17-prototype',
    manifest.indexOf('android:versionCode="28"') >= 0 &&
    manifest.indexOf('android:versionName="1.17-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
