// Tes headless v1.3 — Polesan UI: (1) logo dalam app pakai avatar Hero,
// (2) judul kartu clamp 2 baris + tinggi seragam, (3) pemilih platform modern
// di Rilisan/Movie/Jelajah. Plus bukti pemutar video TIDAK disentuh.
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.3.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const avatarPath = path.join(APP_DIR, 'avatar.png');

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
function fetchStub(url) {
  let data;
  if (url.indexOf('/list-genre') >= 0) {
    data = { genres: [{ name: 'Action', slug: 'action' }, { name: 'Drama', slug: 'drama' }] };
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
  console.log('== Item 1: logo dalam app = avatar Hero ==');
  check('header memakai <img class="logo-mark" src="avatar.png">',
    indexHtml.indexOf('<img class="logo-mark" src="avatar.png"') >= 0);
  check('tidak ada lagi span logo "V" di index.html',
    indexHtml.indexOf('<span class="logo-mark">V</span>') < 0);
  check('teks logo "VharAnime" tetap ada', indexHtml.indexOf('VharAnime') >= 0);
  const avatarExists = fs.existsSync(avatarPath);
  check('avatar.png ada di assets', avatarExists);
  if (avatarExists) {
    const head = fs.readFileSync(avatarPath).slice(0, 8);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    check('avatar.png adalah PNG valid (magic bytes)', head.equals(pngMagic));
    check('avatar.png berukuran wajar (< 50 KB)',
      fs.statSync(avatarPath).size < 50 * 1024, fs.statSync(avatarPath).size + ' byte');
  }
  const logoBlock = (appCss.match(/\.logo-mark \{[^}]*\}/) || [''])[0];
  check('.logo-mark: object-fit cover, 32px, radius 10px',
    logoBlock.indexOf('object-fit: cover') >= 0 && logoBlock.indexOf('width: 32px') >= 0 &&
    logoBlock.indexOf('height: 32px') >= 0 && logoBlock.indexOf('border-radius: 10px') >= 0, logoBlock);
  check('.logo-mark: tanpa gradient/teks lama',
    logoBlock.indexOf('linear-gradient') < 0 && logoBlock.indexOf('font-weight') < 0, logoBlock);

  console.log('== Item 2: judul kartu clamp 2 baris + tinggi seragam ==');
  const titleBlock = (appCss.match(/\.card \.title \{[^}]*\}/) || [''])[0];
  check('.card .title: -webkit-line-clamp: 2', titleBlock.indexOf('-webkit-line-clamp: 2') >= 0, titleBlock);
  check('.card .title: display -webkit-box + orient vertical + overflow hidden',
    titleBlock.indexOf('display: -webkit-box') >= 0 &&
    titleBlock.indexOf('-webkit-box-orient: vertical') >= 0 &&
    titleBlock.indexOf('overflow: hidden') >= 0, titleBlock);
  check('.card .title: min-height 2.7em (= 2 baris @ line-height 1.35)',
    /min-height:\s*2\.7em/.test(titleBlock), titleBlock);
  check('.card .title: overflow-wrap tetap ada', titleBlock.indexOf('overflow-wrap') >= 0, titleBlock);
  check('.card .meta tetap ellipsis 1 baris',
    /\.card \.meta \{[^}]*text-overflow: ellipsis/.test(appCss));
  const longTitle = 'Judul Anime Yang Sangat Panjang Sekali Sampai Tiga Baris Lebih Dan Terus Berlanjut';
  const card = sandbox.cardHtml({
    title: longTitle,
    sources: [{ platform: 'anoboy', slug: 'x', thumbnail: '', episode: 'Episode 1', type: 'TV', status: 'Ongoing' }]
  });
  check('cardHtml: judul panjang tetap utuh di HTML (clamp hanya CSS, detail tampil penuh)',
    card.indexOf(longTitle) >= 0);

  console.log('== Item 3: pemilih platform modern ==');
  const platforms = sandbox.PLATFORMS;
  check('6 platform, masing-masing punya warna aksen hex',
    platforms.length === 6 && platforms.every(function (p) { return /^#[0-9a-f]{6}$/i.test(p.color || ''); }),
    JSON.stringify(platforms.map(function (p) { return p.color; })));
  const colors = platforms.map(function (p) { return p.color; });
  check('6 warna aksen berbeda satu sama lain',
    colors.filter(function (c, i) { return colors.indexOf(c) === i; }).length === 6);
  check('platformColor(donghive) = #14b8a6',
    sandbox.platformColor('donghive') === '#14b8a6');
  check('platformColor(anoboy) = #38bdf8, nimegami = #f472b6',
    sandbox.platformColor('anoboy') === '#38bdf8' && sandbox.platformColor('nimegami') === '#f472b6');
  const picker = sandbox.platformPickerHtml(
    [{ value: 'all', label: 'Semua', platform: '' },
     { value: 'anoboy', label: 'Anoboy', platform: 'anoboy' }], 'anoboy', 'setHomeFilter');
  check('platformPickerHtml: container .plat-picker + pill + dot + --plat',
    picker.indexOf('class="plat-picker"') >= 0 && picker.indexOf('class="plat-pill') >= 0 &&
    picker.indexOf('class="plat-dot"') >= 0 && picker.indexOf('style="--plat:#38bdf8"') >= 0, picker);
  check('platformPickerHtml: pill aktif = anoboy, "Semua" tanpa --plat',
    picker.indexOf('class="plat-pill active" data-plat="anoboy"') >= 0 &&
    picker.indexOf('data-plat="all" onclick="setHomeFilter(\'all\')"') >= 0, picker);
  check('CSS: .plat-picker scrollable horizontal + .plat-pill + .plat-dot + state aktif',
    appCss.indexOf('.plat-picker') >= 0 && appCss.indexOf('overflow-x: auto') >= 0 &&
    /\.plat-pill \{[^}]*border-radius: var\(--radius-pill\)/.test(appCss) &&
    /\.plat-pill \.plat-dot \{[^}]*var\(--plat/.test(appCss) &&
    /\.plat-pill\.active \{[^}]*linear-gradient/.test(appCss));

  // Beranda: Rilisan + Movie memakai picker baru, state aktif sinkron.
  sandbox.state.home = {
    latest: [
      { title: 'Judul Anoboy', sources: [{ platform: 'anoboy', slug: 'ja', thumbnail: '', episode: 'Episode 1', type: 'TV', status: 'Ongoing' }] },
      { title: 'Judul Oploverz', sources: [{ platform: 'oploverz', slug: 'jo', thumbnail: '', episode: 'Episode 2', type: 'TV', status: 'Ongoing' }] }
    ],
    movieByPlatform: [
      { platform: 'anoboy', items: [{ title: 'Movie Anoboy A', slug: 'ma-a', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] },
      { platform: 'samehadaku', items: [{ title: 'Movie Samehadaku B', slug: 'ms-b', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] }
    ],
    failed: []
  };
  sandbox.state.homeFilter = 'all';
  sandbox.state.homeMovieFilter = '';
  sandbox.renderHomeBody(1);
  check('Beranda: 2 accordion platform (Latest + Movie), bukan pill picker',
    viewHtml().indexOf('id="dev-acc-plat"') >= 0 &&
    viewHtml().indexOf('id="dev-acc-movie"') >= 0 &&
    viewHtml().indexOf('class="dev-plat-select"') < 0 &&
    viewHtml().indexOf('<select') < 0 &&
    viewHtml().indexOf('class="plat-picker"') < 0, viewHtml().slice(0, 200));
  check('Latest: opsi "Semua Platform" terpilih + 6 opsi platform',
    viewHtml().indexOf('dev-acc-label">Semua Platform<') >= 0 &&
    viewHtml().indexOf('setHomeFilter(\'nimegami\')') >= 0 &&
    viewHtml().indexOf('setHomeFilter(\'donghive\')') >= 0);
  check('Movie: accordion platform aktif pertama (anoboy)',
    viewHtml().indexOf('dev-acc-label">Anoboy<') >= 0 &&
    viewHtml().indexOf('setHomeMovieFilter(\'anoboy\')') >= 0);
  check('Latest: chip platform dengan dot warna ter-render (--plat)',
    viewHtml().indexOf('--plat:#38bdf8') >= 0 && viewHtml().indexOf('--plat:#4ade80') >= 0);

  sandbox.setHomeFilter('oploverz');
  check('setHomeFilter(oploverz): accordion oploverz terpilih + rilisan terfilter',
    viewHtml().indexOf('dev-acc-label">Oploverz<') >= 0 &&
    viewHtml().indexOf('Judul Oploverz') >= 0 && viewHtml().indexOf('Judul Anoboy') < 0);
  sandbox.setHomeMovieFilter('samehadaku');
  check('setHomeMovieFilter(samehadaku): movie berganti + accordion ikut',
    viewHtml().indexOf('Movie Samehadaku B') >= 0 && viewHtml().indexOf('Movie Anoboy A') < 0 &&
    viewHtml().indexOf('dev-acc-label">Samehadaku<') >= 0);

  // Jelajah: pemilih platform pakai picker baru, tab tetap chip.
  sandbox.state.browse = { platform: '', tab: 'genre', genres: null };
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('Jelajah: pemilih platform pakai plat-picker + setBrowsePlatform',
    viewHtml().indexOf('class="plat-picker"') >= 0 &&
    viewHtml().indexOf("setBrowsePlatform('anoboy')") >= 0 &&
    viewHtml().indexOf("setBrowsePlatform('animekompi')") >= 0);
  check('Jelajah: tab Genre/Ongoing/Movie tetap chip (bukan picker)',
    viewHtml().indexOf("setBrowseTab('genre')") >= 0 &&
    viewHtml().indexOf("setBrowseTab('movie')") >= 0);
  check('Jelajah: daftar genre tetap termuat', (elements['genre-box'] || {}).innerHTML.indexOf('Action') >= 0);
  sandbox.setBrowsePlatform('nimegami');
  await flush();
  check('setBrowsePlatform(nimegami): state + pill aktif ikut, tanpa redirect',
    sandbox.state.browse.platform === 'nimegami' &&
    viewHtml().indexOf('class="plat-pill active" data-plat="nimegami"') >= 0 &&
    sandbox.location.hash === '#/browse');

  console.log('== Pemutar video TIDAK disentuh (bukti) ==');
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2 (seperti sebelum v1.3)',
    sandboxCount === 2, 'count=' + sandboxCount);
  check('renderWatch + renderNimegamiWatch + play() masih ada',
    appJs.indexOf('function renderWatch(') >= 0 &&
    appJs.indexOf('function renderNimegamiWatch(') >= 0 &&
    appJs.indexOf('function play(btn)') >= 0);
  check('tombol "Buka di browser" masih ada', appJs.indexOf('Buka di browser') >= 0);
  check('tidak ada penambahan pemutar baru (openPlayer/PlayerActivity)',
    appJs.indexOf('openPlayer') < 0 && appJs.indexOf('PlayerActivity') < 0);

  console.log('== Versi ==');
  // v1.4: nomor versi naik — asersi diperbarui (perilaku lama digantikan).
  check('APP_VERSION = 1.19-prototype', sandbox.APP_VERSION === '1.19-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 33 + versionName 1.19-prototype',
    manifest.indexOf('android:versionCode="33"') >= 0 &&
    manifest.indexOf('android:versionName="1.19-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('ERROR:', e); process.exit(1); });
