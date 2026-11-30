// Tes headless DEV 1.17 — status key efektif di halaman Akun:
//  (1) keyStatus(): pakai `status` dari /me bila ada (active/inactive/
//      expired/limit_exceeded); kalau tidak ada, hitung lokal dari
//      is_active + pemakaian vs limit + kedaluwarsa. `is_active` saja
//      TIDAK cukup — key yang limitnya habis tetap is_active: true.
//  (2) Badge halaman Akun (login, /me): key 1008/1000 + status
//      limit_exceeded -> "Limit habis" (bukan "Key aktif").
//  (3) Kartu info key (belum login, /keycheck tanpa `status`):
//      1008/1000 -> "Limit habis" via hitung lokal.
//  (4) Kasus lain: expired -> "Kedaluwarsa", inactive -> "Key nonaktif",
//      aktif normal -> "Key aktif".
// Jalankan: node tests/test-dev-3.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-dev-2.js) ---------- */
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
const lsData = { va_key: 'ak_test_dummy', va_token: 'tok-test' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};
// Skenario /me + /keycheck yang sedang aktif (diubah tiap bagian tes).
let meScenario = 'limit';
let kcScenario = 'limit';
function meKey() {
  if (meScenario === 'limit') return {
    api_key: 'ak_test_dummy', tier: 'free', is_active: true, status: 'limit_exceeded',
    created_at: '2026-11-25T00:00:00', expires_at: '2026-12-02T00:00:00',
    usage: { requests_this_month: 1008 },
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
  if (meScenario === 'active') return {
    api_key: 'ak_test_dummy', tier: 'free', is_active: true, status: 'active',
    created_at: '2026-11-25T00:00:00', expires_at: '2026-12-02T00:00:00',
    usage: { requests_this_month: 500 },
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
  if (meScenario === 'expired') return {
    api_key: 'ak_test_dummy', tier: 'free', is_active: true, status: 'expired',
    created_at: '2026-11-25T00:00:00', expires_at: '2026-11-26T00:00:00',
    usage: { requests_this_month: 10 },
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
  if (meScenario === 'inactive') return {
    api_key: 'ak_test_dummy', tier: 'free', is_active: false, status: 'inactive',
    created_at: '2026-11-25T00:00:00', expires_at: '2026-12-02T00:00:00',
    usage: { requests_this_month: 0 },
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
  // 'nostatus': server lama tanpa field status — fallback hitung lokal.
  return {
    api_key: 'ak_test_dummy', tier: 'free', is_active: true,
    created_at: '2026-11-25T00:00:00', expires_at: '2026-12-02T00:00:00',
    usage: { requests_this_month: 1008 },
    limits: { requests_per_month: 1000, requests_per_minute: 50 }
  };
}
function kcData() {
  if (kcScenario === 'limit') return {
    valid: true, tier: 'free', user: 'dummy', monthly_requests: 1008,
    total_requests: 1008, monthly_limit: 1000, requests_per_minute: 50,
    expires_at: '2026-12-02T00:00:00', created_at: '2026-11-25T00:00:00',
    last_used: '2026-11-28T15:00:00', is_active: true
  };
  return {
    valid: true, tier: 'free', user: 'dummy', monthly_requests: 500,
    total_requests: 500, monthly_limit: 1000, requests_per_minute: 50,
    expires_at: '2026-12-02T00:00:00', created_at: '2026-11-25T00:00:00',
    last_used: '2026-11-28T15:00:00', is_active: true
  };
}
function fetchStub(url) {
  if (url.indexOf('/auth/me') >= 0) {
    return Promise.resolve({ ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify(
        { success: true, email: 'kanza6293114@gmail.com', username: 'dummy', key: meKey() })); } });
  }
  if (url.indexOf('/keycheck') >= 0) {
    return Promise.resolve({ ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify(
        { success: true, data: kcData() })); } });
  }
  return Promise.resolve({ ok: true, status: 200,
    text: function () { return Promise.resolve(JSON.stringify({ success: true, data: { items: [], pagination: { has_next: false } } })); } });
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

(async function () {
  console.log('== keyStatus(): unit ==');
  const ks = sandbox.keyStatus;
  check("status 'limit_exceeded' + is_active true -> limit_exceeded",
    ks('limit_exceeded', true, 1008, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check("status 'LIMIT_EXCEEDED' (huruf besar) -> limit_exceeded",
    ks('LIMIT_EXCEEDED', true, 0, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check("status 'expired' -> expired",
    ks('expired', true, 10, 1000, '2026-11-26T00:00:00') === 'expired');
  check("status 'inactive' -> inactive",
    ks('inactive', false, 0, 1000, '2026-12-02T00:00:00') === 'inactive');
  check("status 'active' -> active",
    ks('active', true, 500, 1000, '2026-12-02T00:00:00') === 'active');
  check('tanpa status: 1008/1000 -> limit_exceeded (fallback lokal)',
    ks(null, true, 1008, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check('tanpa status: tepat di limit 1000/1000 -> limit_exceeded',
    ks(null, true, 1000, 1000, '2026-12-02T00:00:00') === 'limit_exceeded');
  check('tanpa status: 500/1000 -> active',
    ks(null, true, 500, 1000, '2026-12-02T00:00:00') === 'active');
  check('tanpa status: expires_at lewat -> expired',
    ks(null, true, 10, 1000, '2020-01-01T00:00:00') === 'expired');
  check('tanpa status: is_active false -> inactive',
    ks(null, false, 0, 1000, '2026-12-02T00:00:00') === 'inactive');
  check('tanpa status + tanpa data pemakaian -> active',
    ks(null, true, null, null, '2026-12-02T00:00:00') === 'active');
  check("status tidak dikenal -> hitung lokal (bukan crash)",
    ks('bogus', true, 500, 1000, '2026-12-02T00:00:00') === 'active');

  console.log('== keyStatusBadgeHtml(): label ==');
  check("limit_exceeded + withKey -> 'Limit habis' + off",
    sandbox.keyStatusBadgeHtml('limit_exceeded', true).indexOf('Limit habis') >= 0 &&
    sandbox.keyStatusBadgeHtml('limit_exceeded', true).indexOf('status-badge off') >= 0);
  check("active + withKey -> 'Key aktif' + on",
    sandbox.keyStatusBadgeHtml('active', true).indexOf('Key aktif') >= 0 &&
    sandbox.keyStatusBadgeHtml('active', true).indexOf('status-badge on') >= 0);
  check("expired polos -> 'Kedaluwarsa' + off",
    sandbox.keyStatusBadgeHtml('expired', false).indexOf('Kedaluwarsa') >= 0 &&
    sandbox.keyStatusBadgeHtml('expired', false).indexOf('status-badge off') >= 0);
  check("inactive polos -> 'Nonaktif' + off",
    sandbox.keyStatusBadgeHtml('inactive', false).indexOf('Nonaktif') >= 0);

  console.log('== Halaman Akun (login): badge dari /me ==');
  meScenario = 'limit'; kcScenario = 'limit';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  let html = viewHtml();
  check('kasus Bro (1008/1000): badge "Limit habis", bukan "Key aktif"',
    html.indexOf('Limit habis') >= 0 && html.indexOf('Key aktif') < 0, html.slice(0, 400));
  check('pemakaian tetap tampil: 1008 / 1000',
    html.indexOf('1008 / 1000') >= 0);
  check('badge limit berwarna merah (off)',
    html.indexOf('status-badge off') >= 0);

  meScenario = 'active'; kcScenario = 'active';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('key normal (500/1000): badge "Key aktif" hijau',
    html.indexOf('Key aktif') >= 0 && html.indexOf('status-badge on') >= 0);

  meScenario = 'expired'; kcScenario = 'active';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('key kedaluwarsa: badge "Kedaluwarsa"',
    html.indexOf('Kedaluwarsa') >= 0 && html.indexOf('Key aktif') < 0);

  meScenario = 'inactive'; kcScenario = 'active';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('key dinonaktifkan: badge "Key nonaktif"',
    html.indexOf('Key nonaktif') >= 0 && html.indexOf('Key aktif') < 0);

  meScenario = 'nostatus'; kcScenario = 'limit';
  sandbox.renderAccount(sandbox.state.token);
  await flush(80);
  html = viewHtml();
  check('server lama tanpa field status: fallback lokal tetap "Limit habis"',
    html.indexOf('Limit habis') >= 0 && html.indexOf('Key aktif') < 0);

  console.log('== Kartu info key (belum login): badge dari /keycheck ==');
  const cardLimit = sandbox.keyInfoCardHtml({
    tier: 'free', monthly_requests: 1008, monthly_limit: 1000,
    is_active: true, expires_at: '2026-12-02T00:00:00'
  });
  check('keycheck 1008/1000 (tanpa status): kartu "Limit habis"',
    cardLimit.indexOf('Limit habis') >= 0 && cardLimit.indexOf('status-badge on') < 0);
  const cardOk = sandbox.keyInfoCardHtml({
    tier: 'free', monthly_requests: 500, monthly_limit: 1000,
    is_active: true, expires_at: '2026-12-02T00:00:00'
  });
  check('keycheck 500/1000: kartu "Aktif" hijau',
    cardOk.indexOf('>Aktif<') >= 0 && cardOk.indexOf('status-badge on') >= 0);
  const cardExp = sandbox.keyInfoCardHtml({
    tier: 'free', monthly_requests: 10, monthly_limit: 1000,
    is_active: true, expires_at: '2020-01-01T00:00:00'
  });
  check('keycheck kedaluwarsa: kartu "Kedaluwarsa"',
    cardExp.indexOf('Kedaluwarsa') >= 0);

  console.log(passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
