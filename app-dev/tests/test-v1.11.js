// Tes headless v1.11 — Cek versi + popup force update + pengumuman baru + Tentang.
//  (1) checkForUpdate: server lebih baru -> popup force tampil (versi +
//      changelog terisi), popup info disembunyikan; sama/lama -> tidak tampil.
//  (2) Fail-open: fetch gagal -> tidak ada popup, tidak throw.
//  (3) Cek manual (Tentang): sudah terbaru -> toast; gagal -> toast error.
//  (4) Deteksi ganti versi: setelah update, popup info muncul sekali walau
//      snooze masih aktif; setelah itu snooze dihormati lagi.
//  (5) Pengumuman baru (index.html) + popup force tanpa tombol tutup.
//  (6) Tentang: hanya info aplikasi + tombol Cek Pembaruan.
//  (7) Pemutar video TIDAK disentuh (sandbox tetap 2).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.11.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (classList sungguhan) ---------- */
function makeEl(id) {
  const classes = new Set(id === 'info-popup' || id === 'update-popup' ? ['hidden'] : []);
  const el = {
    id: id, innerHTML: '', textContent: '', title: '',
    disabled: false, style: {}, value: '', type: '', parentNode: null,
    classList: {
      add: function (c) { classes.add(c); },
      remove: function (c) { classes.delete(c); },
      toggle: function (c) { if (classes.has(c)) classes.delete(c); else classes.add(c); },
      contains: function (c) { return classes.has(c); }
    },
    addEventListener: function () {}, setAttribute: function () {},
    getAttribute: function () { return ''; }
  };
  Object.defineProperty(el, 'className', {
    get: function () { return Array.from(classes).join(' '); },
    set: function (v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach(function (c) { classes.add(c); }); }
  });
  el._classes = classes;
  return el;
}
const elements = {};
const docStub = {
  getElementById: function (id) {
    if (!elements[id]) elements[id] = makeEl(id);
    return elements[id];
  },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  createElement: function () { return makeEl(''); },
  body: { appendChild: function () {}, removeChild: function () {} },
  execCommand: function () { return true; }
};
const lsData = {};
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};
function jsonRes(status, obj) {
  return Promise.resolve({
    ok: status >= 200 && status < 300, status: status,
    text: function () { return Promise.resolve(JSON.stringify(obj)); }
  });
}
// Mode respons /app/latest yang bisa diubah tiap tes.
let latestMode = 'newer';
function fetchStub(url, opts) {
  opts = opts || {};
  if (url.indexOf('/api/v1/app/latest') >= 0) {
    if (latestMode === 'fail') return Promise.reject(new Error('network down'));
    if (latestMode === 'same') {
      return jsonRes(200, { status: 200, success: true, author: 'noe999x',
        data: { version_code: 14, version_name: '1.12-prototype', changelog: 'Sama.' } });
    }
    if (latestMode === 'older') {
      return jsonRes(200, { status: 200, success: true, author: 'noe999x',
        data: { version_code: 12, version_name: '1.10-prototype', changelog: 'Lama.' } });
    }
    return jsonRes(200, { status: 200, success: true, author: 'noe999x',
      data: { version_code: 15, version_name: '1.13-prototype',
        changelog: 'Perbaikan bug dan peningkatan performa.' } });
  }
  return jsonRes(200, { success: true, data: { items: [], pagination: { has_next: false } } });
}
const sandbox = {
  console: console,
  setTimeout: setTimeout, clearTimeout: clearTimeout,
  setInterval: setInterval, clearInterval: clearInterval,
  AbortController: AbortController, URLSearchParams: URLSearchParams,
  location: { hash: '' },
  document: docStub,
  localStorage: lsStub,
  navigator: {},
  fetch: fetchStub,
  scrollTo: function () {},
  addEventListener: function () {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(appJs, sandbox);

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 25); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }
function isHidden(id) { return elements[id] ? elements[id].classList.contains('hidden') : true; }
function resetPopups() {
  ['info-popup', 'update-popup'].forEach(function (id) {
    sandbox.document.getElementById(id).classList.add('hidden');
  });
  sandbox.forceUpdateShown = false;
  sandbox.updateCheckDone = false;
  if (elements.toast) elements.toast.textContent = '';
}

