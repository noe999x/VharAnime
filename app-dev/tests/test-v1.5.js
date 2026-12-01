// Tes headless v1.5 — tiga hal:
//  (1) Filter search Samehadaku diperluas ke typo "Epsiode" (PR #34 API).
//  (2) Layar detail menampilkan metadata/rating/alter_title dari apps_v1
//      (PR #35) bila ada; tanpa metadata, tidak ada baris tambahan.
//  (3) Splash loading video avatar Hero "waking" (stretching) + popup info
//      dummy dengan close + "jangan tampilkan 24 jam".
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.5.js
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

/* ---------- stub DOM / browser (pola test-v1.4.js, classList terlacak) ---------- */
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
/* Detail fixture: satu dengan metadata lengkap, satu tanpa metadata. */
function detailData(slug) {
  if (slug === 'one-piece') {
    return {
      title: 'One Piece', thumbnail: 'https://x/op.jpg',
      synopsis: 'Bajak laut topi jerami mencari One Piece.',
      rating: '8.23', alter_title: 'ワンピース',
      metadata: {
        status: 'Ongoing', type: 'TV', studio: 'Toei Animation',
        season: 'Fall 1999', total_episode: '1100', source: 'Manga',
        duration: '24 min.', released: 'Oct 20, 1999'
      },
      genres: ['Action', 'Adventure'],
      episode_list: [{ title: 'One Piece Episode 1', slug: 'one-piece-episode-1', episode: '1', date: '20 Oct 1999' }]
    };
  }
  return {
    title: 'No Meta', thumbnail: '', synopsis: '', rating: '', alter_title: '',
    metadata: {}, genres: [], episode_list: []
  };
}
function searchItems(platform) {
  if (platform === 'samehadaku') {
    return [
      { title: 'One Piece', slug: 'one-piece', thumbnail: 'https://x/op.jpg', episode: '', type: 'TV', status: 'Ongoing' },
      { title: 'One Piece Episode 1120 Sub Indo', slug: 'one-piece-episode-1120-sub-indo', thumbnail: '', episode: 'Episode 1120', type: 'TV', status: 'Ongoing' },
      // Typo situs: "Epsiode" — v1.5 harus membuang ini juga.
      { title: 'Tensei shitara Slime Datta Ken Coleus no Yume Epsiode 3', slug: 'tensei-shitara-slime-datta-ken-coleus-no-yume-epsiode-3', thumbnail: '', episode: '', type: 'TV', status: 'Ongoing' },
      { title: 'Coleus Epsiode 2', slug: 'coleus', thumbnail: '', episode: '', type: 'TV', status: 'Ongoing' },
      { title: 'Naruto', slug: 'naruto', thumbnail: '', episode: '', type: 'TV', status: 'Completed' }
    ];
  }
  return [];
}
function fetchStub(url) {
  let data = { items: [], pagination: { has_next: false } };
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/search/);
  if (m) data = { items: searchItems(m[1]), pagination: { has_next: false } };
  m = url.match(/\/api\/apps_v1\/([a-z]+)\/detail\/([^?&]+)/);
  if (m) data = detailData(decodeURIComponent(m[2]));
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
function mergedTitles() { return sandbox.state.search.merged.map(function (m) { return m.title; }); }

