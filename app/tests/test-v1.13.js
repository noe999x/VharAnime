// Tes headless v1.13 — Donghive masuk RILIS (platform ke-6) + Latest
// Donghive dari /ongoing:
//  (1) Donghive terdaftar di PLATFORMS (teal #14b8a6), tanpa flag
//      ketiadaan endpoint (apps_v1 Donghive 9 endpoint lengkap, PR #48).
//  (2) Beranda: Latest Donghive diambil dari /ongoing (judul seri, slug
//      seri) — /latest Donghive berisi episode sehingga detail gagal.
//      /movie Donghive tetap di-fetch; accordion Movie berisi Donghive.
//  (3) Jelajah Donghive: semua tab tampil (Genre/Ongoing/Completed/Movie);
//      catatan genre "belum tersedia" hilang untuk Donghive, tetap ada
//      untuk NimeGami.
//  (4) Kartu Search + daftar Jelajah (list) memakai baris gaya Latest
//      (.dev-latest-list/.dev-latest-row), bukan grid kartu.
//  (5) Detail Donghive lewat jalur standar (ada /detail).
//  (6) Identitas rilis: paket id.vharasc.anime, IS_DEV false, cek
//      force-update aktif, tanpa badge DEV.
// Jalankan: node tests/test-v1.13.js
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

