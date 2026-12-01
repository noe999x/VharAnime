// Tes headless v1.9 — temuan 1 audit key: label "Bulan ini" menyesatkan.
//  (1) Label pemakaian di layar Akun (login + belum login) diganti jadi
//      "Pemakaian total" — angkanya counter seumur hidup key, bukan bulanan.
//  (2) Baris "Total request" duplikat dihapus di kedua kartu — angkanya
//      selalu sama dengan Pemakaian total, menampilkannya dua kali hanya
//      membingungkan. "Terakhir dipakai" + "Batas per menit" tetap ada.
//  (3) Pemutar video TIDAK disentuh (sandbox tetap 2).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.9.js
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

/* ---------- stub DOM / browser (pola test-v1.2.js) ---------- */
function makeEl(id) {
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '', type: '',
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
function fetchStub(url, opts) {
  opts = opts || {};
  // Data REALISTIS: monthly_requests == total_requests (keduanya counter
  // seumur hidup key, selalu sama di produksi).
  if (url.indexOf('/api/v1/auth/me') >= 0) {
    if ((opts.headers || {}).Authorization === 'Bearer jwt-token-abc') {
      return jsonRes(200, { success: true, email: 'u@example.com', username: 'user1',
        key: { api_key: 'key-xyz', tier: 'free', is_active: true,
          created_at: '2026-11-24T00:00:00', expires_at: '2026-12-01T00:00:00',
          usage: { total_requests: 120, requests_this_month: 120 },
          limits: { requests_per_minute: 50, requests_per_month: 1000 } } });
    }
    return jsonRes(401, { detail: 'Token tidak valid atau sudah kadaluarsa' });
  }
  if (url.indexOf('/api/v1/keycheck') >= 0) {
    return jsonRes(200, { success: true, data: { valid: true, key: 'key-xyz', tier: 'free',
      user: 'u@example.com', monthly_requests: 120, total_requests: 120, monthly_limit: 1000,
      created_at: '2026-11-24T00:00:00', last_used: '2026-11-24T20:00:00', is_active: true } });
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
function resetAuthState() {
  delete lsData.va_token; delete lsData.va_account; delete lsData.va_key;
  sandbox.state.auth = { mode: 'login', email: '', username: '', notice: '', otpCooldownUntil: 0, otpTimer: null };
  sandbox.state.account = { profile: null, keyInfo: null, loaded: false, sessionExpired: false };
}

(async function () {
  console.log('== Kartu info key (belum login): keyInfoCardHtml langsung ==');
  const cardLimited = sandbox.keyInfoCardHtml({ tier: 'free', monthly_requests: 120,
    monthly_limit: 1000, total_requests: 120, last_used: '2026-11-24T20:00:00', is_active: true });
  check('kartu ber-limit: label "Pemakaian total: 120 / 1000"',
    cardLimited.indexOf('Pemakaian total: <b>120 / 1000</b>') >= 0, cardLimited.slice(0, 200));
  check('kartu ber-limit: tanpa kata "Bulan ini"',
    cardLimited.indexOf('Bulan ini') < 0 && cardLimited.indexOf('bulan ini') < 0);
  check('kartu ber-limit: baris duplikat "Total request" hilang',
    cardLimited.indexOf('Total request') < 0);
  check('kartu ber-limit: progress bar + "Terakhir dipakai" tetap ada',
    cardLimited.indexOf('class="progress"') >= 0 && cardLimited.indexOf('Terakhir dipakai') >= 0);

  const cardUnlimited = sandbox.keyInfoCardHtml({ tier: 'owner', monthly_requests: 21593,
    monthly_limit: 999999, total_requests: 21593, is_active: true });
  check('kartu owner: "Pemakaian total: 21593 / 999999"',
    cardUnlimited.indexOf('Pemakaian total: <b>21593 / 999999</b>') >= 0);
  const cardNoLimit = sandbox.keyInfoCardHtml({ tier: 'free', monthly_requests: 5, is_active: true });
  check('kartu tanpa limit: "Pemakaian total: 5 (tanpa batas)"',
    cardNoLimit.indexOf('Pemakaian total: <b>5</b> (tanpa batas)') >= 0);

  console.log('== Layar Akun belum login (renderAccount + keycheck) ==');
  resetAuthState();
  lsData.va_key = 'key-xyz';
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  await flush(40);
  const keyBox = (elements['keyinfo-box'] || {}).innerHTML || '';
  check('keyinfo-box: "Pemakaian total: 120 / 1000"',
    keyBox.indexOf('Pemakaian total: <b>120 / 1000</b>') >= 0, keyBox.slice(0, 200));
  check('keyinfo-box: tanpa "Bulan ini" / "Total request"',
    keyBox.indexOf('Bulan ini') < 0 && keyBox.indexOf('Total request') < 0);

  console.log('== Layar Akun sudah login (renderAccountLoggedIn) ==');
  resetAuthState();
  lsData.va_token = 'jwt-token-abc';
  lsData.va_key = 'key-xyz';
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  await flush(40);
  const html = viewHtml();
  check('kartu Pemakaian: "Pemakaian total: 120 / 1000 request"',
    html.indexOf('Pemakaian total: <b>120 / 1000</b> request') >= 0, html.slice(0, 300));
  check('kartu Pemakaian: tanpa "Bulan ini" / "tanpa batas bulanan" / "Total request"',
    html.indexOf('Bulan ini') < 0 && html.indexOf('tanpa batas bulanan') < 0 &&
    html.indexOf('Total request') < 0);
  check('kartu Pemakaian: "Batas: 50 request/menit" tetap ada',
    html.indexOf('Batas: <b>50</b> request/menit') >= 0);
  check('kartu profil: username + tier tetap tampil',
    html.indexOf('user1') >= 0 && html.indexOf('FREE') >= 0);

  console.log('== Sumber: tidak ada sisa label bulanan ==');
  check('app.js: tanpa "Bulan ini" / "bulan ini" / "tanpa batas bulanan"',
    appJs.indexOf('Bulan ini') < 0 && appJs.indexOf('bulan ini') < 0 &&
    appJs.indexOf('tanpa batas bulanan') < 0);
  check('app.js: tanpa label "Total request"',
    appJs.indexOf('Total request') < 0);
  check('app.js: label baru "Pemakaian total" ada di kedua kartu',
    (appJs.match(/Pemakaian total/g) || []).length >= 4);

  console.log('== Pemutar video TIDAK disentuh (bukti) ==');
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2',
    sandboxCount === 2, 'count=' + sandboxCount);

  console.log('== Versi ==');
  check('APP_VERSION = 1.18-prototype', sandbox.APP_VERSION === '1.18-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 31 + versionName 1.18-prototype',
    manifest.indexOf('android:versionCode="31"') >= 0 &&
    manifest.indexOf('android:versionName="1.18-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