(async function () {
  console.log('== Unit: isSamehadakuEpisodeItem + Epsiode ==');
  const f = sandbox.isSamehadakuEpisodeItem;
  check('helper ada', typeof f === 'function');
  check('Epsiode: slug epsiode + judul epsiode -> true',
    f('samehadaku', { slug: 'tensei-shitara-slime-datta-ken-coleus-no-yume-epsiode-3', title: 'Tensei shitara Slime Datta Ken Coleus no Yume Epsiode 3' }) === true);
  check('Epsiode: judul epsiode saja (slug seri) -> true',
    f('samehadaku', { slug: 'coleus', title: 'Coleus Epsiode 2' }) === true);
  check('Epsiode: huruf besar EPSIODE -> true',
    f('samehadaku', { slug: 'x-EPSIODE-1', title: 'X EPSIODE 1' }) === true);
  check('Episode lama tetap true',
    f('samehadaku', { slug: 'one-piece-episode-1120-sub-indo', title: 'One Piece Episode 1120 Sub Indo' }) === true);
  check('Seri normal tetap false',
    f('samehadaku', { slug: 'one-piece', title: 'One Piece' }) === false);
  check('Platform lain tetap false (Anoboy, judul Epsiode)',
    f('anoboy', { slug: 'x-epsiode-3', title: 'X Epsiode 3' }) === false);

  console.log('== Integrasi: search membuang Epsiode ==');
  sandbox.location.hash = '#/search?q=One%20Piece';
  sandbox.route();
  await flush(30);
  const titles = mergedTitles();
  check('hasil search hanya One Piece + Naruto (Epsiode terbuang)',
    titles.length === 2 && titles.indexOf('One Piece') >= 0 && titles.indexOf('Naruto') >= 0,
    JSON.stringify(titles));
  check('tidak ada judul Epsiode di hasil',
    !titles.some(function (t) { return /epsiode/i.test(t); }), JSON.stringify(titles));

  console.log('== Detail: metadata + rating + alter_title ==');
  sandbox.location.hash = '#/detail/anoboy/one-piece';
  sandbox.route();
  await flush(30);
  let html = viewHtml();
  check('rating tampil (★ 8.23)', html.indexOf('8.23') >= 0, html.slice(0, 400));
  check('judul Jepang tampil', html.indexOf('ワンピース') >= 0);
  check('metadata Status/Ongoing tampil', html.indexOf('Status') >= 0 && html.indexOf('Ongoing') >= 0);
  check('metadata Studio/Toei tampil', html.indexOf('Studio') >= 0 && html.indexOf('Toei Animation') >= 0);
  check('metadata Total Episode/1100 tampil', html.indexOf('Total Episode') >= 0 && html.indexOf('1100') >= 0);
  check('metadata Musim/Fall 1999 tampil', html.indexOf('Musim') >= 0 && html.indexOf('Fall 1999') >= 0);
  check('sinopsis tetap tampil', html.indexOf('Bajak laut topi jerami') >= 0);
  check('episode tetap tampil', html.indexOf('one-piece-episode-1') >= 0 || html.indexOf('Episode 1') >= 0);

  console.log('== Detail: tanpa metadata -> tidak ada baris meta ==');
  sandbox.location.hash = '#/detail/anoboy/no-meta';
  sandbox.route();
  await flush(30);
  html = viewHtml();
  check('tidak ada blok detail-meta', html.indexOf('detail-meta') < 0, html.slice(0, 300));
  check('tidak ada badge rating', html.indexOf('★') < 0);
  check('tidak ada label Judul Jepang', html.indexOf('Judul Jepang') < 0);

  console.log('== Splash + popup: markup & aset ==');
  check('index.html: ada #splash', indexHtml.indexOf('id="splash"') >= 0);
  check('index.html: video hero-waking.mp4 (autoplay, muted, loop)',
    indexHtml.indexOf('hero-waking.mp4') >= 0 &&
    indexHtml.indexOf('autoplay') >= 0 && indexHtml.indexOf('muted') >= 0 && indexHtml.indexOf('loop') >= 0);
  // v1.5.1 — laporan Bro: (a) ikon play abu-abu muncul sepersekian detik
  // sebelum frame pertama video; (b) gambar cadangan avatar.png tampil di
  // bawah video padahal ber-atribut hidden (aturan global `img { display:
  // block; }` mengalahkan UA stylesheet). Perbaikan: poster = frame pertama
  // video + aturan CSS eksplisit `#splash-img[hidden] { display: none; }`.
  check('index.html: video punya poster frame pertama + preload auto',
    indexHtml.indexOf('poster="hero-waking-poster.jpg"') >= 0 &&
    indexHtml.indexOf('preload="auto"') >= 0);
  check('app.css: #splash-img[hidden] display none (hidden tidak kalah lagi)',
    /#splash-img\[hidden\]\s*\{\s*display:\s*none;/.test(appCss));
  check('aset hero-waking-poster.jpg ada dan > 5KB',
    fs.existsSync(path.join(APP_DIR, 'hero-waking-poster.jpg')) &&
    fs.statSync(path.join(APP_DIR, 'hero-waking-poster.jpg')).size > 5000);
  check('index.html: ada #info-popup + poster VharAnime',
    indexHtml.indexOf('id="info-popup"') >= 0 && indexHtml.indexOf('popup-poster-vharanime.webp') >= 0);
  check('index.html: popup punya tombol Tutup + jangan tampil 24 jam',
    indexHtml.indexOf('closeInfoPopup(false)') >= 0 && indexHtml.indexOf('closeInfoPopup(true)') >= 0 &&
    indexHtml.indexOf('24 jam') >= 0);
  check('index.html: pengaman inline bila app.js gagal (failsafe 15 detik)',
    indexHtml.indexOf('__splashFailsafe') >= 0 && indexHtml.indexOf('15000') >= 0);
  check('app.css: ada gaya #splash + #info-popup + .detail-meta + animasi stretchy',
    appCss.indexOf('#splash') >= 0 && appCss.indexOf('#info-popup') >= 0 &&
    appCss.indexOf('.detail-meta') >= 0 && appCss.indexOf('@keyframes stretchy') >= 0);
  check('aset hero-waking.mp4 ada dan > 100KB',
    fs.existsSync(path.join(APP_DIR, 'hero-waking.mp4')) &&
    fs.statSync(path.join(APP_DIR, 'hero-waking.mp4')).size > 100000);
  check('aset avatar-alt.webp ada dan > 50KB',
    fs.existsSync(path.join(APP_DIR, 'avatar-alt.webp')) &&
    fs.statSync(path.join(APP_DIR, 'avatar-alt.webp')).size > 50000);
  check('app.js: fungsi splash/popup ada + snooze 24 jam',
    appJs.indexOf('function hideSplash(') >= 0 &&
    appJs.indexOf('function maybeShowInfoPopup(') >= 0 &&
    appJs.indexOf('function closeInfoPopup(') >= 0 &&
    appJs.indexOf('24 * 60 * 60 * 1000') >= 0);

  console.log('== Splash + popup: perilaku ==');
  const splashEl = elements.splash || docStub.getElementById('splash');
  const popupEl = elements['info-popup'] || docStub.getElementById('info-popup');
  popupEl.classList.add('hidden');
  sandbox.splashState.shownAt = Date.now() - 9000;
  sandbox.splashState.hidden = false;
  sandbox.splashState.videoDone = true; // v1.21-dev: video sudah selesai
  sandbox.hideSplash();
  check('hideSplash: splashState.hidden = true', sandbox.splashState.hidden === true);
  check('hideSplash: splash dapat class hide', splashEl.classList.contains('hide'));
  check('hideSplash: popup muncul (hidden dihapus)', !popupEl.classList.contains('hidden'));
  sandbox.closeInfoPopup(true);
  check('closeInfoPopup(true): popup tersembunyi lagi', popupEl.classList.contains('hidden'));
  const until = parseInt(lsData.va_info_popup_until || '0', 10);
  check('closeInfoPopup(true): tersimpan ~24 jam ke depan',
    until > Date.now() + 23 * 60 * 60 * 1000 && until <= Date.now() + 24 * 60 * 60 * 1000 + 60000,
    String(until));
  sandbox.splashState.hidden = false;
  sandbox.splashState.shownAt = Date.now() - 9000;
  sandbox.hideSplash();
  check('selama 24 jam: popup TIDAK muncul lagi', popupEl.classList.contains('hidden'));
  delete lsData.va_info_popup_until;
  sandbox.closeInfoPopup(false);
  check('closeInfoPopup(false): tidak menyimpan apa-apa',
    !Object.prototype.hasOwnProperty.call(lsData, 'va_info_popup_until'));
  sandbox.splashState.hidden = false;
  sandbox.splashState.shownAt = Date.now() - 9000;
  sandbox.hideSplash();
  check('tanpa snooze: popup muncul lagi', !popupEl.classList.contains('hidden'));

  console.log('== Pemutar video TIDAK disentuh (bukti) ==');
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2 (seperti sebelum v1.5)',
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
  check('APP_VERSION = 1.12-prototype', sandbox.APP_VERSION === '1.12-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 14 + versionName 1.12-prototype',
    manifest.indexOf('android:versionCode="14"') >= 0 &&
    manifest.indexOf('android:versionName="1.12-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('ERROR:', e); process.exit(1); });
