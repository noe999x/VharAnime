# VharAnime — prototipe v1.19

Aplikasi Android streaming anime all-in-one (Anoboy, Samehadaku, Oploverz,
NimeGami, AnimeKompi, Donghive) di atas API `https://api.vharasc.dev` layer
`/api/apps_v1/` + auth `/api/v1/auth/*`. UI web statis (HTML/CSS/JS tanpa
framework) dibundel sebagai aset lokal, dibungkus WebView Java murni (tanpa
dependensi eksternal).

- Package: `id.vharasc.anime` — Nama app: VharAnime — versionCode 33, versionName `1.19-prototype`
  (APK: `VharAnime-1.19-prototype-armeabi-v7a.apk`, 1.288.310 byte,
  SHA256 `7a443ffb…30a8d1`, sertifikat sama dengan v1.0–v1.18 sehingga install menimpa)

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

## VharAnime 1.13 — promosi dev 1.16-dev ke rilis (2026-11-28)

- **Home baru (dari dev 1.13-dev):** header + footer Liquid Glass floating,
  hero "Terakhir Ditonton", carousel Riwayat (Prev/Next), Latest baris
  (thumbnail besar + chip metadata/platform), Movie kartu banner vignette,
  dropdown pemilih platform (ikon hamburger) untuk Latest + Movie.
- **Donghive masuk rilis (platform ke-6, dari dev 1.14–1.15-dev):**
  apps_v1 Donghive 9 endpoint lengkap; Jelajah semua tab tampil.
- **Latest Donghive dari /ongoing (dari dev 1.16-dev):** /latest Donghive
  berisi episode (slug episode -> detail gagal), jadi Beranda memakai
  /ongoing (judul seri). 4 platform lain tetap /latest.
- **Kartu Jelajah/Search gaya baris Latest** (dari dev 1.14-dev).
- **Tes:** suite rilis 429/429 (termasuk test-v1.13.js baru, 31 cek
  Donghive + identitas rilis). Build: `./build.sh` →
  `VharAnime-1.13-prototype-armeabi-v7a.apk`.

## VharAnime 1.14-prototype — badge status key + alasan error (2026-11-28)

- **Isi:** promosi dev 1.17-dev + 1.18-dev (Bro tes OK 23:11 WIB).
  (1) Badge status key efektif di halaman Akun + kartu info key:
  "Key aktif" / "Key nonaktif" / "Kedaluwarsa" / "Limit habis" —
  sebelumnya badge hanya baca `is_active`, jadi key 1008/1000 tetap
  tampil "Key aktif". (2) Notice "Sebagian sumber gagal dimuat" di
  Beranda + Cari menampilkan alasan error ("Penyebab: Request limit
  exceeded for this API key") + nama platform di-dedup (sempat
  "Donghive, Donghive" karena Beranda fetch Latest + Movie).
- **Tes:** suite rilis **457/457** (termasuk tests/test-v1.14.js baru
  28 cek). Build: `./build.sh` →
  `VharAnime-1.14-prototype-armeabi-v7a.apk`.

## VharAnime 1.15-prototype — baris metadata tambahan di halaman Detail (2026-11-29)

- **Isi:** promosi dev 1.19-dev (Bro tes OK 03:05 WIB, PR #54 sudah
  di-merge + live). Halaman Detail kini menampilkan baris metadata
  tambahan — Produser, Pemeran, Fansub, Sensor, Sinonim, Judul Inggris —
  di samping 8 kunci lama. Baris hanya tampil bila apps_v1 mengembalikan
  kuncinya. Backend PR #54: metadata detail Anoboy + AnimeKompi di
  apps_v1 (info Anoboy, field flat Kompi, durasi→duration, score→rating
  ★), Judul Jepang Anoboy (alt_title→alter_title), status Kompi
  dikapitalisasi, Fansub/Censor Kompi.
- **Tes:** suite rilis **476/476** (termasuk tests/test-v1.15.js baru
  19 cek: 13 metadata + 6 identitas rilis). Perbaikan tes v1.11: skenario
  checkForUpdate disesuaikan ke code 24 (server sama 24, baru 25).
  Build: `./build.sh` →
  `VharAnime-1.15-prototype-armeabi-v7a.apk` (1.034.274 B, SHA256
  `62a282c9…be3`, code 24).

## VharAnime 1.16-prototype — DEBUG: ensureDetail refetch saat thumbnail kosong (2026-11-30)

- **Status: BUILD DEBUG, BUKAN RILIS.** APK ini hanya untuk dites Bro di HP
  (timpa instalasi rilis 1.15). `version.json` TIDAK diubah dan TIDAK ada PR
  versi — sengaja, supaya tidak ada force-update ke pengguna dan Vercel
  tidak ikut deploy preview. Kalau tes lolos, 1.16 dirilis lewat jalur
  normal (upload APK dulu, baru PR version.json).
