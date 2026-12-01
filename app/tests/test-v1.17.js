// Tes headless v1.17 — splash full 8 detik + poster popup (gaya Sakunime):
//  (1) hideSplash() saat data siap TAPI video belum selesai -> splash TIDAK hilang.
//  (2) video `ended` setelah data siap -> splash hilang.
//  (3) video `ended` DULU, baru data siap -> splash hilang saat hideSplash() dipanggil.
//  (4) video gagal (splashVideoFallback) + data siap -> splash hilang setelah
//      minimum singkat 1600ms (bukan 8 detik).
//  (5) failsafe 15 detik memaksa sembunyi walau video/data belum siap.
//  (6) index.html: video tanpa `loop`; pengaman inline 15000ms.
//  (7) Popup info + update memakai poster (popup-poster-vharanime.webp),
//      bukan avatar-alt; app.css punya aturan .popup-poster; aset ada.
//  (8) ensureDetail thumbnail fix (1.20-dev) masih ada (regresi).
// Jalankan: node tests/test-v1.17.js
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

/* ---------- jam + timer palsu (deterministik) ---------- */
let fakeNow = 1000000;
let timerSeq = 0;
let timers = [];
function fakeSetTimeout(fn, ms) {
  const id = ++timerSeq;
  timers.push({ id: id, fn: fn, due: fakeNow + (ms || 0), cancelled: false });
  return id;
}
function fakeClearTimeout(id) {
  timers.forEach(function (t) { if (t.id === id) t.cancelled = true; });
}
function advance(ms) {
  const target = fakeNow + ms;
  let guard = 0;
  while (guard++ < 500) {
    let next = null;
    timers.forEach(function (t) {
      if (!t.cancelled && t.due <= target && (!next || t.due < next.due)) next = t;
    });
    if (!next) break;
    fakeNow = next.due;
    next.cancelled = true;
    next.fn();
  }
  fakeNow = target;
}
function FakeDate() { return new Date(fakeNow); }
FakeDate.now = function () { return fakeNow; };
FakeDate.parse = Date.parse;
FakeDate.UTC = Date.UTC;

