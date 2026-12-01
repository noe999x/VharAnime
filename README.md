# VharAnime

[![Rilis Terbaru](https://img.shields.io/github/v/release/noe999x/VharAnime)](https://github.com/noe999x/VharAnime/releases)
[![Lisensi](https://img.shields.io/github/license/noe999x/VharAnime)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Android-3DDC84)](https://www.android.com/)
[![Bahasa Utama](https://img.shields.io/github/languages/top/noe999x/VharAnime)](https://github.com/noe999x/VharAnime)
[![Komit Terakhir](https://img.shields.io/github/last-commit/noe999x/VharAnime)](https://github.com/noe999x/VharAnime/commits/main)

Aplikasi Android streaming anime all-in-one — Anoboy, Samehadaku, Oploverz, NimeGami, AnimeKompi, dan Donghive dalam satu aplikasi. Nonton anime, donghua, dan movie subtitle Indonesia, dengan data dari [api.vharasc.dev](https://api.vharasc.dev).

VharAnime adalah proyek hobi non-komersial: gratis, tanpa iklan, tanpa biaya langganan. Aplikasi masih prototipe — yang terpenting bisa dipakai. Untuk memakai aplikasi ini, kamu butuh API key gratis dari api.vharasc.dev (daftar dan verifikasi OTP langsung di dalam app).

Kode sumber aplikasi ini terbuka — silakan periksa sendiri sebelum menginstal. APK di Releases dibangun dari kode sumber di repo ini.

## Memulai

Yang Dibutuhkan

- Perangkat Android.
- Koneksi internet.
- API key gratis dari [api.vharasc.dev](https://api.vharasc.dev).

Cara Instal

1. Buka halaman [Releases](../../releases).
2. Unduh APK terbaru.
3. Instal APK di perangkat Android kamu.
4. Buka VharAnime.
5. Daftar atau masuk untuk mendapatkan API key.
6. Selesaikan proses verifikasi OTP.
7. Mulai jelajahi anime favoritmu!

API Key

VharAnime membutuhkan API key pribadi untuk terhubung ke API VharaSC.

API key gratis dan bisa didapatkan lewat aplikasi atau [api.vharasc.dev](https://api.vharasc.dev).

Jaga kerahasiaan API key kamu dan jangan dibagikan ke publik.

## Fitur

- Streaming multi-sumber — Mengakses berbagai sumber anime dalam satu aplikasi.
- Anime & Donghua — Menjelajahi anime, donghua, dan movie.
- Subtitle Indonesia — Konten dengan subtitle Indonesia dari sumber yang tersedia.
- Pencarian & Penemuan — Mencari dan menemukan judul anime.
- Riwayat Tontonan — Melanjutkan tontonan sebelumnya (jika tersedia).
- Autentikasi API Key — Autentikasi menggunakan API key pribadi.
- Antarmuka Ringan — Antarmuka berbasis WebView.
- Gratis & Kode Sumber Terbuka — Gratis digunakan dan kode sumber tersedia secara terbuka.

## Preview

![Beranda VharAnime](docs/preview-home.png)

## Struktur Repo

```
VharAnime/
├── app/                  # Versi rilis — 1.17-prototype (id.vharasc.anime)
│   ├── app/
│   │   └── src/main/
│   │       ├── AndroidManifest.xml
│   │       ├── assets/app/   # Antarmuka web: index.html, app.js, app.css
│   │       ├── java/         # MainActivity (WebView)
│   │       └── res/          # Layout, tema, ikon launcher
│   ├── build.sh          # Build manual (tanpa Gradle)
│   ├── tests/            # Tes headless Node
│   └── README.md         # Riwayat versi rilis
├── app-dev/              # Versi dev — 1.21-dev (id.vharasc.anime.dev)
│   └── ...               # Struktur sama seperti app/
├── LICENSE
└── README.md
```

## Rilis

Unduh APK terbaru di [Releases](../../releases). Semua pembaruan bersifat wajib: saat versi baru tersedia, aplikasi akan meminta kamu memperbarui sebelum bisa dipakai.

## Kontribusi

Kontribusi dipersilakan — lewat Issues maupun Pull Request.

Kamu juga boleh membuat aplikasi dengan brand sendiri memakai API dari [api.vharasc.dev](https://api.vharasc.dev), asalkan dalam batas normal dan non-komersial: pakai API key gratis sendiri, patuhi batas pemakaian yang tertera di api.vharasc.dev, dan jangan dipakai untuk keperluan komersial.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