/* ---------- stub DOM / browser (pola test-dev-1.js) ---------- */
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
const fetchedUrls = [];
function latestItems(platform) {
  if (platform === 'anoboy') return [
    { title: 'Anime A', thumbnail: 'https://x/a.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '', slug: 'anime-a' }
  ];
  if (platform === 'samehadaku') return [
    { title: 'Anime A', thumbnail: 'https://x/a2.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '', slug: 'anime-a' }
  ];
  if (platform === 'donghive') return [
    { title: 'Throne of Seal', thumbnail: 'https://x/tos.jpg', episode: 'Episode 63', type: 'Donghua', status: 'Ongoing', slug: 'throne-of-seal' },
    { title: 'Soul Land 2', thumbnail: 'https://x/sl2.jpg', episode: 'Episode 181', type: 'Donghua', status: '', slug: 'soul-land-2' }
  ];
  return [];
}
function movieItems(platform) {
  if (platform === 'anoboy') return [
    { title: 'Movie X', thumbnail: 'https://x/mx.jpg', slug: 'movie-x' }
  ];
  return [];
}
function ongoingItems(platform) {
  if (platform === 'donghive') return [
    { title: 'Yi Nian Yong Heng', thumbnail: 'https://x/ynyh.jpg', episode: 'Ongoing', type: 'ONA', status: 'Ongoing', slug: 'yi-nian-yong-heng' },
    { title: 'Shrouding The Heavens', thumbnail: 'https://x/sth.jpg', episode: 'Ongoing', type: 'ONA', status: 'Ongoing', slug: 'shrouding-the-heavens' }
  ];
  return [];
}
function fetchStub(url) {
  fetchedUrls.push(url);
  let data = { items: [], pagination: { has_next: false } };
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/latest/);
  if (m) data = { items: latestItems(m[1]), pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/movie/);
  if (m) data = { items: movieItems(m[1]), pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/ongoing/);
  if (m) data = { items: ongoingItems(m[1]), pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/genre\/([^?]+)/);
  if (m) data = { items: [{ title: 'Throne of Seal', thumbnail: 'https://x/tos.jpg', episode: 'Episode 63', type: 'Donghua', status: 'Ongoing', slug: 'throne-of-seal' }], pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/search/);
  if (m) data = { items: [{ title: 'Throne of Seal', thumbnail: 'https://x/tos.jpg', episode: 'Episode 63', type: 'Donghua', status: 'Ongoing', slug: 'throne-of-seal' }], pagination: { has_next: false } };
  if (url.indexOf('/list-genre') >= 0) {
    data = { genres: [{ name: 'Action', slug: 'action' }, { name: 'Fantasy', slug: 'fantasy' }] };
  }
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/detail\/(.+)/);
  if (m) {
    data = {
      title: 'Throne of Seal', thumbnail: 'https://x/tos.jpg', synopsis: 'Long ago, the demon clan left the Human Realm.',
      rating: '8.5', alter_title: 'Shen Yin Wangzuo', metadata: { Status: 'Ongoing' },
      genres: ['Action', 'Fantasy'],
      episode_list: [{ title: 'Episode 1', slug: 'throne-of-seal-episode-1-subtitle-indonesia', date: '28 Nov 2026', episode: '1' }]
    };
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

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }
function count(str, sub) { return (str.match(new RegExp(sub, 'g')) || []).length; }

(async function () {
  console.log('== Versi + identitas rilis ==');
  check('APP_VERSION = 1.19-prototype', sandbox.APP_VERSION === '1.19-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 33', sandbox.APP_VERSION_CODE === 33, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = false (cek force-update aktif)',
    sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 33 + 1.19-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="33"') >= 0 &&
    manifest.indexOf('android:versionName="1.19-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.19-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.19-prototype-armeabi-v7a.apk"') >= 0);
  check('index.html: tanpa badge DEV, splash "VharAnime"',
    indexHtml.indexOf('dev-badge') < 0 &&
    indexHtml.indexOf('<div class="splash-title">VharAnime</div>') >= 0);

  console.log('== Donghive terdaftar ==');
  const dh = sandbox.PLATFORMS.filter(function (p) { return p.id === 'donghive'; })[0];
  check('PLATFORMS berisi Donghive (teal #14b8a6)',
    !!dh && dh.name === 'Donghive' && dh.color === '#14b8a6');
  check('Donghive TIDAK lagi di NO_ONGOING_COMPLETED / NO_MOVIE (PR #48 merge)',
    !sandbox.NO_ONGOING_COMPLETED.donghive && !sandbox.NO_MOVIE.donghive);
  check('NimeGami tetap di NO_ONGOING_COMPLETED',
    sandbox.NO_ONGOING_COMPLETED.nimegami === true);
  check('platformName(donghive) = Donghive', sandbox.platformName('donghive') === 'Donghive');
  check('getEnabledSources() mencakup donghive',
    sandbox.getEnabledSources().indexOf('donghive') >= 0);

  console.log('== Beranda: Latest Donghive dari /ongoing (judul seri) ==');
  sandbox.storeJsonSet('va_history', []);
  sandbox.renderHome(sandbox.state.token);
  await flush(80);
  let html = viewHtml();
  check('baris Latest Donghive tampil judul seri (Yi Nian Yong Heng + chip Donghive)',
    html.indexOf('Yi Nian Yong Heng') >= 0 && html.indexOf('Donghive') >= 0);
  check('baris Latest Donghive TIDAK berisi judul episode',
    html.indexOf('Episode 504') < 0 && html.indexOf('Episode 63') < 0);
  check('fetch /ongoing Donghive dilakukan (bukan /latest)',
    fetchedUrls.some(function (u) { return u.indexOf('/apps_v1/donghive/ongoing') >= 0; }));
  check('fetch /latest Donghive TIDAK pernah dilakukan',
    !fetchedUrls.some(function (u) { return u.indexOf('/apps_v1/donghive/latest') >= 0; }),
    fetchedUrls.filter(function (u) { return u.indexOf('donghive') >= 0; }).join(', '));
  check('fetch /latest Anoboy tetap dilakukan',
    fetchedUrls.some(function (u) { return u.indexOf('/apps_v1/anoboy/latest') >= 0; }));
  check('fetch /movie Donghive dilakukan',
    fetchedUrls.some(function (u) { return u.indexOf('/apps_v1/donghive/movie') >= 0; }),
    fetchedUrls.filter(function (u) { return u.indexOf('donghive') >= 0; }).join(', '));
  check('fetch /movie Anoboy tetap dilakukan',
    fetchedUrls.some(function (u) { return u.indexOf('/apps_v1/anoboy/movie') >= 0; }));
  const movieSeg = html.slice(html.indexOf('<h2>Movie</h2>'));
  check('accordion Movie berisi Donghive',
    movieSeg.indexOf('setHomeMovieFilter(\'donghive\')') >= 0 || movieSeg.indexOf('>Donghive<') >= 0);
  const latestSeg = html.slice(html.indexOf('<h2>Latest</h2>'), html.indexOf('<h2>Movie</h2>'));
  check('accordion Latest berisi Donghive',
    latestSeg.indexOf('setHomeFilter(\'donghive\')') >= 0);

  console.log('== Jelajah Donghive: semua tab tampil ==');
  sandbox.state.browse.platform = 'donghive';
  sandbox.state.browse.tab = 'movie'; // tab Movie sekarang tersedia -> tidak di-reset
  sandbox.renderBrowse(sandbox.state.token);
  html = viewHtml();
  check('tab Ongoing/Completed/Movie tampil, Genre ada',
    html.indexOf('>Ongoing<') >= 0 && html.indexOf('>Completed<') >= 0 &&
    html.indexOf('>Movie<') >= 0 && html.indexOf('>Genre<') >= 0);
  check('tab Movie tidak di-reset ke Genre untuk Donghive',
    sandbox.state.browse.tab === 'movie');
  // Genre: chips tampil, tanpa catatan "belum tersedia" (endpoint sudah ada).
  sandbox.state.browse.tab = 'genre';
  sandbox.renderBrowse(sandbox.state.token);
  await flush(60);
  const genreBox = elements['genre-box'] ? elements['genre-box'].innerHTML : '';
  check('chip genre Donghive tampil (Action, Fantasy)',
    genreBox.indexOf('Action') >= 0 && genreBox.indexOf('Fantasy') >= 0);
  check('tidak ada catatan "belum tersedia" untuk Donghive',
    genreBox.indexOf('belum tersedia untuk Donghive') < 0);
  // Regresi: NimeGami tetap tanpa Ongoing/Completed + tetap ada catatannya.
  sandbox.state.browse.platform = 'nimegami';
  sandbox.state.browse.tab = 'genre';
  sandbox.renderBrowse(sandbox.state.token);
  await flush(60);
  const nmBox = elements['genre-box'] ? elements['genre-box'].innerHTML : '';
  check('catatan NimeGami tetap ada (Ongoing & Completed belum tersedia)',
    nmBox.indexOf('belum tersedia untuk NimeGami di API') >= 0);

  console.log('== Kartu Search gaya baris Latest ==');
  sandbox.renderSearch(sandbox.state.token, 'throne');
  await flush(80);
  // Hasil search ditulis ke elemen #search-results (bukan string view).
  html = elements['search-results'] ? elements['search-results'].innerHTML : '';
  check('hasil Search memakai .dev-latest-list, bukan grid kartu',
    html.indexOf('dev-latest-list') >= 0 && html.indexOf('class="grid"') < 0);
  check('baris hasil Search: Throne of Seal + chip Donghive + chip metadata',
    html.indexOf('Throne of Seal') >= 0 && html.indexOf('Donghive') >= 0 &&
    html.indexOf('Episode 63') >= 0 && html.indexOf('Ongoing') >= 0);

  console.log('== Kartu daftar Jelajah gaya baris Latest ==');
  sandbox.renderList(sandbox.state.token, 'donghive', 'genre', 'action', { name: 'Action' });
  await flush(80);
  html = viewHtml();
  check('daftar Jelajah memakai .dev-latest-list, bukan grid kartu',
    html.indexOf('dev-latest-list') >= 0 && html.indexOf('class="grid"') < 0);
  check('judul daftar: Action — Donghive',
    html.indexOf('Action — Donghive') >= 0);
  check('baris daftar: Throne of Seal + 3 chip metadata + chip Donghive',
    html.indexOf('Throne of Seal') >= 0 && count(html, 'class="dev-chip"') === 3 &&
    count(html, 'dev-chip plat') === 1);

  console.log('== Detail Donghive (jalur standar) ==');
  sandbox.renderDetail(sandbox.state.token, 'donghive', 'throne-of-seal');
  await flush(80);
  html = viewHtml();
  check('detail Donghive tampil: judul + sinopsis + genre + episode 1',
    html.indexOf('Throne of Seal') >= 0 && html.indexOf('demon clan') >= 0 &&
    html.indexOf('Action') >= 0 && html.indexOf('Episode 1') >= 0);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
