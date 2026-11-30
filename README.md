# VharAnime

All-in-one Android streaming app — Anoboy, Samehadaku, Oploverz, NimeGami,
AnimeKompi, Donghive — dalam satu aplikasi. WebView + antarmuka web bawaan
(`app.js`/`app.css`/`index.html`), data dari
[anime.api](https://github.com/21sysai/anime.api) (`/api/apps_v1/`).

Proyek hobi / non-komersial. Aplikasi gratis, tanpa iklan, tanpa biaya
langganan — masih prototipe, yang terpenting usable. Butuh API key gratis
dari `api.vharasc.dev` (daftar + verifikasi OTP di dalam app).

## Isi repo

- `app/` — versi rilis (`id.vharasc.anime`, saat ini **1.17-prototype**,
  versionCode 28). Semua update rilis bersifat force, tanpa kanal
  dev/beta.
- `app-dev/` — versi dev (`id.vharasc.anime.dev`, "VharAnime Dev", saat ini
  **1.21-dev**, versionCode 27). Eksperimen sebelum jadi rilis; cek
  force-update dimatikan, bisa terinstal berdampingan dengan versi rilis.

Masing-masing berisi: `app/` (source Android + aset web), `build.sh`,
`tests/` (tes headless Node — `node tests/test-v1.17.js` dsb.), dan
`README.md` dengan riwayat versi.

## Build

Tanpa Gradle — pipeline manual `aapt2 compile/link` → `javac` → `d8` →
`zipalign` → `apksigner` (Gradle tidak bisa jalan di VM ini karena sandbox
memblokir TCP loopback untuk proses Java). Butuh Android SDK + JDK 17.

```sh
cd app            # atau app-dev
export KEYSTORE_PASS='...'   # kata sandi keystore rilis
./build.sh
```

File keystore (`vharanime-release.keystore`) tidak ada di repo ini —
letakkan di samping `build.sh` sebelum build. APK hasil build juga tidak
di-commit.

## Aset biner (tidak ikut di repo)

Ikon launcher, avatar header, video splash (`hero-waking.mp4`), poster
popup (`popup-poster-vharanime.webp`) dan gambar pendukung lainnya adalah
file biner — tidak ikut ter-commit di repo ini. Untuk build lengkap:

- Ikon launcher bisa dibuat ulang dari avatar dengan
  `app/tools/generate_icons.py` (+ `generate_avatar_asset.py` untuk
  `avatar.png` di header).
- Aset biner lainnya diunggah manual ke jalurnya masing-masing di
  `app/src/main/assets/app/` (dan `app-dev/...` yang sama).
- Beberapa tes headless (`test-v1.3.js`, `test-v1.5.js`, `test-v1.17.js`)
  memeriksa keberadaan aset-aset itu — tes tersebut lolos penuh setelah
  aset diunggah.

## Rilis

APK rilis di-host di repo `anime.api` (`frontend/static/releases/`) dan
`app/version.json` di sana yang menjadi sumber versi untuk cek force-update
(`GET /api/v1/app/latest`) dan halaman `/app`. Alur rilis: upload APK dulu,
baru merge PR version.json.

APK juga tersedia di [Releases](../../releases) repo ini (diunggah manual
oleh maintainer — bukan hasil build otomatis).

## Lisensi

MIT — lihat [LICENSE](LICENSE).
