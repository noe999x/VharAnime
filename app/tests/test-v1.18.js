// Tes headless v1.18 — Turnstile via iframe hosted (backend PR #62):
// form register memuat halaman widget api.vharasc.dev lewat <iframe>
// dan menerima token sekali pakai via postMessage (widget langsung
// 1.22-dev gagal di file:// — Cloudflare menolak origin non-web).
//  (1) Identitas rilis: 1.19-prototype / versionCode 33, IS_DEV false,
//      paket id.vharasc.anime, build.sh OUT.
//  (2) form register mengandung iframe #turnstile-frame ke
//      https://api.vharasc.dev/auth/turnstile-widget.
//  (3) pesan postMessage dari origin lain DIABAIKAN (token tetap null).
//  (4) pesan dari https://api.vharasc.dev menyimpan token + status ✓.
//  (5) doRegister mengirim token yang disimpan; sukses -> mode OTP.
//  (6) render ulang form (innerHTML ditulis ulang) membuang token lama.
//  (7) tanpa token -> register tetap dikirim dengan turnstile_token null.
//  (8) app.js TIDAK mengandung widget langsung (tanpa turnstile.render,
//      tanpa skrip challenges.cloudflare.com, tanpa GET site-key).
//  (9) app.css punya aturan #turnstile-frame.
// (10) Regresi: splash full 8 detik + poster popup + ensureDetail.
// Jalankan: node tests/test-v1.18.js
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

/* ---------- stub DOM / browser (pola test-dev-7.js) ---------- */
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
const lsData = { va_key: 'test-key' };
const lsStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
  setItem: function (k, v) { lsData[k] = String(v); },
  removeItem: function (k) { delete lsData[k]; }
};

/* ---------- stub fetch: hanya /auth/register yang dicatat ---------- */
let registerBody = null;
function fetchStub(url, opts) {
  if (url.indexOf('/auth/register') >= 0) {
    try { registerBody = JSON.parse((opts && opts.body) || '{}'); } catch (e) { registerBody = null; }
    const payload = { success: true, message: 'Kode OTP telah dikirim ke email kamu.' };
    return Promise.resolve({ ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify(payload)); } });
  }
  const payload = { success: true, data: { items: [], pagination: { has_next: false } } };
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
function fireMessage(origin, data) {
  (listeners['message'] || []).forEach(function (fn) {
    fn({ origin: origin, data: data });
  });
}
function setRegisterInputs(email, username, password) {
  docStub.getElementById('auth-email').value = email;
  docStub.getElementById('auth-username').value = username;
  docStub.getElementById('auth-password').value = password;
}

