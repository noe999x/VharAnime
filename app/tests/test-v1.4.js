// Tes headless v1.4 — Bug search Samehadaku: /search Samehadaku kadang
// mengembalikan judul per-episode (slug `...-episode-1120-sub-indo`) yang
// bukan seri; klik kartu itu membuka halaman detail fallback (judul = slug,
// tanpa poster, daftar episode kosong). v1.4 membuang item episode
// Samehadaku di sisi app sebelum hasil digabung — pertahanan apa pun
// kondisi API (perbaikan API-nya PR terpisah). Hanya Samehadaku yang
// difilter; platform lain tidak disentuh. Plus bukti pemutar tidak disentuh.
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.4.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.1.js) ---------- */
function makeEl(id) {
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '',
    classList: { add: function () {}, remove: function () {}, toggle: function () {} },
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
/* Hasil /search per platform — meniru data API yang dilaporkan Bro. */
function searchItems(platform) {
  if (platform === 'samehadaku') {
    return [
      { title: 'One Piece', slug: 'one-piece', thumbnail: 'https://x/op.jpg', episode: '', type: 'TV', status: 'Ongoing' },
      { title: 'One Piece Episode 1120 Sub Indo', slug: 'one-piece-episode-1120-sub-indo', thumbnail: 'https://x/op1120.jpg', episode: 'Episode 1120', type: 'TV', status: 'Ongoing' },
      { title: 'One Piece Episode 1119 Sub Indo', slug: 'one-piece-episode-1119-sub-indo', thumbnail: 'https://x/op1119.jpg', episode: 'Episode 1119', type: 'TV', status: 'Ongoing' },
      { title: 'Naruto', slug: 'naruto', thumbnail: 'https://x/naruto.jpg', episode: '', type: 'TV', status: 'Completed' }
    ];
  }
  if (platform === 'anoboy') {
    return [
      { title: 'One Piece', slug: 'one-piece', thumbnail: 'https://x/op-a.jpg', episode: '', type: 'TV', status: 'Ongoing' },
      // Judul mengandung "Episode" + angka di platform lain: HARUS tetap tampil.
      { title: 'Anime Episode 12 Special', slug: 'anime-episode-12-special', thumbnail: '', episode: 'Episode 12', type: 'TV', status: 'Ongoing' }
    ];
  }
  if (platform === 'oploverz') {
    return [
      // Slug + judul episode yang SAMA PERSIS dengan item Samehadaku,
      // tapi di platform lain: HARUS tetap tampil (filter hanya Samehadaku).
      { title: 'One Piece Episode 1120 Sub Indo', slug: 'one-piece-episode-1120-sub-indo', thumbnail: '', episode: 'Episode 1120', type: 'TV', status: 'Ongoing' }
    ];
  }
  return [];
}
function fetchStub(url) {
  let data = { items: [], pagination: { has_next: false } };
  const m = url.match(/\/api\/apps_v1\/([a-z]+)\/search/);
  if (m) data = { items: searchItems(m[1]), pagination: { has_next: false } };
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

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 15); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }
function searchHtml() { return elements['search-results'] ? elements['search-results'].innerHTML : ''; }
function mergedTitles() { return sandbox.state.search.merged.map(function (m) { return m.title; }); }

