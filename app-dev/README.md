# VharAnime Dev — 1.24-dev

Aplikasi Android streaming anime all-in-one (Anoboy, Samehadaku, Oploverz,
NimeGami, AnimeKompi, Donghive) di atas API `https://api.vharasc.dev` layer
`/api/apps_v1/` + auth `/api/v1/auth/*`. UI web statis (HTML/CSS/JS tanpa
framework) dibundel sebagai aset lokal, dibungkus WebView Java murni (tanpa
dependensi eksternal).

- Package: `id.vharasc.anime.dev` — Nama app: VharAnime Dev — versionCode 32, versionName `1.24-dev`
  (APK: `VharAnime-Dev-1.24-dev-armeabi-v7a.apk`, 1.251.446 byte,
  SHA256 `53eee6ac…4978a`, bisa terinstal berdampingan dengan versi rilis)

## Changelog v1.12 (2026-11-26 — perbaikan bug thumbnail riwayat + tombol prev/next)

Bug (laporan Bro): nonton satu episode > tersimpan di Riwayat dengan
thumbnail ✅; klik judulnya lagi untuk lanjut nonton > kembali ke Home,
thumbnail kadang hilang (kosong) di Home (Lanjutkan menonton) maupun
Riwayat > Terakhir ditonton — judul/episode/platform tetap tampil. Sekali
hilang, tutup app atau nonton lagi tidak mengembalikannya. Nonton episode
lain dari judul yang sama mengembalikan thumbnail sementara, lalu bug
berulang. Tambahan: nonton ulang dari thumbnail kosong tetap bisa putar
video + download ada, tapi tombol next & prev hilang total.

Akar masalah: `state.detailCache` hanya hidup di sesi dan hanya diisi
saat halaman detail dibuka. Halaman watch yang dibuka langsung dari
Riwayat/Lanjutkan menonton tidak melewati detail, jadi cache kosong:
(1) riwayat disimpan dengan `thumbnail: ''`, menimpa entri yang sudah
benar — hilang permanen; (2) `episodeNavHtml` tidak punya `episode_list`,
jadi tombol prev/next tidak digambar. "Terkadang" karena kalau detail
sempat dibuka di sesi yang sama, cache hangat dan bug tidak terjadi.

1. **Nonton ulang dari Riwayat kini aman.** `ensureDetail()` di halaman
   watch: kalau cache sesi belum berisi `episode_list`, ambil `/detail`
   sekali dulu, baru simpan riwayat + gambar prev/next. Alur normal
   (detail → nonton) tidak kena request tambahan — cache sudah hangat.
2. **Pengaman `addHistory`.** Entri baru tanpa thumbnail tidak boleh
   menimpa thumbnail yang sudah tersimpan untuk episode yang sama.
   (Melindungi semua platform, termasuk NimeGami bila respons watch
   sesekali tanpa thumbnail.)
3. **Favorit NimeGami ikut diperbaiki.** `toggleFavAndRefresh` untuk
   NimeGami kini membaca thumbnail dari `watchCache` (NimeGami tidak
   punya `/detail`, jadi favoritnya dulu tersimpan tanpa thumbnail).
- Tes headless: `tests/test-v1.12.js` 15/15 lolos (baru: repro bug —
  nonton ulang dari Riwayat dengan cache dingin, pengaman addHistory,
  favorit NimeGami, versi); semua suite lama tetap lolos 382/382
  (asersi versi diperbarui ke 1.12/14; fixture `test-v1.11.js` untuk
  /app/latest ikut naik: same 14/1.12, newer 15/1.13).
  Total: 397/397.

## Changelog v1.11 (2026-11-26 — cek versi + popup force update, pengumuman baru, Tentang)

1. **Cek versi saat dibuka + popup force update.** Setelah splash hilang,
   aplikasi mengambil `/api/v1/app/latest` (publik, tanpa apikey) dan
   membandingkan `version_code` (int) dengan kode versi aplikasi.
   Kalau server lebih baru, muncul popup **Pembaruan Wajib** yang tidak
   bisa ditutup — tanpa tombol ×, tanpa snooze — dengan nama + changelog
   versi baru; satu-satunya aksi adalah tombol unduh yang membuka halaman
   `api.vharasc.dev/app`. Fetch gagal (offline/timeout) = fail-open:
   aplikasi tetap bisa dipakai.
2. **Pengumuman baru (ganti dummy v1.5).** Isi popup Pengumuman sekarang
   teks dari Bro: tanpa iklan, tanpa biaya langganan, 100% gratis;
   aplikasi masih prototipe, yang terpenting usable; info lebih lanjut
   via Telegram (tautan bisa diketuk); ditutup "- Aplikasi dibangun
   oleh AI by Hero." Setelah update aplikasi, popup ini muncul lagi
   sekali walau snooze 24 jam masih aktif (deteksi ganti kode versi).
3. **Pengaturan > Tentang: hanya info aplikasi.** Kartu Tentang kini
   hanya menampilkan nama + versi + kode versi (13) + Android 5.0+
   (armeabi-v7a). Baris API/sumber data/catatan non-komersial dihapus;
   tombol Laporkan Bug pindah ke kartu Log Error, di samping Hapus log.
   Kontak Telegram juga ada di popup pengumuman.
4. **Tambahan (dari Hero).** Tombol **Cek Pembaruan** di Tentang untuk
   cek manual (toast "versi terbaru" bila sudah terbaru, toast error
   bila offline); popup force menampilkan changelog versi baru dari
   server, bukan sekadar "ada update".
- Tes headless: `tests/test-v1.11.js` 33/33 lolos (baru: cek versi lebih
  baru/sama/lama, fail-open, guard sekali per launch, cek manual, deteksi
  ganti versi, alur launch, pengumuman, Tentang, pemutar); semua suite
  lama tetap lolos 349/349 (asersi versi diperbarui ke 1.11/13;
  `test-v1.6.js` disesuaikan: Laporkan Bug keluar dari Tentang).
  Total: 382/382.

## Changelog v1.8 (2026-11-25 — Favorit = Riwayat, long-press mati total, cache Jelajah)

1. **Favorit diperlakukan sama seperti Riwayat (v1.7).** Halaman Riwayat
   & Favorit: seksi Favorit kini punya tombol "Pilih" (checkbox,
   "Pilih semua", "Hapus yang dipilih (n)" — dua ketuk) dan tombol
   "Hapus favorit" dua ketuk. Tombol "Hapus favorit" di Pengaturan >
   Data lokal juga dua ketuk.
2. **Popup long-press card dimatikan total.** Tahan kartu memunculkan
   popup native berisi teks link + URL `file:///android_asset/...` —
   itu menu long-press bawaan Android WebView; pencegahan `contextmenu`
   di JS + `user-select` di CSS tidak menjangkaunya. Perbaikan di
   `MainActivity.java`: `setOnLongClickListener` yang menelan semua
   long-press (`return true`). Tambahan: CSS `img { -webkit-user-drag:
   none; }`.
