// Tes headless v1.15 — baris metadata tambahan di halaman Detail (promosi

// dari dev 1.19-dev):

//  (1) metaRows kini mencakup Produser, Pemeran, Fansub, Sensor, Sinonim,

//      Judul Inggris (sebelumnya hanya 8 kunci).

//  (2) Baris hanya tampil bila apps_v1 mengembalikan kuncinya (filter

//      non-kosong) — platform tanpa kunci itu tidak menampilkan apa-apa.

//  (3) Bentuk respons yang dipakai meniru apps_v1 pasca-PR #54 (normalizer

//      baru: Anoboy alter_title, status Kompi kapital, fansub/censor).

//  (4) Identitas rilis: 1.18-prototype / versionCode 31, IS_DEV false,

//      tanpa badge DEV.

// Jalankan: node tests/test-v1.15.js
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
function detailPayload(platform, slug) {
  if (platform === 'anoboy') return {
    title: 'One Piece', alter_title: 'One Piece, OP, ONE PIECE',
    thumbnail: 'https://x/op.jpg', rating: '8.72', synopsis: '',
    metadata: { studio: 'Toei Animation', genre: 'Action, Adventure, Fantasy, Shounen', score: '8.72', status: 'Ongoing', duration: '24 min.' },
    genres: ['Action', 'Adventure', 'Fantasy', 'Shounen'],
    episode_list: [{ episode: '1180', title: 'Episode 1180', date: '2026-11-29', slug: 'one-piece-episode-1180-subtitle-indonesia' }]
  };
  if (platform === 'samehadaku') return {
    title: 'Naruto', alter_title: 'Naruto', thumbnail: 'https://x/n.jpg',
    rating: '8.2', synopsis: 'Ninja.',
    metadata: { status: 'Completed', studio: 'Pierrot', type: 'TV', duration: '23 menit', producers: 'Pierrot', synonyms: 'Naruto', english: 'Naruto', season: 'Fall 2002', total_episode: '220', source: 'Manga', released: '2002-10-03' },
    genres: ['Action'],
    episode_list: [{ episode: '1', title: 'Episode 1', date: '2002-10-03', slug: 'naruto-episode-1-subtitle-indonesia' }]
  };
  if (platform === 'oploverz') return {
    title: 'The Vermilion Mask', alter_title: 'The Vermilion Mask',
    thumbnail: 'https://x/vm.jpg', rating: '6.92', synopsis: 'Topeng.',
    metadata: { status: 'Ongoing', studio: '100studio', released: '2026', duration: '23 min.', season: 'Fall 2026', type: 'TV', producers: 'Delfi Sound', casts: 'Enoki, Junya' },
    genres: ['Action', 'Fantasy', 'Seinen'],
    episode_list: [{ episode: '8', title: 'Episode 8', date: '2026-11-29', slug: 'the-vermilion-mask-episode-8-subtitle-indonesia' }]
  };
  if (platform === 'animekompi' && slug === 'fool-night') return {
    title: 'Fool Night', alter_title: 'Fool Night', thumbnail: 'https://x/fn.jpg',
    rating: '8.07', synopsis: 'Bumi di masa depan.',
    metadata: { status: 'Completed', type: 'ONA', studio: 'Shaft', season: 'Fall 2026', total_episode: '1', duration: '26 menit', fansub: 'Netflix', censor: 'Censored' },
    genres: ['Drama', 'Psychological', 'Thriller', 'Sci-Fi'],
    episode_list: [{ episode: '1', title: 'Episode 1', date: '2026-11-27', slug: 'fool-night-episode-1-subtitle-indonesia' }]
  };
  if (platform === 'animekompi') return { // tanpa fansub/censor
    title: 'Solo Leveling S2', alter_title: 'Ore dake Level Up na Ken S2',
    thumbnail: 'https://x/sl2.jpg', rating: '8.9', synopsis: 'Jinwoo.',
    metadata: { status: 'Ongoing', type: 'TV', studio: 'A-1 Pictures', season: 'Winter 2025', total_episode: '13', duration: '23 menit' },
    genres: ['Action', 'Fantasy'],
    episode_list: [{ episode: '1', title: 'Episode 1', date: '2025-01-05', slug: 'solo-leveling-s2-episode-1-subtitle-indonesia' }]
  };
  return null;
}
function fetchStub(url) {
  const m = url.match(/\/api\/apps_v1\/([a-z]+)\/detail\/([^?]+)/);
  if (m) {
    const d = detailPayload(m[1], decodeURIComponent(m[2]));
    if (d) return okRes(d);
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
function row(html, label, value) {
  return html.indexOf('<span>' + label + '</span>') >= 0 && html.indexOf('<b>' + value + '</b>') >= 0;
}

(async function () {
  console.log('== Identitas rilis ==');
  check('APP_VERSION = 1.18-prototype', sandbox.APP_VERSION === '1.18-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 31', sandbox.APP_VERSION_CODE === 31, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = false', sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 31 + 1.18-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="31"') >= 0 &&
    manifest.indexOf('android:versionName="1.18-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.18-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.18-prototype-armeabi-v7a.apk"') >= 0);
  check('index.html rilis: tanpa badge DEV',
    indexHtml.indexOf('dev-badge') < 0 && indexHtml.indexOf('VharAnime Dev') < 0);

  console.log('== Detail: baris metadata baru ==');

  sandbox.renderDetail(sandbox.state.token, 'samehadaku', 'psyren');
  await flush(80);
  let html = viewHtml();
  check('Samehadaku: Produser tampil', row(html, 'Produser', 'Pierrot'), html.slice(0, 400));
  check('Samehadaku: Sinonim tampil', row(html, 'Sinonim', 'Naruto'));
  check('Samehadaku: Judul Inggris tampil', row(html, 'Judul Inggris', 'Naruto'));
  check('Samehadaku: baris lama tetap (Status/Studio/Durasi)',
    row(html, 'Status', 'Completed') && row(html, 'Studio', 'Pierrot') && row(html, 'Durasi', '23 menit'));

  sandbox.renderDetail(sandbox.state.token, 'oploverz', 'the-vermilion-mask');
  await flush(80);
  html = viewHtml();
  check('Oploverz: Produser tampil', row(html, 'Produser', 'Delfi Sound'));
  check('Oploverz: Pemeran tampil', row(html, 'Pemeran', 'Enoki, Junya'));

  sandbox.renderDetail(sandbox.state.token, 'animekompi', 'fool-night');
  await flush(80);
  html = viewHtml();
  check('AnimeKompi: Fansub tampil', row(html, 'Fansub', 'Netflix'));
  check('AnimeKompi: Sensor tampil', row(html, 'Sensor', 'Censored'));
  check('AnimeKompi: Status kapital (Completed)', row(html, 'Status', 'Completed'));

  sandbox.renderDetail(sandbox.state.token, 'animekompi', 'solo-leveling-s2');
  await flush(80);
  html = viewHtml();
  check('AnimeKompi tanpa fansub/censor: baris Fansub/Sensor tidak tampil',
    html.indexOf('<span>Fansub</span>') < 0 && html.indexOf('<span>Sensor</span>') < 0);

  sandbox.renderDetail(sandbox.state.token, 'anoboy', 'one-piece');
  await flush(80);
  html = viewHtml();
  check('Anoboy: Judul Jepang tampil (alter_title dari alt_title)',
    html.indexOf('Judul Jepang: One Piece, OP, ONE PIECE') >= 0);
  check('Anoboy: badge ★ 8.72 tampil', html.indexOf('★ 8.72') >= 0);
  check('Anoboy tanpa producers: baris Produser tidak tampil',
    html.indexOf('<span>Produser</span>') < 0);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