(async function () {
  console.log('== Unit: isSamehadakuEpisodeItem ==');
  const f = sandbox.isSamehadakuEpisodeItem;
  check('helper ada', typeof f === 'function');
  check('Samehadaku: slug episode + judul episode -> true',
    f('samehadaku', { slug: 'one-piece-episode-1120-sub-indo', title: 'One Piece Episode 1120 Sub Indo' }) === true);
  check('Samehadaku: slug episode saja (judul polos) -> true',
    f('samehadaku', { slug: 'x-episode-5-sub-indo', title: 'X' }) === true);
  check('Samehadaku: judul episode saja (slug seri) -> true',
    f('samehadaku', { slug: 'one-piece', title: 'One Piece Episode 1120' }) === true);
  check('Samehadaku: slug/judul huruf besar (case-insensitive) -> true',
    f('samehadaku', { slug: 'One-Piece-EPISODE-1120-sub-indo', title: 'One Piece EPISODE 1120' }) === true);
  check('Samehadaku: item seri normal -> false',
    f('samehadaku', { slug: 'one-piece', title: 'One Piece' }) === false);
  check('Samehadaku: judul tanpa angka ("Episode" saja) -> false',
    f('samehadaku', { slug: 'episode-x', title: 'Episode X' }) === false);
  check('Samehadaku: item kosong/null -> false',
    f('samehadaku', null) === false && f('samehadaku', {}) === false);
  check('Platform lain: slug + judul episode yang sama persis -> false (Anoboy)',
    f('anoboy', { slug: 'one-piece-episode-1120-sub-indo', title: 'One Piece Episode 1120 Sub Indo' }) === false);
  check('Platform lain: slug + judul episode yang sama persis -> false (Oploverz)',
    f('oploverz', { slug: 'one-piece-episode-1120-sub-indo', title: 'One Piece Episode 1120 Sub Indo' }) === false);

  console.log('== Integrasi: hasil search gabungan ==');
  sandbox.location.hash = '#/search?q=One%20Piece';
  sandbox.route();
  await flush(30);
  const titles = mergedTitles();
  check('4 kartu hasil: One Piece, Naruto, Anime Episode 12 Special, One Piece Episode 1120 (Oploverz)',
    titles.length === 4, JSON.stringify(titles));
  check('judul seri Samehadaku "One Piece" tetap muncul',
    titles.indexOf('One Piece') >= 0, JSON.stringify(titles));
  check('judul seri lain "Naruto" tetap muncul',
    titles.indexOf('Naruto') >= 0, JSON.stringify(titles));
  check('judul Anoboy mengandung "Episode 12" tetap muncul',
    titles.indexOf('Anime Episode 12 Special') >= 0, JSON.stringify(titles));
  check('item episode Oploverz tetap muncul (filter hanya Samehadaku)',
    titles.indexOf('One Piece Episode 1120 Sub Indo') >= 0, JSON.stringify(titles));
  const op = sandbox.state.search.merged.filter(function (m) { return m.title === 'One Piece'; })[0];
  check('kartu "One Piece" punya sumber Samehadaku slug seri',
    !!op && op.sources.some(function (s) { return s.platform === 'samehadaku' && s.slug === 'one-piece'; }),
    JSON.stringify(op && op.sources));
  check('kartu "One Piece" juga punya sumber Anoboy (dedup antar-platform jalan)',
    !!op && op.sources.some(function (s) { return s.platform === 'anoboy'; }));
  const opEp = sandbox.state.search.merged.filter(function (m) { return m.title === 'One Piece Episode 1120 Sub Indo'; })[0];
  check('kartu episode tersisa HANYA dari Oploverz (tanpa sumber Samehadaku)',
    !!opEp && opEp.sources.length === 1 && opEp.sources[0].platform === 'oploverz',
    JSON.stringify(opEp && opEp.sources));
  check('searchIndex tidak berisi sumber episode Samehadaku',
    !Object.keys(sandbox.state.searchIndex).some(function (k) {
      const m = sandbox.state.searchIndex[k];
      return m.sources.some(function (s) { return s.platform === 'samehadaku' && /-episode-\d+/i.test(s.slug); });
    }));
  // Kartu memakai sources[0] sebagai tautan utama — urutan platform
  // (Anoboy dulu, baru Samehadaku) membuat tautan utama ke Anoboy;
  // sumber seri Samehadaku tetap ada di item gabungan (dicek di atas).
  const html = searchHtml();
  check('HTML hasil: kartu "One Piece" menaut ke detail sumber pertama (anoboy/one-piece)',
    html.indexOf('#/detail/anoboy/one-piece') >= 0, html.slice(0, 300));
  check('HTML hasil: TIDAK ada tautan detail episode Samehadaku',
    html.indexOf('#/detail/samehadaku/one-piece-episode-') < 0);
  check('HTML hasil: tautan episode Oploverz tetap ada (bukti filter per-platform)',
    html.indexOf('#/detail/oploverz/one-piece-episode-1120-sub-indo') >= 0);
  check('penghitung hasil: "4 judul ditemukan"',
    html.indexOf('4 judul ditemukan') >= 0, html.slice(0, 200));

  console.log('== "Muat lagi": filter tetap jalan di halaman berikutnya ==');
  sandbox.searchLoadMore();
  await flush(30);
  check('setelah Muat lagi tetap 4 kartu (tidak ada episode Samehadaku masuk lewat merge)',
    mergedTitles().length === 4, JSON.stringify(mergedTitles()));
  check('setelah Muat lagi tetap tanpa tautan detail episode Samehadaku',
    searchHtml().indexOf('#/detail/samehadaku/one-piece-episode-') < 0);

  console.log('== Jalur lain: "Sumber lain" (altSources) ==');
  // findAltSources mencocokkan judul persis (normTitle) — item episode
  // ("one piece episode 1120") tidak cocok dengan judul seri ("one piece").
  sandbox.findAltSources('One Piece', 'anoboy');
  await flush(30);
  const altHtml = (elements['alt-sources'] || {}).innerHTML || '';
  check('altSources: chip Samehadaku ke slug seri ditemukan',
    altHtml.indexOf('#/detail/samehadaku/one-piece') >= 0, altHtml);
  check('altSources: TIDAK ada chip ke slug episode Samehadaku',
    altHtml.indexOf('one-piece-episode-') < 0, altHtml);

  console.log('== Pemutar video TIDAK disentuh (bukti) ==');
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2 (seperti sebelum v1.4)',
    sandboxCount === 2, 'count=' + sandboxCount);
  check('renderWatch + renderNimegamiWatch + play() masih ada',
    appJs.indexOf('function renderWatch(') >= 0 &&
    appJs.indexOf('function renderNimegamiWatch(') >= 0 &&
    appJs.indexOf('function play(btn)') >= 0);
  check('tidak ada penambahan pemutar baru (openPlayer/PlayerActivity)',
    appJs.indexOf('openPlayer') < 0 && appJs.indexOf('PlayerActivity') < 0);

  console.log('== Keamanan grep ==');
  check('tidak ada penyimpanan password di app.js',
    appJs.indexOf('va_password') < 0 && !/localStorage\.setItem\(['"]va_pass/.test(appJs));
  check('tidak ada key/token hardcoded (selain placeholder kosong)',
    !/apikey\s*=\s*['"][A-Za-z0-9]{8,}['"]/.test(appJs));

  console.log('== Versi ==');
  check('APP_VERSION = 1.18-prototype', sandbox.APP_VERSION === '1.18-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 31 + versionName 1.18-prototype',
    manifest.indexOf('android:versionCode="31"') >= 0 &&
    manifest.indexOf('android:versionName="1.18-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('ERROR:', e); process.exit(1); });
