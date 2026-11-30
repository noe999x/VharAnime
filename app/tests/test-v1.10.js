// Tes headless v1.10 — Lupa password di dalam app (endpoint PR #40).
//  (1) Link "Lupa password?" di kartu Login.
//  (2) Mode forgot 2 langkah: kirim OTP -> OTP + password baru + konfirmasi.
//  (3) Sukses: kembali ke Login dengan identifier terisi.
//  (4) Validasi: identifier kosong, OTP bukan 6 digit, password < 8,
//      konfirmasi tidak sama, OTP salah dari server.
//  (5) Pemutar video TIDAK disentuh (sandbox tetap 2).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.10.js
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
  let body = {};
  try { body = opts.body ? JSON.parse(opts.body) : {}; } catch (e) {}
  if (url.indexOf('/api/v1/auth/forgot-password') >= 0) {
    return jsonRes(200, { success: true, message: 'Jika akun dengan email/username tersebut terdaftar dan terverifikasi, kode OTP reset password telah dikirim ke email tertaut. Berlaku 10 menit.' });
  }
  if (url.indexOf('/api/v1/auth/reset-password') >= 0) {
    if (body.otp === '123456') {
      return jsonRes(200, { success: true, message: 'Password berhasil diubah. Silakan login dengan password baru.' });
    }
    return jsonRes(400, { success: false, message: 'Kode OTP salah' });
  }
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
function setVal(id, v) { sandbox.document.getElementById(id).value = v; }
function resetAuthState() {
  delete lsData.va_token; delete lsData.va_account; delete lsData.va_key;
  sandbox.state.auth = { mode: 'login', email: '', username: '', notice: '',
    otpCooldownUntil: 0, otpTimer: null, forgotStep: 1, forgotIdentifier: '' };
  sandbox.state.account = { profile: null, keyInfo: null, loaded: false, sessionExpired: false };
}
function render() {
  sandbox.state.token++;
  sandbox.renderAccount(sandbox.state.token);
  return flush(40);
}

