// Tes headless v1.19 — Collapse/Accordion (port dari VharComic 0.5-dev,
// sama seperti DEV 1.24) + identitas rilis:
//  (1) Accordion pemilih platform Beranda menggantikan <select> native:
//      Latest (dev-acc-plat) + Movie (dev-acc-movie), saling menutup,
//      pilihan memanggil setHomeFilter/setHomeMovieFilter seperti sebelumnya,
//      dot warna platform tampil, tanpa <select> di HTML hasil render.
//  (2) Collapse semua kartu Pengaturan + Akun (default tertutup, toggle
//      hanya ubah class — isi form tidak hilang saat tutup/buka).
//  (3) Pengecualian UX: di layar Akun, kartu form auth yang sesuai mode
//      langsung dibuka (mis. tap "Lupa password?" -> kartu itu terbuka).
//  (4) Akun saat login: kelima kartu (profil, API key, Pemakaian,
//      Detail key, Logout) juga collapsible + tertutup.
//  (5) Identitas rilis 1.19-prototype/code 33: paket id.vharasc.anime,
//      splash "VharAnime" tanpa DEV, header tanpa badge DEV, app_name
//      "VharAnime", ikon rilis (berbeda dari set DEV), IS_DEV false.
//  (6) Cek pembaruan AKTIF: endpoint /app/latest (milik VharAnime);
//      server lebih baru -> popup force tampil; versi sama -> toast.
// Jalankan: node tests/test-v1.19.js
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(APP_DIR, '..', '..', 'AndroidManifest.xml'), 'utf8');
const buildSh = fs.readFileSync(path.join(__dirname, '..', 'build.sh'), 'utf8');
const stringsXml = fs.readFileSync(path.join(APP_DIR, '..', '..', 'res', 'values', 'strings.xml'), 'utf8');
function md5File(p) { return crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex'); }

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-dev-8.js) ---------- */
function makeEl(id) {
  const classes = new Set();
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '', hidden: false,
    parentNode: null, scrollLeft: 0, childNodes: [],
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
elements['splash-video'] = makeEl('splash-video');
elements['splash-video'].readyState = 4;
elements['splash-video'].ended = false;
elements['splash-video']._listeners = {};
elements['splash-video'].addEventListener = function (type, fn) {
  (elements['splash-video']._listeners[type] = elements['splash-video']._listeners[type] || []).push(fn);
};
elements['splash'] = makeEl('splash');
elements['splash-img'] = makeEl('splash-img');
elements['info-popup'] = makeEl('info-popup');
elements['info-popup'].classList.add('hidden');
elements['update-popup'] = makeEl('update-popup');
elements['update-popup'].classList.add('hidden');
elements['view'] = makeEl('view');
const listeners = {};
const docStub = {
  getElementById: function (id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll: function () { return []; },
  addEventListener: function (type, fn) {
    (listeners['doc:' + type] = listeners['doc:' + type] || []).push(fn);
  }
};
const lsData = { va_key: 'test-key', va_token: 'tok-test' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};

/* ---------- stub fetch: /app/latest (mode), /auth/me + /keycheck canned ---------- */
let latestMode = 'newer';
function fetchStub(url, opts) {
  let payload;
  if (url.indexOf('/api/v1/app/latest') >= 0) {
    if (latestMode === 'same') {
      payload = { success: true, data: { version_code: 33, version_name: '1.19-prototype', changelog: 'Sama.' } };
    } else if (latestMode === 'fail') {
      return Promise.reject(new Error('network down'));
    } else {
      payload = { success: true, data: { version_code: 99, version_name: '9.9-prototype', changelog: 'Versi tes lebih baru.' } };
    }
  } else if (url.indexOf('/auth/me') >= 0) {
    payload = { success: true, username: 'bro', email: 'bro@mail.com',
      key: { api_key: 'K123', tier: 'free', status: 'active', is_active: true,
        usage: { requests_this_month: 10 },
        limits: { requests_per_month: 1000, requests_per_minute: 50 },
        created_at: '2026-01-01T00:00:00Z', expires_at: '2026-12-31T00:00:00Z' } };
  } else if (url.indexOf('/keycheck') >= 0) {
    payload = { success: true, data: { tier: 'free', is_active: true,
      monthly_requests: 10, monthly_limit: 1000,
      created_at: '2026-01-01T00:00:00Z', expires_at: '2026-12-31T00:00:00Z',
      last_used: '2026-12-03T00:00:00Z', user: 'bro' } };
  } else {
    payload = { success: true, data: { items: [], pagination: { has_next: false } } };
  }
  return Promise.resolve({ ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify(payload)); } });
}

