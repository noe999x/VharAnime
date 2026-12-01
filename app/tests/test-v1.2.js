// Tes headless v1.2 — Auth dalam app (daftar/login/OTP/info key/logout)
// + regresi v1.1 (Back Jelajah, Movie per-platform, judul wrap) + cek keamanan.
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.2.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser ---------- */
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
let lastRequest = null;
function jsonRes(status, obj) {
  return Promise.resolve({
    ok: status >= 200 && status < 300, status: status,
    text: function () { return Promise.resolve(JSON.stringify(obj)); }
  });
}
function fetchStub(url, opts) {
  opts = opts || {};
  lastRequest = { url: url, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body || null };
  let body = {};
  try { body = opts.body ? JSON.parse(opts.body) : {}; } catch (e) {}
  // --- /api/v1/auth/* ---
  if (url.indexOf('/api/v1/auth/register') >= 0) {
    return jsonRes(200, { success: true, message: 'Kode OTP telah dikirim ke email kamu. Berlaku 10 menit.' });
  }
  if (url.indexOf('/api/v1/auth/verify') >= 0) {
    if (body.otp === '123456') {
      return jsonRes(200, { success: true, message: 'Akun berhasil diverifikasi! API key kamu sudah siap.', api_key: 'new-key-123' });
    }
    return jsonRes(400, { success: false, message: 'Kode OTP salah' });
  }
  if (url.indexOf('/api/v1/auth/resend-otp') >= 0) {
    return jsonRes(200, { success: true, message: 'Kode OTP baru telah dikirim ke email kamu.' });
  }
  if (url.indexOf('/api/v1/auth/login') >= 0) {
    if (body.identifier === 'unverified@example.com') {
      return jsonRes(401, { success: false, message: 'Akun belum diverifikasi. Cek email untuk kode OTP.' });
    }
    if (body.password === 'benar123') {
      return jsonRes(200, { success: true, message: 'Login berhasil', token: 'jwt-token-abc',
        email: 'u@example.com', username: 'user1', api_key: 'key-xyz' });
    }
    return jsonRes(401, { success: false, message: 'Email/username atau password salah' });
  }
  if (url.indexOf('/api/v1/auth/me') >= 0) {
    if ((opts.headers || {}).Authorization === 'Bearer jwt-token-abc') {
      return jsonRes(200, { success: true, email: 'u@example.com', username: 'user1',
        key: { api_key: 'key-xyz', tier: 'free', is_active: true,
          created_at: '2026-11-24T00:00:00', expires_at: '2026-12-01T00:00:00',
          usage: { total_requests: 500, requests_this_month: 120 },
          limits: { requests_per_minute: 50, requests_per_month: 1000 } } });
    }
    return jsonRes(401, { detail: 'Token tidak valid atau sudah kadaluarsa' });
  }
  if (url.indexOf('/api/v1/keycheck') >= 0) {
    if (url.indexOf('bad-key') >= 0) {
      return jsonRes(401, { success: false, message: 'API key tidak ditemukan' });
    }
    return jsonRes(200, { success: true, data: { valid: true, key: 'key-xyz', tier: 'free',
      user: 'u@example.com', monthly_requests: 120, total_requests: 500, monthly_limit: 1000,
      created_at: '2026-11-24T00:00:00', last_used: '2026-11-24T20:00:00', is_active: true } });
  }
  // --- apps_v1 (untuk tes regresi) ---
  let data;
  if (url.indexOf('/list-genre') >= 0) {
    data = { genres: [{ name: 'Action', slug: 'action' }] };
  } else if (url.indexOf('/movie') >= 0) {
    data = { items: [{ title: 'Movie List Item', slug: 'm1', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }], pagination: { has_next: false } };
  } else {
    data = { items: [{ title: 'List Item', slug: 'l1', thumbnail: '', episode: 'Episode 1', type: 'TV', status: 'Ongoing' }], pagination: { has_next: false } };
  }
  return jsonRes(200, { success: true, data: data });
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
function setVal(id, v) { sandbox.document.getElementById(id).value = v; }
function resetAuthState() {
  delete lsData.va_token; delete lsData.va_account; delete lsData.va_key;
  sandbox.state.auth = { mode: 'login', email: '', username: '', notice: '', otpCooldownUntil: 0, otpTimer: null };
  sandbox.state.account = { profile: null, keyInfo: null, loaded: false, sessionExpired: false };
}

(async function () {
  console.log('== Validasi input (aturan server) ==');
  check('validEmail: benar', sandbox.validEmail('nama@email.com') === true);
  check('validEmail: salah', sandbox.validEmail('bukan-email') === false && sandbox.validEmail('a@b') === false);
  check('validUsername: abc ok, ab gagal', sandbox.validUsername('abc') === true && sandbox.validUsername('ab') === false);
  check('validUsername: underscore tengah ok, ujung gagal',
    sandbox.validUsername('user_1') === true && sandbox.validUsername('_user') === false && sandbox.validUsername('user_') === false);
  check('validUsername: 33 karakter gagal', sandbox.validUsername(new Array(34).join('a')) === false);
  check('validPassword: min 8', sandbox.validPassword('1234567') === false && sandbox.validPassword('12345678') === true);
  check('validOtp: 6 digit', sandbox.validOtp('123456') === true && sandbox.validOtp('12345') === false && sandbox.validOtp('abcdef') === false);

  console.log('== apiAuth: request + header ==');
  resetAuthState();
  await sandbox.apiAuth('POST', '/auth/register', { email: 'a@b.com', username: 'abc', password: '12345678' }, false);
  check('POST register: JSON + Content-Type, tanpa Bearer',
    lastRequest.method === 'POST' && lastRequest.url.indexOf('/api/v1/auth/register') >= 0 &&
    lastRequest.headers['Content-Type'] === 'application/json' &&
    !lastRequest.headers.Authorization &&
    JSON.parse(lastRequest.body).username === 'abc');
  lsData.va_token = 'jwt-token-abc';
  await sandbox.apiAuth('GET', '/auth/me', null, true);
  check('GET /me: header Bearer terkirim', lastRequest.headers.Authorization === 'Bearer jwt-token-abc');
  const badMe = await sandbox.apiAuth('GET', '/auth/me', null, true).then(function () {
    lsData.va_token = 'token-salah';
    return sandbox.apiAuth('GET', '/auth/me', null, true);
  });
  check('/me token salah: ok=false, http=401', badMe.ok === false && badMe.http === 401, JSON.stringify(badMe));

  console.log('== Alur register -> OTP -> verify ==');
  resetAuthState();
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  check('layar akun belum login: ada tab Login/Daftar', viewHtml().indexOf('Login') >= 0 && viewHtml().indexOf('Daftar') >= 0);
  check('layar akun: ada link tempel key manual', viewHtml().indexOf('Tempel manual') >= 0);
  sandbox.setAuthMode('register');
  setVal('auth-email', 'baru@email.com');
  setVal('auth-username', 'userbaru');
  setVal('auth-password', 'rahasia123');
  sandbox.doRegister();
  await flush();
  check('register: mode jadi otp', sandbox.state.auth.mode === 'otp', 'mode=' + sandbox.state.auth.mode);
  check('register: email tersimpan di state', sandbox.state.auth.email === 'baru@email.com');
  check('register: layar OTP ter-render', viewHtml().indexOf('Verifikasi OTP') >= 0);
  check('register: cooldown kirim ulang aktif (tombol disabled)',
    (elements['resend-otp-btn'] || {}).disabled === true);
  setVal('auth-otp', '000000');
  sandbox.doVerifyOtp();
  await flush();
  check('verify OTP salah: pesan error tampil, key belum tersimpan',
    sandbox.state.auth.notice.indexOf('Kode OTP salah') >= 0 && !lsData.va_key);
  setVal('auth-otp', '123456');
  sandbox.doVerifyOtp();
  await flush();
  check('verify OTP benar: api_key tersimpan sebagai va_key', lsData.va_key === 'new-key-123', 'va_key=' + lsData.va_key);
  check('verify OTP benar: kembali ke login + notice terverifikasi',
    sandbox.state.auth.mode === 'login' && sandbox.state.auth.notice.indexOf('terverifikasi') >= 0);

  console.log('== Alur login ==');
  resetAuthState();
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  setVal('auth-identifier', 'u@example.com');
  setVal('auth-password', 'salah123');
  sandbox.doLogin();
  await flush();
  check('login password salah: notice error, token tidak tersimpan',
    sandbox.state.auth.notice.indexOf('Email/username atau password salah') >= 0 && !lsData.va_token);
  setVal('auth-identifier', 'unverified@example.com');
  setVal('auth-password', 'benar123');
  sandbox.doLogin();
  await flush();
  check('login akun belum verifikasi: diarahkan ke layar OTP',
    sandbox.state.auth.mode === 'otp' && sandbox.state.auth.notice.indexOf('belum diverifikasi') >= 0);
  sandbox.setAuthMode('login');
  setVal('auth-identifier', 'u@example.com');
  setVal('auth-password', 'benar123');
  sandbox.doLogin();
  await flush(40);
  check('login sukses: token tersimpan', lsData.va_token === 'jwt-token-abc', 'token=' + lsData.va_token);
  check('login sukses: api_key tersimpan', lsData.va_key === 'key-xyz');
  check('login sukses: info akun tersimpan',
    lsData.va_account && JSON.parse(lsData.va_account).username === 'user1');
  check('login sukses: profil ter-render (username + tier)',
    viewHtml().indexOf('user1') >= 0 && viewHtml().indexOf('FREE') >= 0, viewHtml().slice(0, 120));
  check('login sukses: pemakaian 120 / 1000 tampil', viewHtml().indexOf('120 / 1000') >= 0);
  check('login sukses: tombol logout ada', viewHtml().indexOf('Logout (key tetap tersimpan)') >= 0);

  console.log('== Logout (lokal saja) ==');
  sandbox.doLogout(true);
  check('logout (key disimpan): token + akun terhapus, key tetap',
    !lsData.va_token && !lsData.va_account && lsData.va_key === 'key-xyz');
  setVal('auth-identifier', 'u@example.com');
  setVal('auth-password', 'benar123');
  sandbox.doLogin();
  await flush(40);
  check('login ulang sebelum logout kedua', lsData.va_token === 'jwt-token-abc');
  sandbox.doLogout(false);
  check('logout + hapus key: token + key terhapus', !lsData.va_token && !lsData.va_key);

  console.log('== /me 401: sesi habis, key tetap ==');
  resetAuthState();
  lsData.va_token = 'token-salah';
  lsData.va_key = 'key-xyz';
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  await flush(40);
  check('/me 401: token dihapus', !lsData.va_token);
  check('/me 401: key TETAP tersimpan', lsData.va_key === 'key-xyz');
  check('/me 401: pemberitahuan sesi habis tampil', viewHtml().indexOf('Sesi login habis') >= 0);

  console.log('== Info key tanpa login (keycheck) ==');
  resetAuthState();
  lsData.va_key = 'key-xyz';
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  await flush(40);
  check('keycheck: kartu info key tampil (120 / 1000)',
    (elements['keyinfo-box'] || {}).innerHTML.indexOf('120 / 1000') >= 0,
    ((elements['keyinfo-box'] || {}).innerHTML || '').slice(0, 100));
  check('keycheck: badge tier + tombol salin ada',
    (elements['keyinfo-box'] || {}).innerHTML.indexOf('FREE') >= 0 &&
    (elements['keyinfo-box'] || {}).innerHTML.indexOf('Salin key') >= 0);
  const kc = await sandbox.fetchKeyInfo();
  check('fetchKeyInfo: parsing data benar', kc.ok === true && kc.data.monthly_requests === 120 && kc.data.monthly_limit === 1000);
  lsData.va_key = 'bad-key';
  const kcBad = await sandbox.fetchKeyInfo();
  check('fetchKeyInfo key tidak valid: ok=false', kcBad.ok === false);

  console.log('== Key gate + ringkasan akun di Pengaturan ==');
  check('keyGate mengarah ke #/account, tanpa form key lama',
    sandbox.keyGateHtml().indexOf('#/account') >= 0 && sandbox.keyGateHtml().indexOf('gate-key') < 0);
  resetAuthState();
  check('pengaturan belum login: ada tombol Login / Daftar',
    sandbox.accountSummaryHtml().indexOf('Login / Daftar') >= 0);
  lsData.va_token = 'jwt-token-abc';
  sandbox.setAccount('u@example.com', 'user1');
  check('pengaturan sudah login: tampil "Login sebagai user1"',
    sandbox.accountSummaryHtml().indexOf('Login sebagai') >= 0 &&
    sandbox.accountSummaryHtml().indexOf('user1') >= 0);

  console.log('== Keamanan (grep sumber) ==');
  check('tidak ada store.set/storeJsonSet yang menyimpan password',
    !/store\.set\([^)]*password/i.test(appJs) && !/storeJsonSet\([^)]*password/i.test(appJs));
  check('localStorage.setItem hanya di dalam wrapper store (1x)',
    (appJs.match(/localStorage\.setItem/g) || []).length === 1);
  check('tidak ada console.log di app.js', appJs.indexOf('console.log') < 0);
  check('tidak ada token/key hardcoded (ak_/jwt- literal)', appJs.indexOf('ak_') < 0 && appJs.indexOf('jwt-') < 0);
  check('maskKey menyembunyikan key', sandbox.maskKey('abcdefghij12345678') === 'abcdefgh••••••••5678');

  console.log('== UI modern (CSS + HTML) ==');
  const titleBlock = (appCss.match(/\.card \.title \{[^}]*\}/) || [''])[0];
  // v1.3 menggantikan wrap penuh v1.1: clamp 2 baris + tinggi minimum seragam.
  check('REGRESI v1.3: card .title clamp 2 + min-height seragam, dengan overflow-wrap',
    titleBlock.indexOf('-webkit-line-clamp: 2') >= 0 && /min-height:\s*2\.7em/.test(titleBlock) &&
    titleBlock.indexOf('overflow-wrap') >= 0);
  check('.card radius 16px + shadow', /\.card \{[^}]*border-radius: 16px/.test(appCss) || /\.card \{[^}]*border-radius: var\(--radius-card\)/.test(appCss));
  check('.btn berbentuk pill', /\.btn \{[^}]*border-radius: var\(--radius-pill\)/.test(appCss));
  check('skeleton + shimmer ada', appCss.indexOf('.skel') >= 0 && appCss.indexOf('@keyframes shimmer') >= 0);
  check('transisi antar layar (viewIn) ada', appCss.indexOf('@keyframes viewIn') >= 0 && appCss.indexOf('#view.view-in') >= 0);
  check('progress bar + badge akun ada', appCss.indexOf('.progress') >= 0 && appCss.indexOf('.tier-badge') >= 0);
  check('nav bawah pakai SVG inline, tanpa ikon karakter lama',
    indexHtml.indexOf('<svg') >= 0 && '⌂⌕▦↺⚙'.split('').every(function (c) { return indexHtml.indexOf(c) < 0; }));
  check('tidak ada emoji 📭/🔍 di app.js', appJs.indexOf('📭') < 0 && appJs.indexOf('🔍') < 0);

  console.log('== Regresi v1.1: Back Jelajah + Movie per-platform ==');
  resetAuthState();
  lsData.va_key = 'test-key';
  sandbox.state.home = null;
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  sandbox.setBrowseTab('movie');
  sandbox.route();
  await flush();
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('Back dari list Movie: mendarat di Jelajah (bukan terpental)',
    sandbox.location.hash === '#/browse' && sandbox.state.browse.tab === 'genre' && viewHtml().indexOf('Jelajah') >= 0);
  sandbox.state.home = {
    latest: [],
    movieByPlatform: [
      { platform: 'anoboy', items: [{ title: 'Movie Anoboy A', slug: 'ma-a', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] },
      { platform: 'samehadaku', items: [{ title: 'Movie Samehadaku B', slug: 'ms-b', thumbnail: '', episode: '', type: 'Movie', status: 'Completed' }] }
    ],
    failed: []
  };
  sandbox.state.homeFilter = 'all';
  sandbox.state.homeMovieFilter = 'samehadaku';
  sandbox.renderHomeBody(1);
  check('Movie per-platform: pilih Samehadaku hanya tampilkan movie Samehadaku',
    viewHtml().indexOf('Movie Samehadaku B') >= 0 && viewHtml().indexOf('Movie Anoboy A') < 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('ERROR:', e); process.exit(1); });