- **Latar:** 4 entri Riwayat Anoboy tersimpan dengan thumbnail '' sejak
  outage API 29–30 Nov. Tonton ulang tidak menyembuhkan (ralat Bro
  22:42 WIB), dua cara manual (force-close; buka Detail dulu) juga tidak
  (ralat 22:48 WIB). Backend terverifikasi sehat (parser live + normalizer
  apps_v1 + curl 3 URL proxy persis = thumbnail ada). Penyebab: short-circuit
  `ensureDetail` mengembalikan cache sesi begitu `episode_list` ada, tanpa
  mengecek thumbnail — entri '' dipakai ulang selamanya dalam satu sesi.
- **Perbaikan (promosi dari dev 1.20-dev, code 25):** `ensureDetail` kini
  mensyaratkan `cached.thumbnail` juga terisi; thumbnail kosong memicu
  fetch ulang /detail. Fetch gagal tetap memakai entri lama untuk nav dan
  percobaan berikutnya mengulang fetch sampai pulih. Tidak ada request
  tambahan bila thumbnail sudah ada.
- **Tes:** `node tests/test-v1.16.js` baru 19/19 (6 identitas rilis +
  13 ensureDetail/renderWatch); suite rilis penuh 495/495 (v1.1–v1.16).
  Build: `./build.sh` →
  `VharAnime-1.16-prototype-armeabi-v7a.apk` (1.034.274 B, SHA256
  `ce57f9fc…d95f9`, code 26).
- **Cara tes di HP:** instal menimpa rilis 1.15, buka Riwayat, ketuk salah
  satu episode yang thumbnail-nya kosong — thumbnail harus muncul tanpa
  force-close. Catatan: popup pengumuman update bisa muncul sekali setelah
  instal (deteksi ganti versi: last_seen 24 -> 26) — abaikan saja, itu
  teks pengumuman lama. Kalau thumbnail masih kosong, cek Pengaturan →
  Log Error: entri `api` HTTP 429/401 di jalur /detail membuktikan fetch
  di dalam app yang gagal.

## VharAnime 1.17-prototype — splash full 8 detik + poster popup (2026-12-01)