(async function () {
  console.log('== Link Lupa password di kartu Login ==');
  resetAuthState();
  await render();
  check('kartu Login: ada link "Lupa password?" ke mode forgot',
    viewHtml().indexOf('Lupa password?') >= 0 &&
    viewHtml().indexOf("setAuthMode('forgot')") >= 0);

  console.log('== Mode forgot langkah 1 ==');
  sandbox.setAuthMode('forgot');
  await flush(40);
  check('mode forgot: judul + tombol Kirim Kode OTP tampil',
    viewHtml().indexOf('Lupa Password') >= 0 &&
    viewHtml().indexOf('Kirim Kode OTP') >= 0);
  check('mode forgot langkah 1: field OTP/password BELUM tampil',
    viewHtml().indexOf('auth-forgot-otp') < 0 &&
    viewHtml().indexOf('auth-forgot-password') < 0);
  check('mode forgot: ada link Kembali ke Login',
    viewHtml().indexOf("setAuthMode('login')") >= 0);

  console.log('== Kirim OTP: validasi + sukses ==');
  setVal('auth-forgot-identifier', '');
  sandbox.doForgotPassword();
  await flush(40);
  check('identifier kosong: notice + tetap langkah 1',
    sandbox.state.auth.notice === 'Isi email atau username dulu.' &&
    sandbox.state.auth.forgotStep === 1);

  setVal('auth-forgot-identifier', 'u@example.com');
  sandbox.doForgotPassword();
  await flush(40);
  check('kirim OTP sukses: masuk langkah 2 (field OTP + password baru tampil)',
    sandbox.state.auth.forgotStep === 2 &&
    viewHtml().indexOf('auth-forgot-otp') >= 0 &&
    viewHtml().indexOf('auth-forgot-password') >= 0 &&
    viewHtml().indexOf('auth-forgot-password2') >= 0 &&
    viewHtml().indexOf('Reset Password') >= 0);
  check('kirim OTP sukses: notice menyebut OTP',
    (sandbox.state.auth.notice || '').indexOf('OTP') >= 0);
  check('identifier tersimpan di state (untuk reset + prefill login)',
    sandbox.state.auth.forgotIdentifier === 'u@example.com');

  console.log('== Reset password: validasi klien ==');
  setVal('auth-forgot-otp', '12345');
  setVal('auth-forgot-password', 'passwordbaru123');
  setVal('auth-forgot-password2', 'passwordbaru123');
  sandbox.doResetPassword();
  await flush(40);
  check('OTP bukan 6 digit: notice, tetap di mode forgot langkah 2',
    sandbox.state.auth.notice === 'Kode OTP harus 6 digit angka.' &&
    sandbox.state.auth.mode === 'forgot' && sandbox.state.auth.forgotStep === 2);

  setVal('auth-forgot-otp', '123456');
  setVal('auth-forgot-password', 'pendek');
  setVal('auth-forgot-password2', 'pendek');
  sandbox.doResetPassword();
  await flush(40);
  check('password baru < 8 karakter: notice',
    sandbox.state.auth.notice === 'Password baru minimal 8 karakter.');

  setVal('auth-forgot-password', 'passwordbaru123');
  setVal('auth-forgot-password2', 'passwordlain123');
  sandbox.doResetPassword();
  await flush(40);
  check('konfirmasi tidak sama: notice',
    sandbox.state.auth.notice === 'Konfirmasi password tidak sama.');

  console.log('== Reset password: OTP salah (server) + sukses ==');
  setVal('auth-forgot-password', 'passwordbaru123');
  setVal('auth-forgot-password2', 'passwordbaru123');
  setVal('auth-forgot-otp', '000000');
  sandbox.doResetPassword();
  await flush(40);
  check('OTP salah dari server: notice + tetap di mode forgot',
    sandbox.state.auth.notice === 'Kode OTP salah' &&
    sandbox.state.auth.mode === 'forgot');

  setVal('auth-forgot-otp', '123456');
  sandbox.doResetPassword();
  await flush(40);
  check('reset sukses: kembali ke mode login + notice berhasil',
    sandbox.state.auth.mode === 'login' &&
    sandbox.state.auth.notice === 'Password berhasil diubah. Silakan login dengan password baru.');
  check('reset sukses: identifier terisi di field login',
    viewHtml().indexOf('id="auth-identifier"') >= 0 &&
    viewHtml().indexOf('value="u@example.com"') >= 0);

  console.log('== Masuk ulang mode forgot mulai dari langkah 1 ==');
  sandbox.setAuthMode('forgot');
  await flush(40);
  check('setAuthMode(forgot): forgotStep direset ke 1',
    sandbox.state.auth.forgotStep === 1 && viewHtml().indexOf('auth-forgot-otp') < 0);

  console.log('== Regresi: Login/Daftar tetap jalan ==');
  sandbox.setAuthMode('login');
  await flush(40);
  check('mode login: tombol Login tampil',
    viewHtml().indexOf('id="login-btn"') >= 0);
  sandbox.setAuthMode('register');
  await flush(40);
  check('mode register: tombol Daftar tampil',
    viewHtml().indexOf('id="register-btn"') >= 0);

  console.log('== Sumber + pemutar ==');
  check('app.js: memanggil /auth/forgot-password + /auth/reset-password',
    appJs.indexOf("'/auth/forgot-password'") >= 0 &&
    appJs.indexOf("'/auth/reset-password'") >= 0);
  const sandboxCount = (appJs.match(/sandbox/g) || []).length;
  check('kemunculan "sandbox" di app.js tetap 2 (pemutar tidak disentuh)',
    sandboxCount === 2, 'count=' + sandboxCount);

  console.log('== Versi ==');
  check('APP_VERSION = 1.17-prototype', sandbox.APP_VERSION === '1.17-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 28 + versionName 1.17-prototype',
    manifest.indexOf('android:versionCode="28"') >= 0 &&
    manifest.indexOf('android:versionName="1.17-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
