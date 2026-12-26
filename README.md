# Prisma Slide

Game puzzle geser blok: keluarkan semua blok lewat pintu sewarna. Canvas + TypeScript tanpa library runtime, dibungkus Capacitor untuk Android.

## Menjalankan

```bash
npm install
npm start      # build lalu buka http://localhost:8080
npm test       # pastikan 50 level dan generator bisa diselesaikan
```

## Mendapatkan APK (GitHub Actions)

Push ke `main`, lalu buka **Actions → Build Android APK**.

- Tanpa secrets: artifact `prisma-slide-debug-apk` (untuk coba-coba).
- Dengan secrets keystore: artifact `prisma-slide-release` berisi APK dan AAB bertanda tangan.

Secrets ada di **Settings → Secrets and variables → Actions**: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. Jangan pernah mengunggah file keystore ke repo.

## Firebase (analitik dan crash)

1. Buat project di console.firebase.google.com, tambahkan aplikasi Android `com.putdev.prismaslide`.
2. Unduh `google-services.json`, salin seluruh isinya ke secret `GOOGLE_SERVICES_JSON`.
3. Jalankan ulang workflow. Data hanya dikirim bila pemain mengizinkan.

Tanpa secret ini, game tetap jalan dan laporan error tersimpan di perangkat (Pengaturan → Laporan error).

## Pembelian uang asli (disembunyikan)

`src/data/iap.ts`: buat produk `remove_ads` dan `starter_pack` di Play Console, pasang plugin Play Billing pada interface `Billing`, lalu `IAP.enabled = true`. Implementasi billing **belum** ada.

## GitHub Pages

Di **Settings → Pages → Source**, pilih **GitHub Actions**. Workflow `pages.yml` men-deploy setiap push ke `main`.

## Versi 3: fitur online

| Bagian | Lokasi |
|---|---|
| Admin panel | `public/admin/index.html` (terbit di `<alamat Pages>/admin/`) |
| Aturan keamanan database | `firebase/firestore.rules` |
| Notifikasi & hadiah otomatis | `.github/workflows/cloud.yml`, `tools/cloud-jobs.mjs` |
| Secrets | `GOOGLE_SERVICES_JSON` (mengaktifkan fitur online), `FIREBASE_SERVICE_ACCOUNT` |

Aktifkan Authentication (Anonymous, Email/Password) dan Firestore, lalu buat dokumen `admins/<UID>`.
ID iklan bisa diubah dari admin panel.

## Mengganti ID AdMob

Semua ada di `src/config.ts`:

| Field | Isi |
|---|---|
| `ADS.appId` | App ID (format `ca-app-pub-xxx~yyy`) |
| `OWN_UNITS.banner / interstitial / rewarded` | Ad unit ID milik Anda (format `ca-app-pub-xxx/yyy`) |
| `TEST_MODE` | `false` hanya untuk build rilis, setelah ketiga ID terisi |
| `ADS.webMockAds` | `false` sebelum web dipublikasikan |

Jangan pernah mengeklik iklan asli milik sendiri; akun AdMob bisa diblokir.

AdMob hanya berlaku di aplikasi native. Versi web memakai iklan tiruan; untuk iklan web sungguhan, buat provider baru di `src/ads/` (misalnya Google H5 Games Ads) yang memenuhi interface `AdProvider`.

## Sebelum terbit di Play Store

- [ ] Isi `APP.contactEmail` di `src/config.ts` (dipakai kebijakan privasi).
- [ ] Aktifkan GitHub Pages; URL kebijakan privasi: `https://<user>.github.io/<repo>/privacy.html`.
- [ ] Daftar AdMob, ganti ID test, `testMode = false`, buat form consent (Privacy & messaging).
- [ ] Pasang secrets keystore, unggah AAB.
- [ ] Isi Data safety (iklan, analitik, crash), rating konten, screenshot.
- [ ] Akun personal baru: closed test 12 penguji selama 14 hari.

## Struktur

```
src/
  config.ts       ID iklan, harga, aturan
  core/           logika murni: papan, pemecah, generator
  game/           sesi permainan, renderer canvas, input & animasi
  data/           save (localStorage), koin, achievement, level
  ads/            AdManager + provider AdMob / web
  screens/  ui/   layar dan komponen
  audio.ts  i18n.ts
public/           HTML, CSS, ikon, data/levels.json
tools/            build, server, tes, pembuat level, patch Android
android-res/      ikon launcher
```

## Aturan permainan

- **Petualangan**: level tanpa batas, ada timer. Papan membesar sampai 8×11.
- **Klasik**: tanpa timer, dibatasi jumlah langkah. **Harian**: satu papan per tanggal.
- Rintangan (level kemunculan): panah 4, es 5, tembok 7, kunci 8, dua lapis 12, pintu buka-tutup 17, rantai 23, bom 30.
- Geseran selalu bisa dibalik, jadi papan tidak pernah buntu permanen (kecuali bom meledak).

## Level

`public/data/levels.json` memuat level 1–50 (1–5 tutorial buatan tangan). Level 51 dan seterusnya dibuat di perangkat dari nomor levelnya, sehingga sama untuk semua pemain. Kurva kesulitan ada di `src/core/difficulty.ts`. `npm run levels` menimpa file JSON.

## Keterbatasan

Koin, progres, kode cadangan, dan batas iklan harian bisa dimanipulasi pemain karena tidak ada server. Belum ada cadangan cloud.

## Versi 4
- 18 skin balok dan 12 efek pecahan (Toko > Skin / Efek).
- Event "Koin 2x" (admin > Event > Jenis), tombol bagikan, undang teman.
- Update satu file: upload `update.zip` ke root repo, workflow "Apply update" membongkar lalu build.
- Setelah update ke versi 4, publish ulang `firebase/firestore.rules`.

## Versi 5
- 20 tema bergambar untuk mode Petualangan, ganti tiap 20 level (`src/game/themes.ts`).
- Pengaturan > Animasi latar. Aturan database tidak berubah.

## Versi 6
- Gameplay jauh lebih ringan: papan dan balok digambar sekali lalu dipakai ulang, animasi latar diperlambat saat main.
- Tampilan main baru: bar waktu dengan batas bintang, sisa balok, dan tombol booster berlabel.
- Studio Musik (Pengaturan atau Toko > Spesial), dibuka 10.000 koin: 5 lagu, 4 paket suara, dan lagu dari HP (disimpan hanya di HP).

## Versi 7
- Iklan selingan dan berhadiah lewat Start.io (App ID 211581338). Jaringan bisa dipindah ke AdMob dari panel admin, tab Iklan.
- "Mode uji" di panel admin berlaku untuk keduanya. Matikan hanya untuk pemain asli, dan jangan klik iklan sendiri.

## Versi 7.2

16 bentuk papan (level 6 ke atas), pintu buka-tutup, balok tersedot ke pintu, balik langkah, koin combo, dan peti bintang.