(async function () {
  console.log('== Versi ==');
  check('APP_VERSION = 1.12-prototype', sandbox.APP_VERSION === '1.12-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 14', sandbox.APP_VERSION_CODE === 14, String(sandbox.APP_VERSION_CODE));
  check('APP_LATEST_URL = /api/v1/app/latest',
    sandbox.APP_LATEST_URL === 'https://api.vharasc.dev/api/v1/app/latest', sandbox.APP_LATEST_URL);
  check('manifest: versionCode 14 + versionName 1.12-prototype',
    manifest.indexOf('android:versionCode="14"') >= 0 &&
    manifest.indexOf('android:versionName="1.12-prototype"') >= 0);

  console.log('== checkForUpdate: server lebih baru -> popup force ==');
  latestMode = 'newer';
  resetPopups();
  const r1 = await sandbox.checkForUpdate(false);
  await flush(40);
  check('versi 15 > 14: checkForUpdate true + popup force tampil',
    r1 === true && !isHidden('update-popup'));
  check('popup force: versi + changelog terisi dari server',
    elements['update-ver'].textContent === 'v1.13-prototype' &&
    elements['update-changelog'].textContent === 'Perbaikan bug dan peningkatan performa.');
  check('popup force: tombol unduh menyebut versi baru',
    elements['update-btn'].textContent === 'Unduh v1.13-prototype');
  check('popup force tampil: popup info disembunyikan',
    isHidden('info-popup'));

  console.log('== checkForUpdate: sama / lebih lama -> tidak ada popup ==');
  latestMode = 'same';
  resetPopups();
  const r2 = await sandbox.checkForUpdate(false);
  await flush(40);
  check('versi 14 == 14: false + popup force tetap hidden', r2 === false && isHidden('update-popup'));
  latestMode = 'older';
  resetPopups();
  const r3 = await sandbox.checkForUpdate(false);
  await flush(40);
  check('versi 12 < 14: false + popup force tetap hidden', r3 === false && isHidden('update-popup'));

  console.log('== checkForUpdate: fail-open saat fetch gagal ==');
  latestMode = 'fail';
  resetPopups();
  let threw = false;
  try { await sandbox.checkForUpdate(false); } catch (e) { threw = true; }
  await flush(40);
  check('fetch gagal (offline): tidak throw + tidak ada popup', !threw && isHidden('update-popup'));

  console.log('== checkForUpdate: sekali per launch, kecuali manual ==');
  latestMode = 'newer';
  resetPopups();
  await sandbox.checkForUpdate(false);
  await flush(40);
  check('panggilan otomatis pertama jalan (popup tampil)', !isHidden('update-popup'));
  resetPopups();
  latestMode = 'same';
  const r4 = await sandbox.checkForUpdate(false);
  check('panggilan otomatis kedua di launch yang sama: dilewati (guard)',
    r4 === false && sandbox.updateCheckDone === true && isHidden('update-popup'));
  const r5 = await sandbox.checkForUpdate(true);
  await flush(40);
  check('cek manual: guard dilewati + toast versi terbaru',
    r5 === false && elements.toast.textContent.indexOf('versi terbaru') >= 0);
  latestMode = 'fail';
  resetPopups();
  await sandbox.checkForUpdate(true);
  await flush(40);
  check('cek manual gagal: toast minta periksa koneksi',
    elements.toast.textContent.indexOf('periksa koneksimu') >= 0);

  console.log('== Popup info: deteksi ganti versi ==');
  resetPopups();
  delete lsData.va_last_seen_version_code;
  delete lsData.va_info_popup_until;
  sandbox.maybeShowInfoPopup();
  check('install/pertama kali (lastSeen kosong): popup tampil + lastSeen disimpan 14',
    !isHidden('info-popup') && lsData.va_last_seen_version_code === '14');
  resetPopups();
  lsData.va_last_seen_version_code = '12';
  lsData.va_info_popup_until = String(Date.now() + 3600000); // snooze masih aktif
  sandbox.maybeShowInfoPopup();
  check('setelah update 13 -> 14: popup tampil walau snooze aktif',
    !isHidden('info-popup'));
  resetPopups();
  lsData.va_last_seen_version_code = '14';
  lsData.va_info_popup_until = String(Date.now() + 3600000);
  sandbox.maybeShowInfoPopup();
  check('versi sama + snooze aktif: popup tetap hidden', isHidden('info-popup'));
  resetPopups();
  lsData.va_last_seen_version_code = '14';
  delete lsData.va_info_popup_until;
  sandbox.maybeShowInfoPopup();
  check('versi sama + tanpa snooze: popup tampil', !isHidden('info-popup'));
  resetPopups();
  lsData.va_last_seen_version_code = '14';
  sandbox.forceUpdateShown = true;
  sandbox.maybeShowInfoPopup();
  check('popup force sedang tampil: popup info tidak ikut tampil', isHidden('info-popup'));
  sandbox.forceUpdateShown = false;

  console.log('== Alur launch: hideSplash -> cek versi ==');
  resetPopups();
  delete lsData.va_last_seen_version_code;
  delete lsData.va_info_popup_until;
  latestMode = 'newer';
  sandbox.splashState.hidden = false;
  sandbox.splashState.shownAt = Date.now() - 9000;
  sandbox.splashState.videoDone = true; // v1.21-dev: video sudah selesai
  sandbox.hideSplash();
  await flush(60);
  check('launch + versi baru: popup force tampil, info disembunyikan',
    !isHidden('update-popup') && isHidden('info-popup'));
  resetPopups();
  lsData.va_last_seen_version_code = '14';
  latestMode = 'same';
  sandbox.splashState.hidden = false;
  sandbox.splashState.shownAt = Date.now() - 9000;
  sandbox.hideSplash();
  await flush(60);
  check('launch + versi sama: popup info tampil, force hidden',
    !isHidden('info-popup') && isHidden('update-popup'));

  console.log('== Pengumuman baru (index.html) ==');
  check('teks pengumuman baru tampil',
    indexHtml.indexOf('Tanpa iklan, tanpa biaya langganan, 100% sepenuhnya gratis') >= 0 &&
    indexHtml.indexOf('masih versi prototipe') >= 0 &&
    indexHtml.indexOf('yang terpenting, usable') >= 0);
  check('pengumuman: link Telegram + credit AI by Hero',
    indexHtml.indexOf('openExternal(TELEGRAM_URL)') >= 0 &&
    indexHtml.indexOf('Aplikasi dibangun oleh AI by Hero') >= 0);
  check('teks dummy lama sudah tidak ada',
    indexHtml.indexOf('Ini pengumuman contoh') < 0 &&
    indexHtml.indexOf('Versi 1.5: splash baru') < 0);
  check('popup force ada di index.html (tanpa tombol tutup/snooze)',
    indexHtml.indexOf('id="update-popup"') >= 0 &&
    indexHtml.indexOf('Pembaruan Wajib') >= 0 &&
    indexHtml.indexOf('id="update-ver"') >= 0 &&
    indexHtml.indexOf('id="update-changelog"') >= 0 &&
    indexHtml.indexOf('id="update-btn"') >= 0 &&
    indexHtml.indexOf("openExternal(SITE_URL + '/app')") >= 0 &&
    (indexHtml.match(/closeInfoPopup/g) || []).length === 3 &&
    (indexHtml.match(/popup-x/g) || []).length === 1);
  check('CSS: #update-popup di atas info-popup (z-index 220)',
    appCss.indexOf('#update-popup') >= 0 && appCss.indexOf('z-index: 220') >= 0);

  console.log('== Pengaturan > Tentang ==');
  sandbox.renderSettings(0);
  check('Tentang: versi + kode versi tampil',
    viewHtml().indexOf('1.12-prototype') >= 0 &&
    viewHtml().indexOf('Kode versi: 14') >= 0);
  check('Tentang: tombol Cek Pembaruan (manual)',
    viewHtml().indexOf('Cek Pembaruan') >= 0 &&
    viewHtml().indexOf('checkForUpdate(true)') >= 0);
  check('Tentang: tombol ke halaman aplikasi (/app)',
    viewHtml().indexOf('Buka halaman aplikasi') >= 0 &&
    viewHtml().indexOf('https://api.vharasc.dev/app') >= 0);
  check('Tentang: hanya info aplikasi (tanpa API/sumber/Laporkan Bug)',
    (function () {
      var t = viewHtml().slice(viewHtml().indexOf('<h2>Tentang</h2>'));
      return t.indexOf('Sumber data') < 0 && t.indexOf('Laporkan Bug') < 0 &&
        t.indexOf('layer apps_v1') < 0 && t.indexOf('Buka api.vharasc.dev') < 0;
    })());
  check('Laporkan Bug ada di kartu Log Error (samping Hapus log), bukan di Tentang',
    viewHtml().indexOf('Laporkan Bug') > viewHtml().indexOf('Hapus log') &&
    viewHtml().indexOf('Laporkan Bug') < viewHtml().indexOf('<h2>Tentang</h2>'));

  console.log('== Pemutar ==');
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2 (pemutar tidak disentuh)',
    sandboxCount === 2, 'count=' + sandboxCount);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