/* ---------- stub DOM / browser (pola test-dev-6.js) ---------- */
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
function makeVideoEl() {
  const el = makeEl('splash-video');
  el.readyState = 4;
  el.ended = false;
  el._listeners = {};
  el.addEventListener = function (type, fn) {
    (el._listeners[type] = el._listeners[type] || []).push(fn);
  };
  el.fire = function (type) {
    (el._listeners[type] || []).forEach(function (fn) { fn(); });
  };
  return el;
}
const elements = {};
elements['splash-video'] = makeVideoEl();
elements['splash'] = makeEl('splash');
elements['splash-img'] = makeEl('splash-img');
elements['info-popup'] = makeEl('info-popup');
elements['info-popup'].classList.add('hidden');
elements['update-popup'] = makeEl('update-popup');
elements['update-popup'].classList.add('hidden');
elements['view'] = makeEl('view');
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
function fetchStub(url) { return okRes({ items: [], pagination: { has_next: false } }); }
const sandbox = {
  console: console,
  setTimeout: fakeSetTimeout, clearTimeout: fakeClearTimeout,
  Date: FakeDate,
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

function splashHidden() {
  return sandbox.splashState.hidden === true &&
    elements['splash'].classList.contains('hide');
}
function resetSplash() {
  // State bersih + failsafe baru 15 detik (listener 'ended' tetap dari arm awal).
  if (sandbox.splashState.timer) fakeClearTimeout(sandbox.splashState.timer);
  sandbox.splashState.hidden = false;
  sandbox.splashState.videoDone = false;
  sandbox.splashState.videoFailed = false;
  sandbox.splashState.dataReady = false;
  sandbox.splashState.shownAt = fakeNow;
  sandbox.splashState.timer = fakeSetTimeout(sandbox.doHideSplash, 15000);
  elements['splash'] = makeEl('splash');
}

(async function () {
  sandbox.armSplashFailsafe();

  console.log('== Identitas rilis 1.17 ==');
  check('APP_VERSION = 1.17-prototype', sandbox.APP_VERSION === '1.17-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 28', sandbox.APP_VERSION_CODE === 28, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = false', sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 28 + 1.17-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="28"') >= 0 &&
    manifest.indexOf('android:versionName="1.17-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.17-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.17-prototype-armeabi-v7a.apk"') >= 0);

  console.log('== Splash full 8 detik: data siap dulu, video belum selesai ==');
  resetSplash();
  sandbox.hideSplash(); // data siap
  check('data siap tapi video belum ended -> splash TIDAK hilang',
    !splashHidden(), 'hidden=' + sandbox.splashState.hidden);
  check('dataReady tercatat', sandbox.splashState.dataReady === true);

  console.log('== Splash full 8 detik: video ended setelah data siap ==');
  elements['splash-video'].fire('ended');
  check('video ended + data siap -> splash langsung mencoba sembunyi (tunggu 8 detik)',
    !splashHidden(), 'masih menunggu minimum 8 detik');
  advance(8000);
  check('setelah 8 detik sejak tampil -> splash hilang',
    splashHidden(), 'hidden=' + sandbox.splashState.hidden);

  console.log('== Splash full 8 detik: video ended dulu, baru data siap ==');
  resetSplash();
  elements['splash-video'].fire('ended');
  check('video ended tapi data belum siap -> splash TIDAK hilang',
    !splashHidden());
  sandbox.hideSplash(); // data siap belakangan
  advance(8000);
  check('data siap belakangan -> splash hilang setelah 8 detik',
    splashHidden());

  console.log('== Splash full 8 detik: video gagal -> minimum singkat 1600ms ==');
  resetSplash();
  sandbox.splashVideoFallback();
  check('video gagal -> videoFailed + videoDone tercatat',
    sandbox.splashState.videoFailed === true && sandbox.splashState.videoDone === true);
  sandbox.hideSplash();
  check('video gagal + data siap -> belum hilang sebelum 1600ms',
    !splashHidden());
  advance(1600);
  check('video gagal + data siap -> hilang setelah 1600ms',
    splashHidden());

  console.log('== Splash full 8 detik: failsafe 15 detik memaksa sembunyi ==');
  resetSplash();
  advance(15000);
  check('tanpa video ended + tanpa data -> failsafe 15 detik menyembunyikan splash',
    splashHidden());

  console.log('== Splash full 8 detik: markup index.html ==');
  const videoTag = (indexHtml.match(/<video[^>]*id="splash-video"[^>]*>/) || [''])[0];
  check('video splash tanpa `loop` (main satu putaran penuh)',
    videoTag !== '' && videoTag.indexOf('loop') < 0, videoTag);
  check('pengaman inline 15000ms bila app.js gagal',
    indexHtml.indexOf('__splashFailsafe') >= 0 && indexHtml.indexOf('15000') >= 0);
  check('app.js punya tryHideSplash/doHideSplash/onSplashVideoEnded',
    appJs.indexOf('function tryHideSplash(') >= 0 &&
    appJs.indexOf('function doHideSplash(') >= 0 &&
    appJs.indexOf('function onSplashVideoEnded(') >= 0);

  console.log('== Poster popup (gaya Sakunime) ==');
  const infoPopup = indexHtml.slice(indexHtml.indexOf('id="info-popup"'), indexHtml.indexOf('id="update-popup"'));
  const updatePopup = indexHtml.slice(indexHtml.indexOf('id="update-popup"'));
  check('popup pengumuman memakai poster, bukan avatar',
    infoPopup.indexOf('popup-poster-vharanime.webp') >= 0 &&
    infoPopup.indexOf('popup-avatar') < 0);
  check('popup pembaruan memakai poster, bukan avatar',
    updatePopup.indexOf('popup-poster-vharanime.webp') >= 0 &&
    updatePopup.indexOf('popup-avatar') < 0);
  check('teks tetap di bawah gambar (h2 + body setelah img poster)',
    infoPopup.indexOf('popup-poster') < infoPopup.indexOf('<h2>') &&
    infoPopup.indexOf('<h2>') < infoPopup.indexOf('popup-body'));
  check('app.css punya aturan .popup-poster',
    appCss.indexOf('.popup-poster') >= 0);
  check('aset poster ada di rilis dan > 50KB',
    fs.existsSync(path.join(APP_DIR, 'popup-poster-vharanime.webp')) &&
    fs.statSync(path.join(APP_DIR, 'popup-poster-vharanime.webp')).size > 50000);

  console.log('== Regresi: fix thumbnail 1.20-dev masih ada ==');
  check('ensureDetail mensyaratkan cached.thumbnail',
    appJs.indexOf('Array.isArray(cached.episode_list) && cached.thumbnail') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.log('ERROR: ' + (e && e.stack || e)); process.exit(1); });