const sandbox = {
  console: console,
  setTimeout: setTimeout, clearTimeout: clearTimeout,
  Date: Date,
  AbortController: AbortController, URLSearchParams: URLSearchParams,
  location: { hash: '' },
  document: docStub,
  localStorage: lsStub,
  fetch: fetchStub,
  scrollTo: function () {},
  addEventListener: function (type, fn) {
    (listeners[type] = listeners[type] || []).push(fn);
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(appJs, sandbox);

function flush() {
  let p = Promise.resolve();
  for (let i = 0; i < 12; i++) p = p.then(function () {});
  return p;
}

(async function () {
  console.log('== Identitas rilis 1.19 ==');
  check('APP_VERSION = 1.19-prototype, code 33, IS_DEV false',
    sandbox.APP_VERSION === '1.19-prototype' && sandbox.APP_VERSION_CODE === 33 && sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 33 + 1.19-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="33"') >= 0 &&
    manifest.indexOf('android:versionName="1.19-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.19-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.19-prototype-armeabi-v7a.apk"') >= 0);
  check('splash "VharAnime" (tanpa Dev) + header tanpa badge DEV',
    indexHtml.indexOf('splash-title">VharAnime<') >= 0 &&
    indexHtml.indexOf('VharAnime Dev') < 0 && indexHtml.indexOf('dev-badge') < 0);
  check('strings.xml: app_name VharAnime (tanpa Dev)',
    stringsXml.indexOf('<string name="app_name">VharAnime</string>') >= 0);
  check('ikon rilis: semua density berbeda dari set DEV (tanpa pill DEV)',
    ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].every(function (d) {
      const rel = path.join('res', 'mipmap-' + d, 'ic_launcher.png');
      const devP = path.join(__dirname, '..', '..', 'app-dev', 'app', 'src', 'main', rel);
      const relP = path.join(__dirname, '..', 'app', 'src', 'main', rel);
      return md5File(devP) !== md5File(relP);
    }) && md5File(path.join(__dirname, '..', '..', 'app-dev', 'app', 'src', 'main', 'res', 'drawable', 'ic_launcher_foreground.png')) !==
      md5File(path.join(__dirname, '..', 'app', 'src', 'main', 'res', 'drawable', 'ic_launcher_foreground.png')));
  check('APP_LATEST_URL = /api/v1/app/latest (milik VharAnime, bukan komik)',
    sandbox.APP_LATEST_URL === 'https://api.vharasc.dev/api/v1/app/latest', sandbox.APP_LATEST_URL);

  console.log('== Accordion Beranda: Latest + Movie ==');
  sandbox.state.home = {
    latest: [
      { title: 'Anime A', sources: [
        { platform: 'anoboy', slug: 'anime-a', thumbnail: 'https://x/a.jpg', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '2026-11-28' },
        { platform: 'samehadaku', slug: 'anime-a', thumbnail: '', episode: 'Episode 12', type: 'TV', status: 'Ongoing', date: '' } ] },
      { title: 'Anime B', sources: [
        { platform: 'samehadaku', slug: 'anime-b', thumbnail: '', episode: 'Episode 1', type: '', status: '', date: '' } ] }
    ],
    movieByPlatform: [
      { platform: 'anoboy', items: [{ title: 'Movie X', slug: 'movie-x', thumbnail: 'https://x/mx.jpg' }] },
      { platform: 'donghive', items: [{ title: 'Movie D', slug: 'movie-d', thumbnail: 'https://x/md.jpg' }] }
    ],
    failed: []
  };
  sandbox.state.homeFilter = 'all';
  sandbox.state.homeMovieFilter = 'anoboy';
  sandbox.renderHomeBody(sandbox.state.token);
  let html = elements['view'].innerHTML;
  check('pemilih platform Latest adalah accordion (bukan <select> native)',
    html.indexOf('id="dev-acc-plat"') >= 0 &&
    html.indexOf('<select') < 0 && html.indexOf('dev-plat-select') < 0);
  check('accordion Latest: header pilihan aktif + daftar 6 platform + Semua',
    html.indexOf('dev-acc-label">Semua Platform<') >= 0 &&
    html.indexOf("setHomeFilter('anoboy')") >= 0 &&
    html.indexOf("setHomeFilter('samehadaku')") >= 0 &&
    html.indexOf("setHomeFilter('donghive')") >= 0 &&
    html.indexOf("setHomeFilter('all')") >= 0);
  check('accordion Latest: dot warna platform ada di daftar',
    html.indexOf('style="background:#38bdf8"') >= 0 &&
    html.indexOf('style="background:#14b8a6"') >= 0);
  check('pemilih platform Movie adalah accordion (bukan <select>)',
    html.indexOf('id="dev-acc-movie"') >= 0 &&
    html.indexOf('dev-acc-label">Anoboy<') >= 0 &&
    html.indexOf("setHomeMovieFilter('donghive')") >= 0);
  check('CSS accordion ada (daftar tersembunyi + chevron berputar saat terbuka)',
    appCss.indexOf('.dev-acc-list') >= 0 && appCss.indexOf('.dev-acc.open .dev-acc-list') >= 0 &&
    appCss.indexOf('.dev-acc.open .dev-acc-chev') >= 0 &&
    appCss.indexOf('.dev-plat-select') < 0);
  const accPlat = docStub.getElementById('dev-acc-plat');
  const accMovie = docStub.getElementById('dev-acc-movie');
  accPlat.classList.add('open');
  sandbox.toggleDevAcc('dev-acc-movie');
  check('toggleDevAcc: buka satu accordion menutup yang lain',
    !accPlat.classList.contains('open') && accMovie.classList.contains('open'));
  sandbox.toggleDevAcc('dev-acc-movie');
  check('toggleDevAcc kedua kali menutup accordion yang sama',
    !accMovie.classList.contains('open'));
  sandbox.setHomeFilter('anoboy');
  html = elements['view'].innerHTML;
  check('pilih platform lewat accordion mengubah header + filter Latest',
    html.indexOf('dev-acc-label">Anoboy<') >= 0 &&
    html.indexOf('Anime A') >= 0 && html.indexOf('Anime B') < 0);
  sandbox.setHomeFilter('all');
  sandbox.setHomeMovieFilter('donghive');
  html = elements['view'].innerHTML;
  check('pilih platform Movie lewat accordion mengubah header + daftar movie',
    html.indexOf('dev-acc-label">Donghive<') >= 0 &&
    html.indexOf('Movie D') >= 0 && html.indexOf('Movie X') < 0);
  sandbox.setHomeMovieFilter('anoboy');

  console.log('== Collapse Pengaturan ==');
  sandbox.renderSettings(sandbox.state.token);
  const setHtml = elements['view'].innerHTML;
  check('Pengaturan: keenam kartu dirender tertutup (Akun, API key, Sumber aktif, Data lokal, Log Error, Tentang)',
    (setHtml.match(/setting-card collapsed/g) || []).length === 6);
  check('Pengaturan: tiap kartu punya header collapse (chevron) + isi terbungkus',
    (setHtml.match(/class="set-head"/g) || []).length === 6 &&
    (setHtml.match(/class="set-body"/g) || []).length === 6 &&
    (setHtml.match(/aria-expanded="false"/g) || []).length === 6);
  check('Pengaturan: isi kartu tetap ada (Cek Pembaruan, Tentang 1.19-prototype)',
    setHtml.indexOf('Cek Pembaruan') >= 0 && setHtml.indexOf('1.19-prototype') >= 0 &&
    setHtml.indexOf('Buka halaman aplikasi') >= 0);
  check('CSS collapse ada (isi tertutup + chevron berputar saat terbuka)',
    appCss.indexOf('.setting-card.collapsed .set-body') >= 0 &&
    appCss.indexOf('.setting-card:not(.collapsed) .set-chev') >= 0);
  const fakeCard = makeEl('fake-card');
  fakeCard.classList.add('setting-card');
  fakeCard.classList.add('collapsed');
  fakeCard.innerHTML = '<input id="fake-otp" value="123456">';
  const fakeHead = makeEl('fake-head');
  fakeHead.parentNode = fakeCard;
  const expandedMarks = [];
  fakeHead.setAttribute = function (k, v) { expandedMarks.push(k + '=' + v); };
  sandbox.toggleSettingCard(fakeHead);
  check('toggleSettingCard membuka kartu tertutup tanpa mengubah isi kartu',
    !fakeCard.classList.contains('collapsed') &&
    fakeCard.innerHTML === '<input id="fake-otp" value="123456">' &&
    expandedMarks.indexOf('aria-expanded=true') >= 0);
  sandbox.toggleSettingCard(fakeHead);
  check('toggleSettingCard kedua kali menutup kartu lagi',
    fakeCard.classList.contains('collapsed') &&
    expandedMarks.indexOf('aria-expanded=false') >= 0);

  console.log('== Collapse Akun (belum login) + pengecualian auto-open ==');
  delete lsData.va_token; // paksa mode belum login
  sandbox.state.auth.mode = 'login';
  sandbox.renderAccount(sandbox.state.token);
  const accHtml = elements['view'].innerHTML;
  check('Akun (belum login): kartu form Login collapsible + tertutup',
    accHtml.indexOf('setting-card collapsed') >= 0 && accHtml.indexOf('<h2>Login</h2>') >= 0);
  sandbox.state.auth.mode = 'forgot';
  sandbox.renderAccount(sandbox.state.token);
  check('Akun: kartu Lupa Password collapsible + tertutup (langkah 1)',
    elements['view'].innerHTML.indexOf('<h2>Lupa Password</h2>') >= 0 &&
    elements['view'].innerHTML.indexOf('setting-card collapsed') >= 0);
  sandbox.state.auth.mode = 'register';
  sandbox.renderAccount(sandbox.state.token);
  check('Akun: kartu Daftar collapsible + iframe Turnstile tetap ada di dalamnya',
    elements['view'].innerHTML.indexOf('<h2>Daftar akun baru</h2>') >= 0 &&
    elements['view'].innerHTML.indexOf('id="turnstile-frame"') >= 0);
  const keyCardHtml = sandbox.keyInfoCardHtml({ tier: 'free', is_active: true, monthly_requests: 10, monthly_limit: 1000, expires_at: null, last_used: null });
  check('kartu info key (Akun, belum login) juga collapsible + tertutup',
    keyCardHtml.indexOf('setting-card collapsed') >= 0 && keyCardHtml.indexOf('API key tersimpan') >= 0);
  // Auto-open: stub view.querySelector ala DOM nyata (test-dev-8 tidak
  // menyediakannya) — renderAccount harus membuka kartu form pertama.
  const autoCard = makeEl('auto-card');
  autoCard.classList.add('setting-card');
  autoCard.classList.add('collapsed');
  const autoHead = makeEl('auto-head');
  const autoMarks = [];
  autoHead.setAttribute = function (k, v) { autoMarks.push(k + '=' + v); };
  autoCard.querySelector = function () { return autoHead; };
  elements['view'].querySelector = function (sel) {
    if (sel === '.setting-card') return autoCard;
    return null;
  };
  sandbox.state.auth.mode = 'forgot';
  sandbox.renderAccount(sandbox.state.token);
  check('pengecualian auto-open: kartu form pertama dibuka saat render Akun',
    !autoCard.classList.contains('collapsed') &&
    autoMarks.indexOf('aria-expanded=true') >= 0);
  delete elements['view'].querySelector;

  console.log('== Collapse Akun (sudah login) ==');
  lsData.va_token = 'tok-test';
  sandbox.renderAccountLoggedIn(sandbox.state.token);
  await flush();
  const loggedHtml = elements['view'].innerHTML;
  check('Akun (login): kelima kartu dirender tertutup (profil, API key, Pemakaian, Detail key, Logout)',
    (loggedHtml.match(/setting-card collapsed/g) || []).length === 5);
  check('Akun (login): profil + Pemakaian total tampil di dalam kartu',
    loggedHtml.indexOf('bro@mail.com') >= 0 &&
    loggedHtml.indexOf('Pemakaian total') >= 0 &&
    loggedHtml.indexOf('Logout') >= 0);

  console.log('== Cek pembaruan AKTIF di rilis (endpoint /app/latest) ==');
  function resetPopups() {
    ['info-popup', 'update-popup'].forEach(function (id) {
      sandbox.document.getElementById(id).classList.add('hidden');
    });
    sandbox.forceUpdateShown = false;
    sandbox.updateCheckDone = false;
    if (elements['toast']) elements['toast'].textContent = '';
  }
  function isHidden(id) { return elements[id] ? elements[id].classList.contains('hidden') : true; }
  latestMode = 'newer';
  resetPopups();
  const r1 = await sandbox.checkForUpdate(false);
  await flush();
  check('server lebih baru (code 99 > 33): checkForUpdate true + popup force tampil',
    r1 === true && !isHidden('update-popup'));
  check('popup force: versi + changelog terisi dari server',
    elements['update-ver'].textContent === 'v9.9-prototype' &&
    elements['update-changelog'].textContent === 'Versi tes lebih baru.');
  check('popup force: tombol unduh menyebut versi baru',
    elements['update-btn'].textContent === 'Unduh v9.9-prototype');
  latestMode = 'same';
  resetPopups();
  const r2 = await sandbox.checkForUpdate(true);
  await flush();
  check('versi sama (code 33): checkForUpdate false + popup tetap hidden + toast terbaru',
    r2 === false && isHidden('update-popup') &&
    (elements['toast'] ? elements['toast'].textContent : '').indexOf('terbaru') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.log('ERROR: ' + (e && e.stack || e)); process.exit(1); });