(async function () {
  console.log('== Identitas rilis 1.19 ==');
  check('APP_VERSION = 1.19-prototype', sandbox.APP_VERSION === '1.19-prototype', sandbox.APP_VERSION);
  check('APP_VERSION_CODE = 33', sandbox.APP_VERSION_CODE === 33, String(sandbox.APP_VERSION_CODE));
  check('IS_DEV = false', sandbox.IS_DEV === false);
  check('manifest: package id.vharasc.anime + versionCode 33 + 1.19-prototype',
    manifest.indexOf('package="id.vharasc.anime"') >= 0 &&
    manifest.indexOf('android:versionCode="33"') >= 0 &&
    manifest.indexOf('android:versionName="1.19-prototype"') >= 0);
  check('build.sh OUT = VharAnime-1.19-prototype-armeabi-v7a.apk',
    buildSh.indexOf('OUT="VharAnime-1.19-prototype-armeabi-v7a.apk"') >= 0);
  check('listener postMessage terpasang saat load',
    (listeners['message'] || []).length === 1);

  console.log('== Form register: iframe widget hosted ==');
  sandbox.state.auth.mode = 'register';
  sandbox.renderAccount(sandbox.state.token);
  check('form register mengandung iframe #turnstile-frame ke /auth/turnstile-widget',
    elements['view'].innerHTML.indexOf('id="turnstile-frame"') >= 0 &&
    elements['view'].innerHTML.indexOf('src="https://api.vharasc.dev/auth/turnstile-widget"') >= 0);
  check('status awal: Memverifikasi anti-bot…',
    elements['turnstile-status'].textContent === 'Memverifikasi anti-bot…');

  console.log('== postMessage: origin asing diabaikan, origin sah diterima ==');
  fireMessage('https://evil.example', { type: 'turnstile-token', token: 'tok-jahat' });
  check('pesan dari origin asing -> token tetap null',
    sandbox.state.auth.turnstile.token === null);
  fireMessage('https://api.vharasc.dev', { type: 'turnstile-token', token: 'tok-xyz' });
  check('pesan dari api.vharasc.dev -> token tersimpan + ready',
    sandbox.state.auth.turnstile.token === 'tok-xyz' &&
    sandbox.state.auth.turnstile.ready === true);
  check('status berubah: Verifikasi anti-bot selesai ✓',
    elements['turnstile-status'].textContent === 'Verifikasi anti-bot selesai ✓');

  console.log('== doRegister mengirim token dari iframe ==');
  setRegisterInputs('coba@mail.com', 'coba_user', 'rahasia123');
  registerBody = null;
  sandbox.doRegister();
  await flush();
  check('POST /auth/register membawa turnstile_token dari iframe',
    registerBody && registerBody.turnstile_token === 'tok-xyz' &&
    registerBody.email === 'coba@mail.com');
  check('register sukses -> mode pindah ke OTP',
    sandbox.state.auth.mode === 'otp');

  console.log('== Render ulang form: token lama dibuang ==');
  sandbox.state.auth.mode = 'register';
  sandbox.renderAccount(sandbox.state.token);
  check('render ulang -> token null + ready false (iframe dimuat ulang)',
    sandbox.state.auth.turnstile.token === null &&
    sandbox.state.auth.turnstile.ready === false);

  console.log('== Tanpa token: register tetap dikirim (server yang menolak) ==');
  setRegisterInputs('coba2@mail.com', 'coba_user2', 'rahasia123');
  registerBody = null;
  sandbox.doRegister();
  await flush();
  check('tanpa token -> turnstile_token null',
    registerBody && registerBody.turnstile_token === null);

  console.log('== Widget langsung 1.22-dev sudah tidak ada ==');
  check('app.js tanpa turnstile.render langsung',
    appJs.indexOf('turnstile.render') < 0);
  check('app.js tanpa skrip challenges.cloudflare.com',
    appJs.indexOf('challenges.cloudflare.com') < 0);
  check('app.js tanpa GET site-key / fetchTurnstileSiteKey',
    appJs.indexOf('turnstile-site-key') < 0 &&
    appJs.indexOf('fetchTurnstileSiteKey') < 0);
  check('app.js punya onTurnstileMessage + cek origin api.vharasc.dev',
    appJs.indexOf('function onTurnstileMessage(') >= 0 &&
    appJs.indexOf("e.origin !== 'https://api.vharasc.dev'") >= 0);

  console.log('== CSS iframe ==');
  check('app.css punya aturan #turnstile-frame',
    appCss.indexOf('#turnstile-frame') >= 0);

  console.log('== Regresi: splash 8 detik + poster + ensureDetail ==');
  const videoTag = (indexHtml.match(/<video[^>]*id="splash-video"[^>]*>/) || [''])[0];
  check('video splash tanpa `loop`',
    videoTag !== '' && videoTag.indexOf('loop') < 0);
  const infoPopup = indexHtml.slice(indexHtml.indexOf('id="info-popup"'), indexHtml.indexOf('id="update-popup"'));
  const updatePopup = indexHtml.slice(indexHtml.indexOf('id="update-popup"'));
  check('popup pengumuman + pembaruan memakai poster',
    infoPopup.indexOf('popup-poster-vharanime.webp') >= 0 &&
    updatePopup.indexOf('popup-poster-vharanime.webp') >= 0);
  check('app.js punya tryHideSplash/doHideSplash (gating 8 detik)',
    appJs.indexOf('function tryHideSplash(') >= 0 &&
    appJs.indexOf('function doHideSplash(') >= 0);
  check('ensureDetail mensyaratkan cached.thumbnail',
    appJs.indexOf('Array.isArray(cached.episode_list) && cached.thumbnail') >= 0);

  console.log('== Regresi: state.auth tanpa turnstile tidak crash ==');
  sandbox.state.auth = { mode: 'login', email: '', username: '', notice: '', otpCooldownUntil: 0, otpTimer: null };
  let crashed = false;
  try { sandbox.setAuthMode('register'); } catch (e) { crashed = true; }
  check('renderAccount dengan auth lama (tanpa turnstile) tidak crash', !crashed);
  check('form register tetap tampil (iframe ada)',
    elements['view'].innerHTML.indexOf('turnstile-frame') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.log('ERROR: ' + (e && e.stack || e)); process.exit(1); });
