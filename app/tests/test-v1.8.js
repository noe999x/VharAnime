// Tes headless v1.8 — empat hal:
//  (1) Favorit diperlakukan sama seperti Riwayat: mode Pilih (checkbox,
//      Pilih semua, Hapus yang dipilih dua ketuk) + Hapus favorit dua
//      ketuk (halaman Riwayat & Pengaturan).
//  (2) Popup long-press card dimatikan di native (MainActivity:
//      setOnLongClickListener -> true) + CSS -webkit-user-drag none.
//  (3) Cache Jelajah: genre 24 jam + daftar Ongoing/Completed/Movie
//      6 jam, tersimpan di perangkat; kembali ke Jelajah/daftar tidak
//      fetch ulang selama cache berlaku; ada tombol Segarkan/Muat ulang.
//  (4) Validasi Bro: sebelumnya Jelajah genre TIDAK punya cache sama
//      sekali (fetch tiap kunjungan); daftar hanya punya cache sesi
//      satu slot (state.list, hilang saat pindah daftar / restart).
// Memuat app.js di sandbox vm dengan stub DOM/fetch minimal.
// Jalankan: node tests/test-v1.8.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'app');
const appJs = fs.readFileSync(path.join(APP_DIR, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
const appCss = fs.readFileSync(path.join(APP_DIR, 'app.css'), 'utf8');
const manifest = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const mainActivity = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'java', 'id', 'vharasc', 'anime', 'MainActivity.java'), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

/* ---------- stub DOM / browser (pola test-v1.7.js) ---------- */
function makeEl(id) {
  const classes = new Set();
  return {
    id: id, innerHTML: '', textContent: '', className: '', title: '',
    disabled: false, style: {}, value: '', hidden: false,
    parentNode: null,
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
const fetchCalls = [];
function fetchStub(url) {
  fetchCalls.push(url);
  let data = { items: [], pagination: { has_next: false } };
  if (/\/list-genre/.test(url)) {
    data = { genres: [{ name: 'Drama', slug: 'drama' }, { name: 'Action', slug: 'action' }] };
  }
  let m = url.match(/\/api\/apps_v1\/([a-z]+)\/(ongoing|completed|movie)/);
  if (m) {
    data = {
      items: [{ title: 'Fresh Anime', slug: 'fresh-anime', thumbnail: '', episode: '', type: 'TV', status: 'Ongoing' }],
      pagination: { has_next: false }
    };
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

function flush(ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); }
function viewHtml() { return elements.view ? elements.view.innerHTML : ''; }
function fetchCount(re) { return fetchCalls.filter(function (u) { return re.test(u); }).length; }

(async function () {
  console.log('== Statis: cache Jelajah ==');
  check('cacheGet/cacheSet/cacheDel + TTL genre 24 jam + list 6 jam ada',
    typeof sandbox.cacheGet === 'function' && typeof sandbox.cacheSet === 'function' &&
    typeof sandbox.cacheDel === 'function' &&
    appJs.indexOf('CACHE_GENRE_TTL = 24 * 60 * 60 * 1000') >= 0 &&
    appJs.indexOf('CACHE_LIST_TTL = 6 * 60 * 60 * 1000') >= 0);
  check('renderBrowse memakai cache genre + genreChipsHtml + refreshGenres',
    appJs.indexOf("cacheGet('genre_' + platform, CACHE_GENRE_TTL)") >= 0 &&
    typeof sandbox.genreChipsHtml === 'function' && typeof sandbox.refreshGenres === 'function');
  check('renderList memakai cache list + runListPage menyimpan cache hal. 1',
    appJs.indexOf("cacheGet('list_' + key, CACHE_LIST_TTL)") >= 0 &&
    appJs.indexOf("cacheSet('list_' + platform + '|' + kind + '|' + slug") >= 0 &&
    typeof sandbox.refreshList === 'function');
  check('sebelum v1.8: renderBrowse fetch tiap kunjungan (tanpa cache) — kini ada cache',
    appJs.indexOf('daftar genre di-cache 24 jam') >= 0);

  console.log('== Statis: Favorit = Riwayat ==');
  check('helper pilih hapus favorit ada',
    typeof sandbox.clearFavs === 'function' && typeof sandbox.toggleFavSelect === 'function' &&
    typeof sandbox.toggleFavPick === 'function' && typeof sandbox.toggleFavPickAll === 'function' &&
    typeof sandbox.deleteSelectedFavs === 'function');
  check('tombol Hapus favorit (halaman + Pengaturan) memanggil clearFavs(this)',
    (appJs.match(/clearFavs\(this\)/g) || []).length === 2);
  check('state.favSelect ada', sandbox.state.favSelect && typeof sandbox.state.favSelect === 'object');

  console.log('== Statis: long-press native mati ==');
  check('MainActivity: setOnLongClickListener -> true',
    mainActivity.indexOf('setOnLongClickListener') >= 0 &&
    /onLongClick\(View v\) \{\s*return true;/.test(mainActivity));
  check('CSS: img -webkit-user-drag none', appCss.indexOf('-webkit-user-drag: none') >= 0);

  console.log('== Unit: cacheGet/cacheSet TTL ==');
  sandbox.cacheSet('genre_anoboy', { genres: [{ name: 'Action', slug: 'action' }] });
  let g = sandbox.cacheGet('genre_anoboy', sandbox.CACHE_GENRE_TTL);
  check('cache segar terbaca', g && g.genres && g.genres[0].name === 'Action');
  sandbox.storeJsonSet('va_cache_genre_anoboy', { ts: Date.now() - 25 * 60 * 60 * 1000, genres: [{ name: 'Tua', slug: 'tua' }] });
  check('cache genre 25 jam -> kedaluwarsa (TTL 24 jam)',
    sandbox.cacheGet('genre_anoboy', sandbox.CACHE_GENRE_TTL) === null);
  sandbox.storeJsonSet('va_cache_list_anoboy|ongoing|', { ts: Date.now() - 7 * 60 * 60 * 1000, items: [{ title: 'Tua' }], hasNext: false });
  check('cache list 7 jam -> kedaluwarsa (TTL 6 jam)',
    sandbox.cacheGet('list_anoboy|ongoing|', sandbox.CACHE_LIST_TTL) === null);
  sandbox.storeJsonSet('va_cache_list_anoboy|ongoing|', { ts: Date.now() - 5 * 60 * 60 * 1000, items: [{ title: 'Masih segar' }], hasNext: false });
  check('cache list 5 jam -> masih berlaku',
    sandbox.cacheGet('list_anoboy|ongoing|', sandbox.CACHE_LIST_TTL) !== null);

  console.log('== Integrasi: genre dari cache (tanpa fetch) ==');
  fetchCalls.length = 0;
  sandbox.cacheSet('genre_anoboy', { genres: [{ name: 'Action', slug: 'action' }, { name: 'Comedy', slug: 'comedy' }] });
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  check('chip genre cache tampil langsung', viewHtml().indexOf('Action') >= 0 && viewHtml().indexOf('Comedy') >= 0);
  check('tanpa teks "Memuat daftar genre"', viewHtml().indexOf('Memuat daftar genre') < 0);
  check('TIDAK ada fetch /list-genre saat cache hit', fetchCount(/list-genre/) === 0, 'fetch=' + fetchCount(/list-genre/));
  check('ada tombol Muat ulang saat dari cache', viewHtml().indexOf('refreshGenres()') >= 0);

  console.log('== Integrasi: genre kedaluwarsa -> fetch + simpan cache ==');
  fetchCalls.length = 0;
  sandbox.storeJsonSet('va_cache_genre_anoboy', { ts: Date.now() - 25 * 60 * 60 * 1000, genres: [{ name: 'Tua', slug: 'tua' }] });
  sandbox.location.hash = '#/browse';
  sandbox.route();
  check('teks loading muncul saat cache miss', viewHtml().indexOf('Memuat daftar genre') >= 0);
  await flush();
  check('fetch /list-genre dipanggil 1x', fetchCount(/list-genre/) === 1, 'fetch=' + fetchCount(/list-genre/));
  // Chip genre ditulis ke elemen #genre-box (bukan string innerHTML view),
  // jadi dicek lewat elemen stub itu — sama seperti DOM asli.
  check('chip segar (Drama) tampil setelah fetch',
    elements['genre-box'] && elements['genre-box'].innerHTML.indexOf('Drama') >= 0);
  let g2 = sandbox.cacheGet('genre_anoboy', sandbox.CACHE_GENRE_TTL);
  check('cache genre diperbarui setelah fetch', g2 && g2.genres && g2.genres[0].name === 'Drama');

  console.log('== Integrasi: refreshGenres menghapus cache ==');
  fetchCalls.length = 0;
  sandbox.cacheSet('genre_anoboy', { genres: [{ name: 'Action', slug: 'action' }] });
  sandbox.location.hash = '#/browse';
  sandbox.route();
  await flush();
  sandbox.refreshGenres();
  await flush();
  check('refreshGenres: fetch ulang terjadi', fetchCount(/list-genre/) === 1, 'fetch=' + fetchCount(/list-genre/));
  check('refreshGenres: chip segar tampil',
    elements['genre-box'] && elements['genre-box'].innerHTML.indexOf('Drama') >= 0);

  console.log('== Integrasi: daftar dari cache (tanpa fetch) ==');
  fetchCalls.length = 0;
  sandbox.state.list = { key: '', page: 1, items: [], hasNext: false, title: '', cached: false };
  sandbox.cacheSet('list_anoboy|ongoing|', {
    items: [{ title: 'Cached Anime', slug: 'cached-anime', thumbnail: '', episode: '', type: 'TV', status: 'Ongoing' }],
    hasNext: false
  });
  sandbox.location.hash = '#/list/anoboy/ongoing';
  sandbox.route();
  await flush();
  check('item cache tampil (Cached Anime)', viewHtml().indexOf('Cached Anime') >= 0);
  check('TIDAK ada fetch /ongoing saat cache hit', fetchCount(/ongoing/) === 0, 'fetch=' + fetchCount(/ongoing/));
  check('ada catatan "dari cache" + tombol Segarkan',
    viewHtml().indexOf('Ditampilkan dari cache') >= 0 && viewHtml().indexOf('refreshList()') >= 0);

  console.log('== Integrasi: daftar kedaluwarsa -> fetch + simpan cache ==');
  fetchCalls.length = 0;
  sandbox.state.list = { key: '', page: 1, items: [], hasNext: false, title: '', cached: false };
  sandbox.storeJsonSet('va_cache_list_anoboy|ongoing|', { ts: Date.now() - 7 * 60 * 60 * 1000, items: [{ title: 'Tua' }], hasNext: false });
  sandbox.location.hash = '#/list/anoboy/ongoing';
  sandbox.route();
  await flush();
  check('fetch /ongoing dipanggil 1x saat cache miss', fetchCount(/ongoing/) === 1, 'fetch=' + fetchCount(/ongoing/));
  check('item segar (Fresh Anime) tampil', viewHtml().indexOf('Fresh Anime') >= 0);
  check('tanpa catatan cache setelah fetch segar', viewHtml().indexOf('Ditampilkan dari cache') < 0);
  let l2 = sandbox.cacheGet('list_anoboy|ongoing|', sandbox.CACHE_LIST_TTL);
  check('cache list diperbarui setelah fetch', l2 && l2.items && l2.items[0].title === 'Fresh Anime');

  console.log('== Integrasi: refreshList menghapus cache daftar ==');
  fetchCalls.length = 0;
  sandbox.refreshList();
  await flush();
  check('refreshList: fetch ulang terjadi', fetchCount(/ongoing/) === 1, 'fetch=' + fetchCount(/ongoing/));

  console.log('== Integrasi: Favorit mode Pilih + hapus pilihan ==');
  sandbox.storeJsonSet('va_favs', [
    { platform: 'anoboy', slug: 'a', title: 'Fav A', thumbnail: '' },
    { platform: 'anoboy', slug: 'b', title: 'Fav B', thumbnail: '' },
    { platform: 'anoboy', slug: 'c', title: 'Fav C', thumbnail: '' }
  ]);
  sandbox.storeJsonSet('va_history', []);
  sandbox.location.hash = '#/history';
  sandbox.route();
  await flush();
  check('mode normal: tombol Pilih favorit ada, tanpa checkbox',
    viewHtml().indexOf('toggleFavSelect()') >= 0 && viewHtml().indexOf('hist-check') < 0);
  sandbox.toggleFavSelect();
  check('mode pilih favorit: checkbox tampil',
    viewHtml().indexOf('hist-check') >= 0 && viewHtml().indexOf('toggleFavPick(') >= 0);
  sandbox.toggleFavPick(0);
  sandbox.toggleFavPick(2);
  check('pilih 0 dan 2: tombol menunjukkan (2)', viewHtml().indexOf('Hapus yang dipilih (2)') >= 0);
  let delBtn = makeEl('del-fav-btn');
  delBtn.textContent = 'Hapus yang dipilih (2)';
  sandbox.deleteSelectedFavs(delBtn);
  check('hapus pilihan ketuk 1: label konfirmasi, favorit UTUH',
    delBtn.textContent === 'Ketuk lagi untuk hapus 2 item' && sandbox.getFavs().length === 3,
    'label=' + delBtn.textContent);
  sandbox.deleteSelectedFavs(delBtn);
  let rest = sandbox.getFavs();
  check('hapus pilihan ketuk 2: tersisa 1 (Fav B)',
    rest.length === 1 && rest[0].title === 'Fav B', 'dapat ' + JSON.stringify(rest.map(function (x) { return x.title; })));
  check('setelah hapus pilihan favorit, mode pilih mati', sandbox.state.favSelect.active === false);

  console.log('== Integrasi: Favorit Pilih semua + hapus semua dua ketuk ==');
  sandbox.storeJsonSet('va_favs', [
    { platform: 'anoboy', slug: 'a', title: 'Fav A', thumbnail: '' },
    { platform: 'anoboy', slug: 'b', title: 'Fav B', thumbnail: '' }
  ]);
  sandbox.location.hash = '#/history';
  sandbox.route();
  await flush();
  sandbox.toggleFavSelect();
  sandbox.toggleFavPickAll();
  check('Pilih semua favorit: tombol menunjukkan (2)', viewHtml().indexOf('Hapus yang dipilih (2)') >= 0);
  sandbox.toggleFavPickAll();
  check('Pilih semua kedua kali: pilihan kosong lagi', viewHtml().indexOf('Hapus yang dipilih (2)') < 0);
  sandbox.toggleFavSelect(); // keluar mode pilih
  let clearBtn = makeEl('clear-fav-btn');
  clearBtn.textContent = 'Hapus favorit';
  sandbox.clearFavs(clearBtn);
  check('hapus semua favorit ketuk 1: label berubah, favorit UTUH',
    clearBtn.textContent === 'Ketuk lagi untuk hapus semua' && sandbox.getFavs().length === 2);
  sandbox.clearFavs(clearBtn);
  check('hapus semua favorit ketuk 2: favorit kosong', sandbox.getFavs().length === 0);

  console.log('== Versi ==');
  check('APP_VERSION = 1.19-prototype', sandbox.APP_VERSION === '1.19-prototype', sandbox.APP_VERSION);
  check('manifest: versionCode 33 + versionName 1.19-prototype',
    manifest.indexOf('android:versionCode="33"') >= 0 &&
    manifest.indexOf('android:versionName="1.19-prototype"') >= 0);

  console.log('\n' + passed + ' lolos, ' + failed + ' gagal');
  process.exit(failed ? 1 : 0);
})();