- **Status: RILIS + LIVE 2026-12-01 ~01:33 WIB** (PR #59 merged, live-verified: /api/v1/app/latest code 28 + SHA/ukuran cocok, /app/download 200, /app 200). Promosi dari Dev 1.21-dev (code 27) yang Bro tes oke 01:10 WIB.
- **Isi:** (1) splash full 8 detik — video avatar Hero main satu putaran
  penuh (`loop` dihapus); splash hilang hanya bila video `ended` DAN data
  Beranda siap/gagal; minimum 8000ms (1600ms bila video gagal); failsafe
  15 detik. (2) Poster popup gaya Sakunime di popup pengumuman +
  pembaruan — gambar `popup-poster-vharanime.webp` di tengah kartu, teks
  di bawah; `.popup-poster` + `.popup-card` max-height. Badge "IKLAN"
  dibiarkan (keputusan Bro); ".COM" dihapus dari gambar. (3) Fix
  `ensureDetail` dari 1.16-prototype (thumbnail kosong = cache miss).
- **Tes:** `tests/test-v1.17.js` baru 24/24 (identitas rilis + gating
  splash + poster + regresi ensureDetail); suite rilis 519/519.
  test-v1.5.js + test-v1.11.js disesuaikan (gating baru, poster, stub
  versi 'newer' 29 / 'same' 28). Build: `./build.sh` →
  `VharAnime-1.17-prototype-armeabi-v7a.apk` (1.288.310 B, SHA256
  `0373c774…9110`, code 28, paket id.vharasc.anime). Catatan build: 4 file
  sidecar JSON dari tool generate gambar sempat ikut masuk APK — sudah
  dihapus dari `app/src/main/assets/app/` dan APK di-build ulang bersih
  (0 file `media-generation*` di dalam APK).

## VharAnime 1.18-prototype — Turnstile via iframe hosted (2026-12-01)

- **Status: DIBANGUN 2026-12-01 ~17:46 WIB, MENUNGGU UPLOAD.** Promosi
  dari Dev 1.23-dev (code 30) yang Bro tes oke 17:44 WIB ("Aman bro, udah
  di tes dan gak ada masalah") setelah PR #62 di-merge (17:40 WIB) +
  halaman widget live. Urutan rilis: Bro upload APK ke
  `frontend/static/releases/` di repo anime.api via web UI dulu, baru PR
  version.json (code 31). JANGAN merge PR versi sebelum APK ter-upload
  (cek versi membandingkan SHA + ukuran).
- **Isi:** form Daftar memuat halaman widget Turnstile di
  `api.vharasc.dev/auth/turnstile-widget` lewat `<iframe>`; token sekali
  pakai diterima via postMessage hanya dari origin
  `https://api.vharasc.dev` (`onTurnstileMessage`) dan dikirim sebagai
  `turnstile_token` di `POST /auth/register`. Status di bawah iframe:
  "Memverifikasi anti-bot…" → "Verifikasi anti-bot selesai ✓". Token
  dibuang tiap render ulang form (iframe dimuat ulang = token baru).
  Kode widget langsung 1.22-dev sudah dihapus total (tidak bisa jalan di
  file://). Dengan rilis ini, daftar dari app kembali jalan walau
  `TURNSTILE_ENFORCE=true` sudah on sejak 16:55 WIB.
- **Tes:** `tests/test-v1.18.js` baru 26/26 (identitas rilis + iframe +
  postMessage + token di register + tanpa widget langsung + regresi
  splash/poster/ensureDetail + renderAccount tahan state.auth tanpa
  turnstile); suite rilis 545/545, suite dev 153/153. Asersi identitas
  di test-v1.3–v1.17 + stub test-v1.11.js di-bump (same 31 / newer 32
  '1.19-prototype', 'Kode versi: 31'). Build: `./build.sh` →
  `VharAnime-1.18-prototype-armeabi-v7a.apk` (1.288.310 B, SHA256
  `7111b229…ee83`, code 31, paket id.vharasc.anime); iframe + versi
  terverifikasi di dalam APK, 0 file `media-generation*`.
- **Perbaikan sampingan (ditemukan saat bump tes):** `renderAccount`,
  `onTurnstileMessage`, `syncTurnstileStatus`, `getTurnstileToken`
  sekarang tahan bila `state.auth.turnstile` tidak ada (tes lama v1.2 /
  v1.10 mengganti `state.auth` dengan literal tanpa field itu — crash
  sebelum perbaikan). Perbaikan yang sama diterapkan ke Dev 1.23-dev
  agar dev/rilis tetap sejalan.

## Rilis berikutnya — TERTUNDA (isi: perbaikan 1.16 + splash full 8 detik + poster popup)

Keputusan Bro 2026-11-30 ~23:47 WIB: 1.16-prototype TIDAK dirilis sendiri;
isinya dilipat ke rilis berikutnya yang ada perubahan nyata buat pengguna.
Nomor versi diputuskan saat rilis (kemungkinan 1.17, code 28 — code 27
sudah dipakai Dev 1.21-dev di paket dev; beda paket, tapi sengaja
dilewati supaya tidak membingungkan).

**Status 2026-12-01 ~01:06 WIB: ketiga isi di bawah SUDAH diimplementasikan
di Dev 1.21-dev (code 27) atas permintaan Bro — menunggu tes Bro di HP,
baru dipromosikan ke rilis.**

- **ensureDetail refetch saat thumbnail kosong (dari 1.16-prototype, code 26):**
  sudah dibangun + dites (suite 495/495); tinggal port ulang ke nomor
  versi rilis yang baru.
- **Splash: video avatar Hero play sampai selesai (permintaan Bro
  2026-12-01 00:45 WIB, disimpan untuk rilis ini).** Sekarang video
  `hero-waking.mp4` (8 detik, `loop`) ke-skip: begitu data Beranda selesai
  dimuat, `hideSplash()` langsung jalan (minimum tampil cuma 1600ms di
  app.js:2334) — apalagi sejak API cepat (Singapore + PR #57), data pulang
  dalam hitungan ms, jadi video baru main ~1,6 detik. Bro mau animasi
  loading ini sengaja dimainkan sampai selesai karena kelihatan lebih bagus.
  - **Implementasi yang direncanakan:** splash hilang hanya bila DUA
    syarat terpenuhi: (a) video sudah main satu putaran penuh (~8 detik —
    hapus `loop` dan tunggu event `ended`, atau gate `elapsed >= 8000`),
    DAN (b) data Beranda sudah siap atau gagal. Pengaman 8000ms di
    index.html tetap. Kalau video gagal dimuat (fallback gambar statis
    `splashVideoFallback()`), tetap pakai minimum singkat 1,6 detik —
    jangan tahan gambar statis 8 detik.
  - **Konsekuensi yang disetujui Bro:** masuk app jadi ~8 detik setiap
    buka dari kondisi dingin (sengaja). Popup pengumuman tetap muncul
    setelah splash hilang, seperti sekarang.
  - **Tes yang perlu ditambah:** `tests/test-v1.17.js` (atau nomor yang
    dipakai): splash TIDAK hilang sebelum ~8 detik meski data Beranda
    sudah pulang dalam ms; splash hilang setelah video selesai + data
    siap; video gagal → splash hilang ~1,6 detik; pengaman 8000ms tetap
    jalan bila `app.js` gagal dimuat.
- **Poster popup pembaruan + pengumuman (permintaan Bro 2026-12-01
  00:53 WIB, gaya Sakunime):** satu gambar di tengah layar, teks
  pengumuman/pembaruan tepat di bawah gambar. Aset sudah dibuat:
  `app/src/main/assets/app/popup-poster-vharanime.webp` (230 KB) —
  background cokelat-merah gelap, judul raksasa merah "VHARANIME",
  label kecil ANIME / MOVIE / DONGHUA, karakter avatar Hero (rambut
  perak, pita merah, mata merah) di tengah. **Keputusan Bro 2026-12-01
  00:57 WIB: badge "IKLAN" pojok kiri atas DIBIARKAN (tidak masalah);
  ".COM" kanan bawah HARUS dihapus (membingungkan user, dikira ada situs
  lain vharanime.com) — SUDAH diperbaiki, file saat ini sudah tanpa
  ".COM", badge "IKLAN" tetap ada.
