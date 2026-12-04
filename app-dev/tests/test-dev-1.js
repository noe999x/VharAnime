// Tes headless DEV 1.14 — VharAnime Dev (build eksperimen, blueprint wireframe):
//  (1) Identitas dev: paket id.vharasc.anime.dev, nama "VharAnime Dev",
//      versi 1.24-dev / versionCode 32, ikon DEV, IS_DEV true.
//  (2) Cek force-update dimatikan: checkForUpdate (otomatis/manual) tidak
//      pernah menampilkan popup, walau server mengembalikan versi lebih baru.
//  (3) Beranda baru: header DEV + footer Liquid Glass; hero Terakhir
//      Ditonton (badge Platform, tombol Lanjut, label Episode); carousel
//      Riwayat (Prev/Next, kartu banner + judul 3 baris); Latest dengan
//      accordion platform + chip metadata mengikuti JSON (hanya field yang
//      ada) + chip platform per sumber; Movie banner vignette tanpa metadata.
// Jalankan: node tests/test-dev-1.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const stringsXml = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'res', 'values', 'strings.xml'), 'utf8');
const mainJava = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'java', 'id', 'vharasc', 'anime', 'dev', 'MainActivity.java'), 'utf8');
const buildSh = fs.readFileSync(path.join(__dirname, '..', 'build.sh'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.12.js) ---------- */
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
function latestItems(platform) {
  if (platform === 'anoboy') return [
    { title: 'Anime A', thumbnail: 'https://x/a.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '28 Nov 2026', slug: 'anime-a' },
    { title: 'Anime B', thumbnail: 'https://x/b.jpg', episode: 'Episode 3', type: '', status: '', date: '', slug: 'anime-b' }
  ];
  if (platform === 'samehadaku') return [
    { title: 'Anime A', thumbnail: 'https://x/a2.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '', slug: 'anime-a' }
  ];
  return [];
}
function movieItems(platform) {
  if (platform === 'anoboy') return [
    { title: 'Movie X', thumbnail: 'https://x/mx.jpg', slug: 'movie-x' }
  ];
  return [];
}
function fetchStub(url) {
  let data = { items: [], pagination: { has_next: false } };
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/latest/);
  if (m) data = { items: latestItems(m[1]), pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/movie/);
  if (m) data = { items: movieItems(m[1]), pagination: { has_next: false } };
  if (url.indexOf('/api/v1/app/latest') >= 0) {
    data = { version_code: 99, version_name: '9.9-prototype', changelog: 'Jauh lebih baru.' };
    return Promise.resolve({
      ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify({ success: true, data: data })); }
    });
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
function isHidden(id) { return elements[id] ? elements[id].classList.contains('hidden') : true; }
function count(str, sub) { return (str.match(new RegExp(sub, 'g')) || []).length; }

(async function () {
  console.log('== Identitas DEV ==');
  check('APP_VERSION = 1.24-dev', sandbox.APP_VERSION === '1.24-dev', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 32', sandbox.APP_VERSION_CODE === 32, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = true', sandbox.IS_DEV === true);
  check('manifest: package id.vharasc.anime.dev + versionCode 32 + 1.24-dev',
    manifest.indexOf('package="id.vharasc.anime.dev"') >= 0 &&
    manifest.indexOf('android:versionCode="32"') >= 0 &&
    manifest.indexOf('android:versionName="1.24-dev"') >= 0);
  check('strings.xml: app_name VharAnime Dev',
    stringsXml.indexOf('<string name="app_name">VharAnime Dev</string>') >= 0);
  check('MainActivity di paket id.vharasc.anime.dev',
    mainJava.indexOf('package id.vharasc.anime.dev;') >= 0);
  check('build.sh OUT = VharAnime-Dev-1.24-dev-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-Dev-1.24-dev-armeabi-v7a.apk"') >= 0 &&
    buildSh.indexOf('id/vharasc/anime/dev/MainActivity.java') >= 0 &&
    buildSh.indexOf('gen/id/vharasc/anime/dev/R.java') >= 0);
  check('splash + header bertanda DEV',
    indexHtml.indexOf('VharAnime Dev') >= 0 && indexHtml.indexOf('class="dev-badge"') >= 0);
  check('CSS: header/footer Liquid Glass melayang (fixed + blur 18px)',
    appCss.indexOf('backdrop-filter: blur(18px)') >= 0 &&
    appCss.indexOf('#app-header {\n  position: fixed;') >= 0);
  check('sandbox pemutar tetap 2',
    (appJs.match(/sandbox="/g) || []).length === 2);

  console.log('== Cek force-update dimatikan di DEV ==');
  sandbox.document.getElementById('update-popup').classList.add('hidden');
  const r1 = await sandbox.checkForUpdate(false);
  await flush(40);
  check('checkForUpdate(false) walau server v99: false + popup tetap hidden',
    r1 === false && isHidden('update-popup'));
  const r2 = await sandbox.checkForUpdate(true);
  await flush(40);
  check('checkForUpdate(true/manual): false + toast menyebut dev',
    r2 === false && (elements.toast ? elements.toast.textContent : '').indexOf('dev') >= 0,
    elements.toast ? elements.toast.textContent : '(tanpa toast)');

  console.log('== Beranda DEV: hero + carousel Riwayat ==');
  sandbox.storeJsonSet('va_history', [
    { platform: 'anoboy', seriesSlug: 'test-anime', ep: 'test-anime-episode-2', title: 'Test Anime', thumbnail: 'https://x/poster.jpg', ts: 2 },
    { platform: 'samehadaku', seriesSlug: 'anime-a', ep: 'anime-a-episode-12', title: 'Anime A', thumbnail: 'https://x/a2.jpg', ts: 1 }
  ]);
  sandbox.renderHome(sandbox.state.token);
  await flush(80);
  let html = viewHtml();
  check('hero Terakhir Ditonton tampil (entri terbaru)',
    html.indexOf('dev-hero') >= 0 && html.indexOf('https://x/poster.jpg') >= 0 &&
    html.indexOf('Test Anime') >= 0);
  check('hero: badge Platform + tombol Lanjut + label Episode',
    html.indexOf('dev-badge-plat') >= 0 && html.indexOf('Anoboy') >= 0 &&
    html.indexOf('▶ Lanjut') >= 0 && html.indexOf('Episode 2') >= 0 &&
    html.indexOf('#/watch/anoboy/test-anime?ep=test-anime-episode-2') >= 0);
  check('carousel Riwayat: 2 kartu (satu per seri) + tombol Prev/Next',
    count(html, 'dev-hist-card') === 2 &&
    html.indexOf('dev-car-btn prev') >= 0 && html.indexOf('dev-car-btn next') >= 0 &&
    html.indexOf('devScrollHist(-1)') >= 0 && html.indexOf('devScrollHist(1)') >= 0);
  check('judul kartu carousel 3 baris (class dev-hist-title)',
    html.indexOf('dev-hist-title') >= 0);

  console.log('== Beranda DEV: Latest (accordion + chip mengikuti JSON) ==');
  check('accordion pemilih platform Latest ada (Semua + platform)',
    html.indexOf('id="dev-acc-plat"') >= 0 && html.indexOf('Semua Platform') >= 0 &&
    html.indexOf("setHomeFilter('anoboy')") >= 0 && html.indexOf('<select') < 0);
  let rows = html.split('dev-latest-row').slice(1);
  check('baris Latest: 2 judul (Anime A tergabung + Anime B)',
    rows.length === 2 && html.indexOf('Anime A') >= 0 && html.indexOf('Anime B') >= 0);
  check('chip metadata Anime A: 4 field yang ada (episode+type+status+date)',
    rows[0].indexOf('Episode 12') >= 0 && rows[0].indexOf('TV') >= 0 &&
    rows[0].indexOf('Ongoing') >= 0 && rows[0].indexOf('28 Nov 2026') >= 0);
  check('chip platform Anime A: 2 sumber (Anoboy + Samehadaku)',
    count(rows[0], 'dev-chip plat') === 2);
  check('chip Anime B: hanya 1 metadata (episode) + 1 platform',
    count(rows[1], 'class="dev-chip"') === 1 && count(rows[1], 'dev-chip plat') === 1);
  check('baris Latest menaut ke detail platform utama',
    html.indexOf('#/detail/anoboy/anime-a') >= 0);

  console.log('== Beranda DEV: Movie (banner vignette, tanpa metadata) ==');
  check('kartu Movie: banner + vignette + judul',
    html.indexOf('dev-movie-card') >= 0 && html.indexOf('dev-vignette') >= 0 &&
    html.indexOf('Movie X') >= 0 && html.indexOf('https://x/mx.jpg') >= 0);
  let movieSeg = html.slice(html.indexOf('dev-movie-card'));
  check('kartu Movie tanpa chip metadata',
    movieSeg.indexOf('dev-chip') < 0);
  check('accordion pemilih platform Movie ada',
    html.indexOf('id="dev-acc-movie"') >= 0 && html.indexOf("setHomeMovieFilter('anoboy')") >= 0);

  console.log('== Beranda DEV: filter + hero kosong ==');
  sandbox.setHomeFilter('samehadaku');
  html = viewHtml();
  check('filter Latest ke Samehadaku: hanya Anime A yang tampil',
    html.indexOf('Anime A') >= 0 && html.indexOf('Anime B') < 0);
  sandbox.setHomeFilter('all');
  sandbox.storeJsonSet('va_history', []);
  sandbox.renderHomeBody(sandbox.state.token);
  html = viewHtml();
  check('tanpa riwayat: hero empty-state tampil, carousel hilang',
    html.indexOf('dev-hero empty') >= 0 && html.indexOf('Belum ada yang ditonton') >= 0 &&
    html.indexOf('dev-hist-row') < 0);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