3. **Cache Jelajah.** Validasi: sebelumnya daftar genre TIDAK punya
   cache sama sekali (fetch tiap kunjungan ke Jelajah); daftar
   Ongoing/Completed/Movie hanya punya cache sesi satu slot
   (`state.list` — hilang saat pindah daftar atau restart app).
   Sekarang cache tersimpan di perangkat pakai TTL: **genre 24 jam**,
   **daftar halaman 1 (Ongoing/Completed/Movie/Genre) 6 jam**; hanya
   respons sukses yang di-cache; halaman lanjutan ("Muat lagi") selalu
   fresh. Saat dari cache, tampil catatan "dari cache" + tombol
   **Segarkan** (daftar) / **Muat ulang** (genre) untuk memaksa fetch
   baru.
4. **Bagikan anime: di-skip** atas permintaan Bro (tidak diperlukan
   untuk sekarang).
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 + `tests/test-v1.4.js` 34/34 +
  `tests/test-v1.5.js` 47/47 + `tests/test-v1.6.js` 33/33 +
  `tests/test-v1.7.js` 36/36 tetap lolos (asersi versi diperbarui ke
  1.8/10); `tests/test-v1.8.js` 43/43 lolos (baru: TTL cache, genre +
  daftar dari cache tanpa fetch, kedaluwarsa -> fetch, Segarkan,
  Favorit pilih/hapus, long-press native).

## Changelog v1.7 (2026-11-25 — Lanjutkan Menonton, centang episode, hapus riwayat aman)

1. **Lanjutkan Menonton.** Strip horizontal di Beranda (di bawah chip
   platform, di atas Rilisan Terbaru): satu kartu per seri dari riwayat
   (maks. 8, terbaru dulu) dengan poster + judul + "Episode N •
   Platform". Ketuk kartu = langsung lanjut nonton episode terakhir
   (bukan ke detail). Nomor episode diambil dari parameter watch
   (Oploverz: nomor langsung; lainnya: dari slug `...-episode-N-...`;
   NimeGami: dari judul riwayat "Judul — Episode N").
2. **Tandai episode sudah ditonton.** Daftar episode di detail (biasa
   dan NimeGami) memberi centang ✓ hijau + baris redup untuk episode
   yang ada di riwayat. Dicocokkan dari parameter watch yang sama
   seperti riwayat (slug episode / nomor Oploverz / indeks NimeGami).
3. **Hapus riwayat: konfirmasi dua ketuk.** Tombol "Hapus riwayat"
   (halaman Riwayat dan Pengaturan > Data lokal) — ketuk pertama
   mengubah label jadi "Ketuk lagi untuk hapus semua" selama 5 detik
   (tombol berubah warna merah), ketuk kedua baru menghapus. Mencegah
   hapus tak sengaja.
4. **Hapus riwayat berdasarkan pilihan.** Halaman Riwayat punya tombol
   "Pilih": item menampilkan checkbox, ketuk untuk memilih, ada
   "Pilih semua" dan "Hapus yang dipilih (n)" — hapus pilihan juga
   dua ketuk. Pilih mode bisa dibatalkan ("Batal pilih").
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 + `tests/test-v1.4.js` 34/34 +
  `tests/test-v1.5.js` 47/47 + `tests/test-v1.6.js` 33/33 tetap lolos
  (asersi versi diperbarui ke 1.7/9); `tests/test-v1.7.js` 36/36 lolos
  (baru: resume, centang detail + NimeGami, konfirmasi dua ketuk,
  hapus pilihan, Pilih semua).

## Changelog v1.6 (2026-11-25 — log error, Laporkan Bug, klik kanan mati)

1. **Log error untuk debugging.** Semua error JS, promise yang tidak
   tertangani, dan kegagalan API dicatat di perangkat (kunci
   `va_error_log`, maks. 100 entri terakhir, yang lama terhapus otomatis).
   apiGet mencatat semua kegagalan (HTTP/timeout/network); apiAuth hanya
   5xx + network (4xx auth adalah kondisi normal user). Splash fallback
   juga mencatat log. Log TIDAK dikirim ke mana pun dan tidak berisi API
   key/token.
2. **Kartu "Log Error" di Pengaturan.** Menampilkan 10 entri terbaru +
   jumlah entri, tombol **Salin log** (teks lengkap terbaru-dulu, siap
   ditempel ke Telegram) dan **Hapus log**.
3. **Tombol "Laporkan Bug" di Pengaturan > Tentang**, di samping "Buka
   api.vharasc.dev" — direct ke `https://t.me/vharasc` lewat
   `openExternal` (membuka aplikasi Telegram bila terpasang).
   Alur laporan bug: user buka Pengaturan → Salin log → Laporkan Bug →
   tempel log di chat Telegram.
4. **Klik kanan mati.** `contextmenu` dicegat di app.js + `oncontextmenu`
   di `<body>` + CSS `user-select: none` dan `-webkit-touch-callout:
   none` di body — teks tidak bisa diseleksi/disalin lewat long-press.
   Kolom input/textarea dikecualikan (tetap bisa diseleksi saat
   mengetik). Tombol "Salin log" tetap jalan (clipboard API, bukan
   seleksi teks).
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 + `tests/test-v1.4.js` 34/34 +
  `tests/test-v1.5.js` 47/47 tetap lolos (asersi versi diperbarui ke
  1.6/8); `tests/test-v1.6.js` 33/33 lolos (baru: runtime tulis/baca/
  batas 100/hapus log, kartu Log Error, Laporkan Bug, klik kanan).

## Changelog v1.5.1 (2026-11-25 — perbaikan splash dari laporan tes Bro)

1. **Ikon play abu-abu sepersekian detik sebelum video jalan.** Itu
   placeholder bawaan elemen `<video>` tanpa `poster` — tampil selama
   frame pertama belum termuat. Perbaikan: `poster="hero-waking-poster.jpg"`
   (frame pertama video, 720×720, latar hitam, 19 KB) + `preload="auto"`,
   jadi kotaknya langsung menampilkan avatar, bukan ikon play.
2. **Gambar avatar kedua di bawah video (bug).** Gambar cadangan
   `avatar.png` (`#splash-img`, atribut `hidden`) ternyata selalu tampil:
   aturan global `img { display: block; }` di app.css mengalahkan
   stylesheet UA untuk `[hidden]`. Perbaikan: aturan eksplisit
   `#splash-img[hidden] { display: none; }` — `img.hidden = false` di
   `splashVideoFallback` tetap memunculkannya bila video gagal. Kini
   splash hanya menampilkan satu kotak: video (atau gambar cadangan bila
   video gagal).
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 + `tests/test-v1.4.js` 34/34 tetap lolos
  (asersi versi diperbarui ke 1.5.1/7); `tests/test-v1.5.js` 47/47 lolos
  (+3 cek baru: poster video, aturan `#splash-img[hidden]`, aset poster).

