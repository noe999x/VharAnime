// Tes headless v1.1 — Perbaikan 2 (Movie per-platform) & Perbaikan 3 (bug Back Jelajah)
// + cek CSS Perbaikan 1 (judul kartu tanpa clamp).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.1.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser ---------- */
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
function fetchStub(url) {
  let data;
  if (url.indexOf('/list-genre') >= 0) {
    data = { genres: [{ name: 'Action', slug: 'action' }, { name: 'Drama', slug: 'drama' }] };
  } else if (url.indexOf('/movie') >= 0) {
    data = { items: [{ title: 'Movie List Item', slug: 'm1', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }], pagination: { has_next: false } };
  } else {
    data = { items: [{ title: 'List Item', slug: 'l1', thumbnail: '', episode: 'Episode 1', type: 'TV', status: 'Ongoing' }], pagination: { has_next: false } };
  }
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

(async function () {
  console.log('== Perbaikan 1: judul kartu (CSS) ==');
  // v1.3 MENGGANTIKAN wrap penuh v1.1 atas permintaan Bro: judul dibatasi
  // 2 baris + ellipsis dengan tinggi minimum seragam agar kartu konsisten.
  const titleBlock = (appCss.match(/\.card \.title \{[^}]*\}/) || [''])[0];
  check('card .title clamp 2 baris (v1.3)', titleBlock.indexOf('-webkit-line-clamp: 2') >= 0, titleBlock);
  check('card .title tinggi minimum seragam 2 baris (v1.3)', /min-height:\s*2\.7em/.test(titleBlock), titleBlock);
  check('card .title punya overflow-wrap', titleBlock.indexOf('overflow-wrap') >= 0, titleBlock);
  check('.card .meta tetap ellipsis 1 baris',
    /\.card \.meta \{[^}]*text-overflow: ellipsis/.test(appCss));

  console.log('== Perbaikan 3: bug Back di Jelajah ==');
  // Masuk #/browse pertama kali.
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('masuk #/browse: tab = genre', sandbox.state.browse.tab === 'genre', 'tab=' + sandbox.state.browse.tab);
  check('masuk #/browse: tidak redirect (hash tetap #/browse)', sandbox.location.hash === '#/browse', 'hash=' + sandbox.location.hash);
  check('masuk #/browse: layar Jelajah ter-render', viewHtml().indexOf('Jelajah') >= 0);
  check('masuk #/browse: daftar genre termuat', (elements['genre-box'] || {}).innerHTML.indexOf('Action') >= 0);

  // Tap tab Movie -> #/list/anoboy/movie.
  sandbox.setBrowseTab('movie');
  check('tap Movie: hash jadi #/list/anoboy/movie', sandbox.location.hash === '#/list/anoboy/movie', 'hash=' + sandbox.location.hash);
  sandbox.route();
  await flush();
  check('halaman list Movie ter-render', viewHtml().indexOf('Movie — Anoboy') >= 0, viewHtml().slice(0, 80));

  // Back: #/list -> #/browse. Sebelum v1.1, renderBrowse langsung redirect lagi ke #/list.
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('Back dari list: tab kembali genre', sandbox.state.browse.tab === 'genre', 'tab=' + sandbox.state.browse.tab);
  check('Back dari list: TIDAK terpental ke #/list', sandbox.location.hash === '#/browse', 'hash=' + sandbox.location.hash);
  check('Back dari list: layar Jelajah ter-render', viewHtml().indexOf('Jelajah') >= 0);

  // Alur Ongoing: Jelajah -> Ongoing -> Back -> Jelajah.
  sandbox.setBrowseTab('ongoing');
  check('tap Ongoing: hash jadi #/list/anoboy/ongoing', sandbox.location.hash === '#/list/anoboy/ongoing', 'hash=' + sandbox.location.hash);
  sandbox.route();
  await flush();
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('Back dari Ongoing: mendarat di Jelajah, bukan list',
    sandbox.location.hash === '#/browse' && viewHtml().indexOf('Jelajah') >= 0, 'hash=' + sandbox.location.hash);

  // Nav bawah Jelajah dari halaman list (Completed Samehadaku — kasus laporan Bro).
  sandbox.location.hash = '#/list/samehadaku/completed';
  sandbox.route();
  await flush();
  check('list Completed Samehadaku ter-render', viewHtml().indexOf('Completed — Samehadaku') >= 0);
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('nav Jelajah dari list: mendarat di Jelajah (genre)',
    sandbox.location.hash === '#/browse' && sandbox.state.browse.tab === 'genre' && viewHtml().indexOf('Jelajah') >= 0);

  // Genre tetap normal: tap Genre me-render langsung tanpa navigasi.
  sandbox.setBrowseTab('genre');
  await flush();
  check('tap Genre: tetap di #/browse dan me-render Jelajah',
    sandbox.location.hash === '#/browse' && viewHtml().indexOf('Jelajah') >= 0);

  console.log('== Perbaikan 2: Movie per-platform ==');
  sandbox.state.home = {
    latest: [],
    movieByPlatform: [
      { platform: 'anoboy', items: [{ title: 'Movie Anoboy A', slug: 'ma-a', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] },
      { platform: 'samehadaku', items: [{ title: 'Movie Samehadaku B', slug: 'ms-b', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] }
    ],
    failed: []
  };
  sandbox.state.homeFilter = 'all';
  sandbox.state.homeMovieFilter = '';
  sandbox.renderHomeBody(1);
  check('default: hanya movie Anoboy (platform aktif pertama) yang tampil',
    viewHtml().indexOf('Movie Anoboy A') >= 0 && viewHtml().indexOf('Movie Samehadaku B') < 0);
  check('default: link "Lihat semua" ke #/list/anoboy/movie',
    viewHtml().indexOf('#/list/anoboy/movie') >= 0);
  check('seksi Movie punya accordion platform (anoboy + samehadaku)',
    viewHtml().indexOf('id="dev-acc-movie"') >= 0 &&
    viewHtml().indexOf('setHomeMovieFilter(\'anoboy\')') >= 0 &&
    viewHtml().indexOf('setHomeMovieFilter(\'samehadaku\')') >= 0);

  sandbox.setHomeMovieFilter('samehadaku');
  check('pilih Samehadaku: hanya movie Samehadaku yang tampil',
    viewHtml().indexOf('Movie Samehadaku B') >= 0 && viewHtml().indexOf('Movie Anoboy A') < 0);
  check('pilih Samehadaku: link "Lihat semua" ke #/list/samehadaku/movie',
    viewHtml().indexOf('#/list/samehadaku/movie') >= 0);

  // Rilisan Terbaru tetap gabungan + dedup (tidak ikut filter movie).
  sandbox.state.home.latest = [
    { title: 'Judul Gabungan', sources: [
      { platform: 'anoboy', slug: 'jg', thumbnail: '', episode: 'Episode 3', type: 'TV', status: 'Ongoing' },
      { platform: 'oploverz', slug: 'jg', thumbnail: '', episode: 'Episode 3', type: 'TV', status: 'Ongoing' }
    ] }
  ];
  sandbox.state.homeMovieFilter = '';
  sandbox.renderHomeBody(1);
  check('Rilisan Terbaru tetap gabungan (1 kartu, 2 badge sumber)',
    viewHtml().indexOf('Judul Gabungan') >= 0 &&
    viewHtml().indexOf('Anoboy') >= 0 && viewHtml().indexOf('Oploverz') >= 0);

  // Empty-state: latest kosong + tidak ada movie di platform mana pun.
  sandbox.state.home = { latest: [], movieByPlatform: [{ platform: 'anoboy', items: [] }], failed: [] };
  sandbox.renderHomeBody(1);
  check('empty-state saat latest + semua movie kosong', viewHtml().indexOf('Belum ada rilisan') >= 0);

  // Platform terpilih kosong tapi platform lain punya movie -> chip tetap tampil, bukan empty box.
  sandbox.state.home = {
    latest: [],
    movieByPlatform: [
      { platform: 'anoboy', items: [] },
      { platform: 'samehadaku', items: [{ title: 'Movie Samehadaku B', slug: 'ms-b', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] }
    ],
    failed: []
  };
  sandbox.state.homeMovieFilter = 'anoboy';
  sandbox.renderHomeBody(1);
  check('platform movie terpilih kosong: tampil catatan + accordion (bukan empty box)',
    viewHtml().indexOf('Tidak ada movie dari Anoboy') >= 0 &&
    viewHtml().indexOf('setHomeMovieFilter(\'samehadaku\')') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('ERROR:', e); process.exit(1); });