## Changelog v1.5 (2026-11-25 — backlog v1.5 Bro + splash & popup)

1. **Filter search "Epsiode".** `isSamehadakuEpisodeItem` diperluas ke typo
   situs Samehadaku: slug `-(?:episode|epsiode)-\d+`, judul
   `\b(?:episode|epsiode)\s+\d+` (case-insensitive), tetap hanya
   Samehadaku. Konsisten dengan API (PR #34).
2. **Info detail anime di layar detail.** `renderDetail` kini menampilkan
   rating (badge ★), judul Jepang, dan baris info (Status, Tipe, Studio,
   Musim, Total Episode, Sumber, Durasi, Rilis) bila apps_v1
   mengembalikannya (PR #35); platform/judul tanpa metadata tidak
   menampilkan apa-apa. Sinopsis sudah tampil sejak v1.2.
3. **Splash loading animasi stretching.** Saat aplikasi dibuka, tampil
   layar hitam dengan video avatar Hero "waking" (stretching, 8 detik,
   loop) — animasi yang sama seperti di muse.ai. BUKAN GIF, melainkan
   MP4 (`hero-waking.mp4`, 720×720, 419 KB) yang dibundel di assets;
   WebView sudah mengizinkan autoplay (`setMediaPlaybackRequiresUserGesture(false)`).
   Splash sembunyi saat data Beranda pertama selesai dimuat, dengan waktu
   tampil minimum 1600ms dan paksa sembunyi setelah 6 detik (fetch gagal/
   offline tidak menjebak user). Bila video gagal diputar, cadangan:
   `avatar.png` + animasi CSS stretching (`@keyframes stretchy`). Skrip
   inline di `index.html` menyembunyikan splash setelah 8 detik bila
   `app.js` gagal dimuat.
4. **Popup info dummy setelah splash.** Kartu pengumuman dengan avatar
   Hero lain (opsi 3, `avatar-alt.webp`), isi DUMMY sementara (mudah
   diganti di `index.html`), tombol Tutup (X + tombol), dan "Jangan
   tampilkan lagi selama 24 jam" — disimpan di `va_info_popup_until`
   lewat `store` (SharedPreferences/localStorage). Popup muncul sekali
   tiap buka aplikasi setelah splash hilang, kecuali sedang di-snooze.
   Pemutar video TIDAK disentuh (kemunculan `sandbox` di app.js tetap 2).
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 + `tests/test-v1.4.js` 34/34 tetap lolos
  (asersi versi di v1.3/v1.4 diperbarui ke 1.5/6);
  `tests/test-v1.5.js` baru 44/44 lolos (unit filter Epsiode, integrasi
  search, detail bermetadata/tanpa metadata, markup + aset splash/popup,
  perilaku hide/close/snooze 24 jam, bukti pemutar tidak disentuh, grep
  keamanan, versi).

## Changelog v1.4 (2026-11-25 — bug search Samehadaku, dari laporan tes Bro)

1. **Item episode Samehadaku dibuang dari hasil search (sisi app).**
   `/search` Samehadaku kadang mengembalikan campuran judul seri (slug
   `one-piece`) DAN judul per-episode (slug
   `one-piece-episode-1120-sub-indo`, judul "One Piece Episode 1120 Sub
   Indo"). Kartu episode menaut ke `#/detail/samehadaku/{slug-episode}`,
   dan `/detail/{slug-episode}` mengembalikan data kosong sehingga
   tampil halaman fallback (judul = slug, tanpa poster, daftar episode
   kosong). Perbaikan: helper baru `isSamehadakuEpisodeItem(platform, it)`
   di `app.js` — item dibuang bila slug cocok `/-episode-\d+/i` ATAU
   judul cocok `/episode\s+\d+/i` — diterapkan di `runSearchPage`
   SEBELUM `mergeItems`, jadi menutup halaman 1, "Muat lagi", dan
   `searchIndex` sekaligus. Hanya platform `samehadaku`: judul platform
   lain boleh mengandung "Episode" dan tidak ikut terbuang (dicek di tes:
   item Anoboy/Oploverz dengan judul/slug episode yang sama persis tetap
   tampil). Jalur "Sumber lain" (`findAltSources`) sudah aman karena
   mencocokkan judul persis (`normTitle`) — item episode ("one piece
   episode 1120") tidak cocok dengan judul seri ("one piece") — dicek
   di tes. **Perbaikan API-nya dikerjakan terpisah (PR lain)** — filter
   app ini pertahanan supaya bug tertutup apa pun kondisi API-nya.
   Alur detail, watch, pemutar, auth, dan platform lain TIDAK diubah.
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55 +
  `tests/test-v1.3.js` 36/36 tetap lolos (2 asersi versi di v1.3
  diperbarui ke 1.4/5); `tests/test-v1.4.js` baru 34/34 lolos (unit
  helper, integrasi search gabungan, "Muat lagi", altSources, bukti
  pemutar tidak disentuh, grep keamanan, versi).

## Changelog v1.3 (2026-11-25 — polesan UI dari feedback Bro)

1. **Logo di dalam app = avatar Hero.** Header sebelumnya masih memakai
   mark teks "V" (hanya ikon launcher yang avatar sejak v1.2). Kini
   `<img class="logo-mark" src="avatar.png">` — aset
   `app/src/main/assets/app/avatar.png` (96×96, 13 KB) dibuat dari avatar
   Hero dengan crop kepala/bahu yang sama dengan ikon launcher
   (`tools/generate_avatar_asset.py`). CSS `.logo-mark`: 32px, radius 10px,
   `object-fit: cover`, shadow tetap; gradient/teks lama dihapus.
2. **Judul kartu clamp 2 baris + tinggi seragam.** Menggantikan wrap penuh
   v1.1 atas permintaan Bro (wrap penuh membuat tinggi kartu tidak
   konsisten). `.card .title` kini `-webkit-line-clamp: 2` + ellipsis dengan
   `min-height: 2.7em` (= 2 baris pada line-height 1.35) — semua kartu dalam
   satu baris grid sama tingginya, judul 1 baris maupun panjang. Judul
   lengkap tetap tampil di halaman detail (clamp hanya CSS, teks di HTML
   utuh). Berlaku di semua grid yang memakai `cardHtml` (Beranda, Daftar,
   Pencarian, Movie). `.meta` tetap ellipsis 1 baris.
3. **Pemilih platform modern.** Helper baru `platformPickerHtml()` di
   `app.js` + gaya `.plat-picker` / `.plat-pill` / `.plat-dot` di `app.css`:
   baris pill scrollable horizontal, tiap pill punya dot warna khas
   platform (Anoboy `#38bdf8` biru langit, Samehadaku `#a78bfa` ungu,
   Oploverz `#4ade80` hijau, NimeGami `#f472b6` pink, AnimeKompi `#facc15`
   kuning — warna tersimpan di `PLATFORMS[].color`, dot via `--plat`),
   state aktif fill merah gradient + dot putih + glow, transisi halus,
   tanpa emoji. Dipakai konsisten di tiga tempat: filter Rilisan Terbaru
   (termasuk pill "Semua" ber-dot abu-abu netral), chip Movie Beranda, dan
   pemilih platform Jelajah. Tab Genre/Ongoing/Completed/Movie di Jelajah
   tetap chip biasa (itu tab, bukan pemilih platform). Logika fetch/filter
   tidak berubah — hanya tampilan + interaksi pilihan; handler
   `setHomeFilter` / `setHomeMovieFilter` / `setBrowsePlatform` sama.
- **Pemutar video TIDAK disentuh di v1.3** (di luar scope): jumlah
   kemunculan `sandbox` di `app.js` tetap 2 seperti sebelum v1.3, dan tidak
   ada penambahan pemutar/activity baru — dicek otomatis di tes.
- Tes headless: `tests/test-v1.1.js` 26/26 + `tests/test-v1.2.js` 55/55
  tetap lolos (3 asersi lama tentang judul tanpa clamp diperbarui ke
  perilaku v1.3 yang disengaja); `tests/test-v1.3.js` baru 36/36 lolos
  (logo avatar, clamp + tinggi seragam, picker di 3 section + sinkronisasi
  state aktif, bukti pemutar tidak disentuh, versi).

## Changelog v1.2 (2026-11-24 — dari feedback Bro)

1. **Auth di dalam aplikasi (layar baru `#/account`).** User bisa daftar,
   verifikasi OTP, login, dan melihat info API key tanpa membuka
   api.vharasc.dev. Endpoint (sudah ada di server, diverifikasi dari
   `app/api/v1/auth.py` + `keycheck.py`): `POST /auth/register`,
   `POST /auth/verify` (OTP 6 digit, berlaku 10 menit, mengembalikan
   `api_key` yang langsung disimpan sebagai key app), `POST /auth/login`
   (mengembalikan JWT 30 hari + `api_key`), `GET /auth/me` (Bearer),
   `POST /auth/resend-otp` (cooldown 60 detik di UI),
   `GET /keycheck?apikey=` (info key detail). Layar Akun menampilkan
   profil (username/email), tier, status key, pemakaian bulanan dengan
   progress bar, tanggal kedaluwarsa/dibuat, tombol Salin key, Refresh,
   dan Logout. Pengaturan kini punya kartu ringkasan Akun di atas;
   penghalang key (`keyGateHtml`) mengarah ke `#/account`.
   **Logout bersifat lokal:** server tidak punya endpoint logout, jadi
   logout hanya menghapus token + info akun dari HP. Tersedia dua
   pilihan: "Logout (key tetap tersimpan)" dan "Logout + hapus key".
   **Keamanan:** password TIDAK PERNAH disimpan di perangkat (hanya
   token + api_key + email/username, lewat bridge `VharApp`); token/key
   tidak pernah ditulis ke log/toast/file. Jika `/me` 401 (token
   kedaluwarsa), token dihapus saja dan aplikasi tetap jalan dengan key.
2. **Poles UI jadi modern (tetap tema hitam-merah).** Tipografi lebih
   besar/tegas, kartu radius 16px + shadow halus, bottom nav ikon SVG
   inline dengan indikator pill aktif, tombol pill, search bar pill,
   skeleton shimmer untuk grid kartu (Beranda/Cari/Daftar), transisi
   fade/slide antar layar, emoji diganti SVG inline. Tanpa
   framework/library baru. Semua perbaikan v1.1 dipertahankan: judul
   kartu wrap penuh, Movie beranda per-platform, perbaikan Back Jelajah.
3. **Ikon aplikasi = avatar Hero.** Generator
   `tools/generate_icons.py` (adaptasi dari muse-webview, crop
   kepala/bahu yang sama) menghasilkan mipmap semua density + adaptive
   icon dengan latar hitam `#050505`. Ikon "V" lama diganti.
- Tes headless: `tests/test-v1.1.js` tetap 26/26 lolos;
  `tests/test-v1.2.js` baru 55/55 lolos (alur auth lengkap, keycheck,
  keamanan grep, regresi navigasi + Movie + judul).

## Changelog v1.1 (2026-11-24 — dari laporan tes Bro)

1. **Judul panjang tidak lagi terpotong.** `.card .title` kehilangan
   `-webkit-line-clamp: 2` + `min-height` — judul kini wrap penuh (grid
   stretch per baris menjaga kartu rapi). `.meta` tetap ellipsis 1 baris
   (info sekunder). Judul episode (`.ep-title`) dan riwayat (`.h-title`)
   memang sudah wrap, tidak diubah.
2. **Movie Beranda per-platform, bukan gabungan.** `state.home.movieByPlatform`
   menyimpan hasil `/movie` per platform (tanpa `mergeItems`, tanpa request
   API baru). Seksi Movie di Beranda punya chip pilihannya sendiri (default
   platform aktif pertama) + tombol "Lihat semua" ke
   `#/list/{platform}/movie` (tab Movie Jelajah, sudah per-platform +
   pagination). Rilisan Terbaru tetap gabungan + dedup. Empty-state: kotak
   kosong hanya bila latest kosong DAN tidak ada movie di platform mana pun;
   bila platform terpilih kosong tapi yang lain punya movie, tampil catatan
   + chip supaya user tetap bisa pindah platform.
3. **Perbaikan bug Back di Jelajah (akar masalah).** `renderBrowse()` v1.0
   otomatis redirect ke `#/list/{platform}/{tab}` setiap kali tab terakhir
   bukan Genre — sehingga `#/browse` tidak pernah bisa dicapai dan Back
   terasa tidak jalan / akhirnya keluar app, lalu terasa "stuck" saat app
   dibuka lagi. v1.1: redirect dihapus total, `#/browse` selalu me-render
   layar Jelajah, dan `route()` mereset `state.browse.tab` ke `'genre'`
   setiap masuk `#/browse`. Alur kini: Jelajah → Movie → Back → Jelajah
   (genre) → Back → Beranda → Back → keluar app. `setBrowseTab` untuk
   ongoing/completed/movie tetap navigasi ke `#/list`. MainActivity tidak
   diubah. Tes headless: `tests/test-v1.1.js` (26 cek lolos — simulasi
   urutan hash browse → list → back → browse, nav Jelajah dari list,
   dan Movie per-platform).
- Target perangkat: armeabi-v7a 32-bit, Android 14 (minSdk 21, tanpa native lib
  sehingga jalan di semua ABI termasuk 32-bit).
- API key: dibuat otomatis lewat daftar + OTP di dalam aplikasi (atau
  ditempel manual), tersimpan di SharedPreferences perangkat via jembatan
  `VharApp` (fallback localStorage). TIDAK ADA key di repo ini.
- Auth: token JWT (30 hari) + info akun tersimpan lokal; password tidak
  pernah disimpan. Logout bersifat lokal (tidak ada endpoint logout server).
- Build: `./build.sh` (aapt2 → javac → d8 → zipalign → apksigner; tanpa Gradle,
  lihat `~/TOOLS.md`). Keystore sama dengan aplikasi Hero. Ikon:
  `python3 tools/generate_icons.py` (sumber avatar Hero, latar hitam).

## Keputusan desain v1 (bisa diubah nanti)

- Routing hash (`#/home`, `#/search`, …) agar tombol Back Android menelusuri
  riwayat web dulu sebelum keluar app.
- NimeGami tanpa `/detail` di API: halaman detail NimeGami dibangun dari
  respons `/watch` (thumbnail, genre, daftar episode dari `stream_list`) —
  sesuai docstring `WatchResponse` di `models.py`.
- Oploverz watch memakai `/watch/{slug}/{episode}` dengan episode = nomor
  dari field `episode` di `episode_list` (bukan slug — Oploverz tidak punya slug episode).
- Pencarian didedup per judul (normalisasi: lowercase, buang "sub indo",
  buang tanda baca). Kartu menampilkan semua sumber; detail punya "Sumber lain".
- Player: iframe embed di dalam app (sandbox tanpa `allow-top-navigation`),
  server pertama otomatis diputar, tombol "Buka di browser" sebagai fallback.
  Link download dibuka di browser eksternal.
- Fetch dari `file://` ke `https` diizinkan via
  `setAllowUniversalAccessFromFileURLs(true)` di MainActivity.

## Yang sengaja tidak ada di v1

- Jadwal rilis, trending/ranking, rekomendasi, acak.
- Kusonime (fokus batch/download, bukan streaming).
- Download manager di dalam app; notifikasi episode baru; akun sinkronisasi.
- Player native (ExoPlayer) — embed iframe tidak bisa diputar langsung oleh ExoPlayer.

## Tes di perangkat (dilakukan Bro — tidak bisa dari VM)

1. Install APK (menimpa v1.2; key + data lokal aman). Ikon launcher + logo header = avatar Hero.
2. Auth: buka Akun (titik status di header / Pengaturan) → Daftar akun baru
   dengan email → cek inbox (termasuk Spam) → masukkan OTP 6 digit → key
   tersimpan otomatis → Beranda langsung bisa dipakai. Lalu Login dengan
   akun itu → lihat info key (tier, pemakaian, kedaluwarsa) → Logout
   (key tetap tersimpan) → Login lagi.
3. Beranda: rilisan terbaru gabungan + movie per-platform (chip pilih sumber, default platform aktif pertama).
4. Cari "Frieren" → buka detail → pilih episode → server memutar video.
5. Coba satu judul NimeGami (detail dari data watch) dan satu judul Oploverz
   (pastikan episode terbuka — watch Oploverz memakai nomor episode).
6. Riwayat & favorit: tandai ★ di detail, cek tab Riwayat.
7. Regresi: judul kartu panjang terpotong rapi 2 baris + semua kartu dalam
   satu baris sama tingginya; Jelajah → Movie → Back kembali ke Jelajah
   (bukan keluar app).

## VharAnime Dev (1.13-dev) — build eksperimen

Varian terpisah dari VharAnime rilis, untuk eksperimen Bro sebelum jadi rilis.
Bisa terpasang berdampingan dengan versi rilis (paket berbeda, data terpisah).

- **Paket:** `id.vharasc.anime.dev` · **Nama:** VharAnime Dev · **Versi:** 1.13-dev (code 15)
- **Ikon:** avatar Hero + pil merah "DEV" (semua densitas mipmap + foreground adaptif).
- **Cek force-update dimatikan** (`IS_DEV = true`): `checkForUpdate()` selalu
  mengembalikan false; tombol "Cek Pembaruan" di Pengaturan hanya menampilkan
  toast. Versi dev tidak pernah membaca `/api/v1/app/latest` dan tidak masuk
  `app/version.json` (kanal rilis hanya untuk versi rilis).
- **Beranda baru (blueprint wireframe 2026-11-28):**
  - Header + footer Liquid Glass melayang (fixed, membulat, blur 18px).
  - Hero "Terakhir Ditonton" (banner entri riwayat terbaru; badge Platform
    kanan-atas, tombol Lanjut kiri-bawah, label Episode kanan-bawah).
  - Section Riwayat: carousel (satu kartu per seri, maks. 8) dengan tombol
    Prev/Next; tiap kartu banner + badge Platform/Episode + judul 3 baris.
  - Section Latest: dropdown pemilih platform (ikon hamburger); tiap baris
    thumbnail besar + judul + chip metadata (hanya field yang dimiliki JSON:
    episode/type/status/date) + chip platform per sumber judul.
  - Section Movie: dropdown platform; kartu banner lebar + vignette, judul
    saja tanpa metadata; daftar vertikal.
  - Footer: Beranda, Cari, Jelajah, Riwayat, Pengaturan — Cari dipertahankan
    karena itu satu-satunya jalan ke pencarian (Bro mengonfirmasi 4 item
    lainnya; kalau mau 4 saja, hapus item Cari dari `#bottom-nav`).
- **Tes:** `node tests/test-dev-1.js` — 27/27 (identitas + update mati +
  layout Beranda). Suite rilis tidak dijalankan di varian dev (versi berbeda).
- **Build:** `./build.sh` → `VharAnime-Dev-1.13-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.14-dev — Donghive + kartu baris (2026-11-28)

- **Donghive (platform ke-6, dev saja):** `PLATFORMS` + `NO_ONGOING_COMPLETED` +
  `NO_MOVIE` baru (Donghive tidak punya /ongoing, /completed, /movie di
  apps_v1 — PR backend #48). Beranda fetch /latest Donghive, /movie tidak
  pernah di-fetch untuk Donghive; dropdown Movie tidak berisi Donghive; tab
  Ongoing/Completed/Movie disembunyikan di Jelajah Donghive; catatan genre
  memakai nama platform (bukan lagi hardcode NimeGami). Detail + watch lewat
  jalur standar (Donghive punya /detail, watch = /watch/{slug episode}).
  Rilis tetap 5 platform sampai Bro bilang oke.
- **Kartu Jelajah + Search gaya baris Latest:** hasil Search
  (`searchResultsHtml`) dan daftar Jelajah (`listHtml`) sekarang memakai
  `.dev-latest-list` + `devLatestRowHtml` / `devSingleRowHtml` (thumbnail +
  judul + chip metadata mengikuti JSON + chip platform), bukan lagi grid
  kartu. Tombol "Muat lagi" tetap.
- **Tes:** `node tests/test-dev-1.js` 27/27 + `node tests/test-dev-2.js`
  19/19 (Donghive + kartu baris + detail). Build: `./build.sh` →
  `VharAnime-Dev-1.14-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.15-dev — Donghive lengkap (2026-11-28)

- **Donghive lengkap:** flag `NO_ONGOING_COMPLETED.donghive` dan
  `NO_MOVIE.donghive` dicabut (PR backend #48 merge `bdc6574b` — apps_v1
  Donghive 9 endpoint). Beranda fetch `/movie` Donghive, dropdown Movie
  berisi Donghive, Jelajah Donghive menampilkan semua tab
  (Genre/Ongoing/Completed/Movie), catatan "belum tersedia" hilang untuk
  Donghive. NimeGami tetap tanpa Ongoing/Completed + catatannya tetap ada.
- **Tes:** `node tests/test-dev-1.js` 27/27 + `node tests/test-dev-2.js`
  22/22 (termasuk regresi catatan NimeGami). Build: `./build.sh` →
  `VharAnime-Dev-1.15-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.16-dev — Latest Donghive dari /ongoing (2026-11-28)

- **Latest Donghive dari `/ongoing`, bukan `/latest`:** `/latest` Donghive
  berisi EPISODE (judul "… Episode 504 …", slug episode) sehingga kartu
  Latest diklik -> detail gagal (detail butuh slug seri; terverifikasi live:
  detail slug episode mengembalikan halaman episode + pesan error, detail
  slug seri `yi-nian-yong-heng` mengembalikan 45 episode). 4 platform lain
  `/latest`-nya berisi judul seri, jadi hanya Donghive yang perlu jalur
  khusus (`LATEST_PATH = { donghive: '/ongoing' }` + `apiMultiListLatest`).
  Setara dengan saran Bro: v1 `/filters?status=ongoing&order=update`.
- **Tes:** `node tests/test-dev-1.js` 27/27 + `node tests/test-dev-2.js`
  25/25 (termasuk: Latest Donghive judul seri, tanpa judul episode,
  /latest Donghive tidak pernah di-fetch). Build: `./build.sh` →
  `VharAnime-Dev-1.16-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.17-dev — badge status key efektif (2026-11-28)

- **Bug (laporan Bro, screenshot Akun 22:54 WIB):** key dummy 1008/1000
  tampil "Key aktif" padahal limit habis — admin UI benar ("Limit habis"),
  Tes key benar ("Request limit exceeded"). Penyebab: badge hanya baca
  `is_active` dari /me; flag itu tidak pernah diubah validasi server,
  jadi key yang limitnya habis tetap `is_active: true`. Backend sudah
  benar: /me mengembalikan `status` efektif (`get_effective_status` —
  active/inactive/expired/limit_exceeded) justru supaya klien tidak
  menyimpulkan dari `is_active` saja.
- **Perbaikan:** helper baru `keyStatus()` + `keyStatusBadgeHtml()` —
  pakai `status` dari /me bila ada, fallback hitung lokal (pemakaian vs
  limit, kedaluwarsa, is_active) untuk keycheck yang tidak punya field
  `status`. Badge: "Key aktif" / "Key nonaktif" / "Kedaluwarsa" /
  "Limit habis" (label sama dengan admin UI). Diterapkan di dua tempat:
  halaman Akun (login, /me) dan kartu info key (belum login, /keycheck).
- **Tes:** `node tests/test-dev-3.js` baru 26/26 (unit + integrasi kedua
  halaman + fallback server lama); test-dev-1.js 27/27 + test-dev-2.js
  25/25 tetap lolos. Build: `./build.sh` →
  `VharAnime-Dev-1.17-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.18-dev — alasan error di notice Beranda + Cari (2026-11-28)

- **Laporan Bro (screenshot 23:03 WIB):** saat key limit habis, Beranda
  dan Cari hanya menampilkan "Sebagian sumber gagal dimuat: Donghive"
  tanpa alasan — tidak jelas kenapa errornya. Jelajah sudah benar karena
  menampilkan error mentah via `errorHtml` ("Request limit exceeded for
  this API key"). Penyebab: `failedSourcesHtml()` membuang field `error`
  dari tiap entri gagal, hanya menampilkan nama platform.
- **Perbaikan:** `failedSourcesHtml()` sekarang menampilkan alasan error
  yang berbeda ("Penyebab: …") + nama platform di-dedup — Beranda fetch
  Latest + Movie per platform, jadi Donghive yang gagal dua-duanya sempat
  tampil "Donghive, Donghive". Berlaku untuk Beranda dan Cari (keduanya
  memakai helper yang sama).
- **Tes:** `node tests/test-dev-4.js` baru 11/11 (unit + integrasi
  Beranda/Cari dengan stub 429); test-dev-1.js 27/27 + test-dev-2.js
  25/25 + test-dev-3.js 26/26 tetap lolos. Build: `./build.sh` →
  `VharAnime-Dev-1.18-dev-armeabi-v7a.apk`.

## VharAnime Dev 1.19-dev — baris metadata tambahan di halaman Detail (2026-11-29)

- **Latar:** audit metadata detail 4 platform (script
  `hidden_files/audit_detail_metadata.py` di goal anime.api): Oploverz
  penuh; Anoboy + AnimeKompi diperbaiki di backend PR #54; Samehadaku
  dari kode saja (VM diblokir Cloudflare). Audit menemukan: Judul Jepang
  Anoboy tidak pernah tampil (parser pakai kunci `alt_title`, normalizer
  hanya baca `alter_title`); status AnimeKompi huruf kecil semua
  ("completed"); `fansub`+`censor` Kompi tidak masuk apps_v1; dan app
  hanya merender 8 kunci metadata (Produser/Pemeran/Fansub/Sensor/
  Sinonim/Judul Inggris tidak tampil padahal ada di respons apps_v1).
- **Perbaikan (backend, cabang PR #54):** normalizer baca juga
  `alt_title`, status satu kata huruf kecil dikapitalisasi, `fansub`+
  `censor` masuk fallback flat AnimeKompi. Tes normalizer 23/23.
- **Perbaikan (app):** `metaRows` di `renderDetail` diperluas — Produser,
  Pemeran, Fansub, Sensor, Sinonim, Judul Inggris. Baris hanya tampil
  bila kuncinya ada (filter non-kosong), jadi platform tanpa kunci itu
  tidak berubah tampilannya.
- **Tes:** `node tests/test-dev-5.js` baru 13/13 (integrasi renderDetail
  4 platform + varian tanpa fansub/censor); test-dev-1.js 27/27 +
  test-dev-2.js 25/25 + test-dev-3.js 26/26 + test-dev-4.js 11/11 tetap
  lolos. Build: `./build.sh` →
  `VharAnime-Dev-1.19-dev-armeabi-v7a.apk` (1.001.506 B, SHA256
  `8e957308…fbc`, code 23).
- **Catatan tes:** baris Fansub/Sensor + Judul Jepang Anoboy baru tampil
  setelah PR #54 di-merge (backend production belum mengembalikannya);
  Produser/Pemeran/Sinonim/Judul Inggris (Samehadaku/Oploverz) sudah
  mengalir dari production dan tampil segera.

## VharAnime Dev 1.20-dev — ensureDetail menganggap thumbnail kosong sebagai cache miss (2026-11-30)

- **Latar:** setelah API pause 29–30 Nov, 4 entri Riwayat Anoboy tersimpan
  dengan thumbnail kosong. Diagnosis awal (tonton ulang menyembuhkan) SALAH:
  Bro melaporkan tonton ulang dari Riwayat TIDAK menyembuhkan — bahkan
  episode lain dari judul yang sama pun tidak; judul baru fine. Dua cara
  yang disarankan (force-close lalu tonton ulang; buka halaman Detail dulu)
  juga TIDAK bekerja. Verifikasi backend (parser live + normalizer apps_v1 +
  curl URL proxy persis, 4 judul termasuk kontrol Kizu darake): thumbnail
  ADA di semua jalur — parser, normalizer, dan proxy 200 + JPEG asli.
  Jadi data dari server sehat; kegagalan ada di sisi app.
- **Penyebab di kode:** `ensureDetail` di `renderWatch` mengembalikan cache
  sesi begitu `episode_list` ada — tanpa mengecek thumbnail. Entri cache
  untuk ketiga judul itu tersimpan dengan thumbnail '' sejak masa outage,
  jadi tiap tonton ulang memakai '' itu lagi; episode lain judul sama =
  key cache yang sama; judul baru tidak punya entri cache -> fetch baru ->
  thumbnail ada. (Dua cara manual gagal kemungkinan karena sesi WebView
  tidak benar-benar ter-reset, atau fetch /detail di dalam app gagal —
  belum terbukti; build ini menjadi tes penentunya.)
- **Perbaikan (app):** short-circuit `ensureDetail` kini mensyaratkan
  `cached.thumbnail` juga terisi. Entri dengan thumbnail kosong memicu
  fetch ulang /detail; fetch gagal tetap memakai entri lama untuk nav
  (episode_list utuh) dan percobaan tonton ulang berikutnya mengulang
  fetch sampai thumbnail pulih. Tidak ada request tambahan bila thumbnail
  sudah ada.
- **Tes:** `node tests/test-dev-6.js` baru 13/13 (unit refetch saat
  thumbnail kosong, short-circuit saat thumbnail ada, fetch 429 memakai
  entri lama tanpa throw, jalur dingin, integrasi renderWatch: riwayat
  '' tersimpan ulang dengan thumbnail baru); test-dev-1.js 27/27 +
  test-dev-2.js 25/25 + test-dev-3.js 26/26 + test-dev-4.js 11/11 +
  test-dev-5.js 13/13 tetap lolos (total 115/115). Build: `./build.sh` →
  `VharAnime-Dev-1.20-dev-armeabi-v7a.apk` (1.001.506 B, SHA256
  `8b68e9bc…42ba2`, code 25).
- **Cara tes di HP:** instal 1.20-dev, buka Riwayat, ketuk salah satu
  episode yang thumbnail-nya kosong — thumbnail harus muncul tanpa
  force-close dan tanpa buka halaman Detail dulu. Kalau masih kosong,
  cek Pengaturan → Log Error: entri `api` dengan `HTTP 429`/`HTTP 401`
  di jalur `/detail` membuktikan fetch di dalam app yang gagal (bukan
  cache), dan itu langkah diagnosis berikutnya.

## VharAnime Dev 1.23-dev — Turnstile via iframe hosted (2026-12-01)

- **Kenapa 1.22-dev gagal (temuan di HP Bro 2026-12-01):** widget
  Turnstile langsung di form Daftar muncul tapi tantangannya selalu
  "Tidak dapat terhubung ke situs web". Penyebab: Cloudflare hanya
  melayani widget di halaman `http(s)` yang hostnamenya terdaftar —
  halaman app dimuat dari file lokal (`file:///android_asset/...`)
  sehingga tidak punya hostname. Skripnya termuat (kotak muncul), tapi
  iframe tantangannya ditolak. Bukti: widget yang sama di `/auth/ui`
  jalan normal di browser HP (domain `api.vharasc.dev` terdaftar).
- **Solusi — iframe hosted (backend PR #62):** form Daftar kini memuat
  `<iframe src="https://api.vharasc.dev/auth/turnstile-widget">`
  (halaman minimal berisi widget saja, tema dark). Halaman widget
  mengambil site key, merender widget, dan mengirim token sekali pakai
  balik ke app via `postMessage`. App hanya menerima pesan dari origin
  `https://api.vharasc.dev` (`onTurnstileMessage`); token disimpan di
  `state.auth.turnstile.token` dan dikirim sebagai `turnstile_token` di
  `POST /auth/register`. Status di bawah iframe: "Memverifikasi
  anti-bot…" → "Verifikasi anti-bot selesai ✓" (atau pesan gagal bila
  widget error). Kode widget langsung 1.22-dev (`fetchTurnstileSiteKey`,
  `ensureTurnstileScript`, `maybeRenderTurnstile`, `window.turnstile`)
  sudah dihapus total.
- **Lifecycle:** `renderAccount()` menulis ulang `innerHTML` sehingga
  iframe ikut hancur + dimuat ulang — token lama (sekali pakai) dibuang
  tiap render ulang form, status kembali menunggu token baru. Tanpa
  token, register tetap dikirim dengan `null` (server yang menolak bila
  ENFORCE on — saat ini sudah on sejak 16:55 WIB, jadi daftar tanpa
  token = 403).
- **Versi:** 1.23-dev, code 30 (code 29 dipakai 1.22-dev).
- **Tes:** `tests/test-dev-8.js` ditulis ulang 17/17 (iframe di form,
  origin asing diabaikan, token tersimpan + status ✓, token terkirim di
  register, token dibuang saat render ulang, tanpa token tetap dikirim,
  pesan error, widget langsung 1.22-dev sudah tidak ada, CSS iframe);
  suite dev total 151/151. Build: `./build.sh` →
  `VharAnime-Dev-1.23-dev-armeabi-v7a.apk` (1.251.446 B, SHA256
  `574d428a…a6a6`, code 30); iframe + versi terverifikasi di dalam APK.
- **Cara tes di HP (PENTING — urutan):** (1) merge dulu PR #62 backend
  lalu tunggu redeploy, karena iframe menunjuk ke halaman widget
  produksi; (2) instal 1.23-dev menimpa 1.22-dev; (3) buka Akun →
  Daftar: iframe widget harus tampil dan status berubah jadi
  "Verifikasi anti-bot selesai ✓" (tanpa perlu mengetuk apa pun —
  mode Managed menyelesaikan sendiri); (4) daftar akun baru dengan
  email asli: OTP harus terkirim dan akun bisa diverifikasi (ini yang
  gagal 403 di 1.22-dev).

## VharAnime Dev 1.22-dev — widget Turnstile di form register (2026-12-01)

- **Turnstile anti-bot (follow-up PR #60 backend, permintaan Bro
  2026-12-01):** form Daftar di halaman Akun kini menampilkan widget
  Cloudflare Turnstile di bawah kolom Password. Site key diambil dari
  `GET /api/v1/auth/turnstile-site-key` (publik, bukan rahasia) saat form
  register dibuka; skrip `challenges.cloudflare.com/turnstile/v0/api.js`
  dimuat malas (lazy) hanya saat dibutuhkan, bukan saat app dibuka.
  Token sekali pakai dari widget dikirim sebagai `turnstile_token` di
  `POST /auth/register` — persis pola `/auth/ui`. Tema widget `dark`
  mengikuti tema app.
- **Graceful degradation:** bila skrip gagal dimuat (offline) atau site
  key tidak aktif, widget tidak muncul dan register tetap jalan dengan
  `turnstile_token: null` — server masih `TURNSTILE_ENFORCE=false`
  sehingga register lama tetap diterima. Enforcement baru boleh
  dinyalakan Bro SETELAH versi rilis yang membawa widget ini sudah
  tersebar ke semua pengguna (semua update bersifat force).
- **Lifecycle widget:** `renderAccount()` menulis ulang `innerHTML`
  halaman Akun di setiap perubahan state, sehingga widget lama ikut
  hancur — `maybeRenderTurnstile()` dipanggil di akhir `renderAccount()`
  dan merender ulang widget bila wadahnya kosong. Token diambil lewat
  `getTurnstileToken()` saat tombol Daftar ditekan.
- **Versi:** 1.22-dev, code 29 (code 28 dipakai rilis 1.17-prototype).
- **Tes:** `tests/test-dev-8.js` baru 17/17 (wadah widget di form,
  GET site key, suntik skrip sekali, render sitekey+theme dark, token
  terkirim di register, render ulang setelah innerHTML ditulis ulang,
  degradasi site-key nonaktif + skrip gagal, aturan CSS); suite dev
  total 151/151. Build: `./build.sh` →
  `VharAnime-Dev-1.22-dev-armeabi-v7a.apk` (1.251.446 B, SHA256
  `63fffca5…0ff9`, code 29); kode Turnstile + versi terverifikasi di
  dalam APK.
- **Cara tes di HP:** instal 1.22-dev menimpa 1.21-dev. (1) Buka Akun →
  Daftar: widget Turnstile harus muncul di bawah kolom Password (kotak
  "Saya bukan robot" / centang otomatis). (2) Daftar akun baru dengan
  email asli: OTP harus tetap terkirim dan akun bisa diverifikasi.
  (3) Coba daftar dengan akun temp-mail (mis. loui.us.ci): harus
  ditolak server ("Domain email sekali pakai tidak diterima").

## VharAnime Dev 1.21-dev — splash full 8 detik + poster popup (2026-12-01)

- **Splash full 8 detik (permintaan Bro 2026-12-01):** video avatar Hero
  "waking" kini main satu putaran penuh (atribut `loop` dihapus dari
  `<video>`). Splash baru hilang bila DUA syarat terpenuhi: (a) video
  selesai (`ended`), DAN (b) data Beranda siap/gagal (`hideSplash()` dari
  jalur data). Implementasi: `hideSplash()` kini hanya menandai
  `dataReady` + memanggil `tryHideSplash()`; `onSplashVideoEnded()` menandai
  `videoDone`; `doHideSplash()` berisi logika sembunyi yang lama
  (termasuk `maybeShowInfoPopup()` + `checkForUpdate(false)`). Minimum
  tampil 8000ms bila video normal, 1600ms bila video gagal (fallback
  gambar statis — jangan tahan gambar diam 8 detik). Pengaman naik dari
  6 detik (app.js) / 8 detik (inline) menjadi **15 detik** di keduanya,
  memaksa sembunyi apa pun yang terjadi.
- **Poster popup (permintaan Bro 2026-12-01, gaya Sakunime):** popup
  pengumuman (`#info-popup`) dan popup pembaruan (`#update-popup`) kini
  memakai satu gambar poster di tengah kartu
  (`popup-poster-vharanime.webp`, 249 KB — judul raksasa "VHARANIME",
  label ANIME / MOVIE / DONGHUA, karakter avatar Hero), teks pengumuman /
  pembaruan tepat di bawah gambar. CSS baru `.popup-poster` (lebar penuh
  kartu, sudut 14px); `.popup-card` dibatasi `max-height: calc(100vh -
  40px)` + scroll supaya poster potret muat di layar pendek. Badge
  "IKLAN" di poster dibiarkan atas keputusan Bro; ".COM" sudah dihapus
  dari gambar (membingungkan user). `avatar-alt.webp` tetap ada di aset
  (tidak dipakai popup lagi).
- **Thumbnail:** fix `ensureDetail` dari 1.20-dev (thumbnail kosong =
  cache miss) sudah ada di dev dan TIDAK diubah — hanya diverifikasi
  masih ada (tes regresi di test-dev-7.js).
- **Versi:** 1.21-dev, code 27 (code 26 dilewati — sudah dipakai rilis
  1.16-prototype di paket rilis).
- **Tes:** `tests/test-dev-7.js` baru 19/19 (gating splash dua syarat,
  urutan video-dulu/data-dulu, video gagal 1600ms, failsafe 15 detik,
  markup video tanpa loop, poster di kedua popup, regresi ensureDetail);
  test-dev-1.js 27/27 + test-dev-2.js 25/25 + test-dev-3.js 26/26 +
  test-dev-4.js 11/11 + test-dev-5.js 13/13 + test-dev-6.js 13/13 tetap
  lolos (total dev 134/134). test-v1.5.js + test-v1.11.js disesuaikan ke
  gating baru (videoDone + shownAt -9000) dan ke poster; sisa gagal di
  file v1.* adalah asersi versi rilis lama (1.12-prototype/code 14) yang
  memang tidak berlaku di dev. Build: `./build.sh` →
  `VharAnime-Dev-1.21-dev-armeabi-v7a.apk` (1.251.446 B, SHA256
  `c2b461fd…6dfd6`, code 27); poster terverifikasi ada di dalam APK.
- **Cara tes di HP:** instal 1.21-dev menimpa 1.20-dev. (1) Buka app:
  video splash harus main sampai selesai (~8 detik) sebelum masuk
  Beranda, meski data sudah pulang cepat. (2) Popup pengumuman muncul
  setelah splash dengan gambar poster di atas teks. (3) Riwayat: tonton
  ulang episode yang thumbnail-nya pernah kosong — thumbnail harus
  pulih (fix 1.20-dev). Kalau video splash gagal (gambar statis),
  splash harus tetap hilang cepat (~1,6 detik).
