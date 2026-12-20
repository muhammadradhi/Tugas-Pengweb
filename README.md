# Warung UMKM — Tugas 12 (Testing + Optimisasi Performa)

Aplikasi frontend panel manajemen **Warung UMKM** yang terdiri dari Landing Page, Login, Register, dan Dashboard pengelolaan warung. Tugas 12 berfokus pada penambahan unit testing dengan Vitest serta optimisasi performa berbasis audit Chrome Lighthouse.

## Teknologi

- HTML5, CSS3, JavaScript (vanilla + jQuery 3.7.1)
- jQuery AJAX ke DummyJSON API
- Font Awesome 6.4.0 & Google Fonts (Plus Jakarta Sans)
- **Vitest 5.1.2** untuk unit testing
- **Lighthouse 13.9.1** + Chromium (Playwright) untuk audit performa
- `http-server` untuk menjalankan aplikasi secara lokal
- Pillow (Python) untuk konversi gambar PNG ke WebP

## Struktur Utama

```text
web/
├── assets/
│   ├── momo masak.png          # gambar asli (848 KB)
│   ├── momo-masak-160.webp     # avatar (5.7 KB)
│   ├── momo-masak-420.webp     # responsif promo (23.6 KB)
│   └── momo-masak-700.webp     # promo/fallback resolusi penuh (48.5 KB)
├── js/
│   └── utils.js                # fungsi murni yang diuji
├── tests/
│   └── utils.test.js           # 13 test case Vitest
├── docs/
│   ├── screenshot/             # dokumentasi lama
│   └── screenshots/            # screenshot Tugas 12
├── LandingPage.html / .css
├── LoginPage.html / .css
├── RegisterPage.html / .css
├── Dashboard.html / .css
├── package.json
└── README.md
```

## Cara Menjalankan Aplikasi

```bash
cd web
npm install
npm run dev
# buka http://localhost:4173/LandingPage.html
```

Halaman lain: `LoginPage.html`, `RegisterPage.html`, `Dashboard.html`.

## Cara Menjalankan Unit Testing

```bash
cd web
npm test
```

Hasil akhir: **1 test file lulus, 13 test case lulus (13 passed)**.

## Fungsi yang Diuji dan Kontraknya

Fungsi murni diambil dari logika yang sebelumnya tertanam di halaman, lalu diekstrak ke `js/utils.js` dan dipakai kembali oleh halaman aslinya (`Dashboard.html` dan `RegisterPage.html`).

### 1. `formatRupiah(number)`

Dipakai untuk menampilkan harga menu, total pesanan, dan pendapatan pada Dashboard.

- **Perilaku yang diharapkan:** angka finite diformat menjadi string `Rp` dengan pemisah ribuan locale `id-ID`; angka berbentuk string numerik tetap diterima; nilai `0` menjadi `Rp 0`; input tidak valid (`NaN`, `undefined`, objek, teks non-numerik) menghasilkan `Rp 0`.
- **Perilaku yang tidak boleh terjadi:** mengembalikan `Rp NaN`, `undefined`, atau melempar error untuk input tidak valid.

### 2. `calculateStrength(password)`

Dipakai oleh password strength meter pada halaman Register.

- **Perilaku yang diharapkan:** menghitung skor kekuatan kata sandi 0–4 berdasarkan panjang ≥ 8, panjang ≥ 12, kombinasi huruf besar-kecil, angka, dan simbol; hasil dibatasi maksimal 4; input bukan string menghasilkan 0.
- **Perilaku yang tidak boleh terjadi:** skor di luar rentang 0–4, atau error saat menerima input tidak valid.

### 3. `calculateOrderTotal(items)`

Dipakai oleh `createOrder()` pada Dashboard untuk menghitung total pesanan.

- **Perilaku yang diharapkan:** menjumlahkan `price × quantity` tiap item; `quantity` yang tidak diisi dianggap 1; daftar kosong, bukan array, atau item dengan harga tidak valid menghasilkan 0 atau diabaikan.
- **Perilaku yang tidak boleh terjadi:** total bernilai `NaN`, atau error ketika daftar item kosong/tidak valid.

## Ringkasan Test Case

Semua test mengikuti pola **Arrange – Act – Assert** dan menguji implementasi asli di `js/utils.js`.

| Fungsi | Jumlah | Cakupan |
|---|---|---|
| `formatRupiah` | 4 | happy path angka bulat, nol, angka jutaan + string numerik, edge case input tidak valid |
| `calculateStrength` | 5 | kosong, huruf kecil 8 karakter, kombinasi lengkap, batas maksimal 4, edge case bukan string |
| `calculateOrderTotal` | 4 | satu item, beberapa item, kuantitas default, edge case kosong/tidak valid |
| **Total** | **13** | **13 passed** |

## Optimisasi Performa yang Diterapkan

1. **Optimisasi gambar lokal (PNG → WebP responsif).** `assets/momo masak.png` berukuran 848 KB (700×700) dikonversi menjadi `momo-masak-160.webp` (5.7 KB), `momo-masak-420.webp` (23.6 KB), dan `momo-masak-700.webp` (48.5 KB). Halaman Register memakai `<picture>` dengan `srcset`/`sizes`, sedangkan avatar dan fallback Dashboard/Login memakai versi WebP yang sesuai. Atribut `width`/`height` ditambahkan untuk menjaga rasio dan mengurangi layout shift.
2. **Lazy loading & async decoding gambar katalog.** Semua thumbnail produk di Dashboard kini memakai `loading="lazy"`, `decoding="async"`, `width`/`height`, dan fallback WebP, sehingga gambar di bawah viewport tidak diunduh bersamaan saat halaman pertama dibuka.
3. **Menunda jQuery agar tidak render-blocking.** Script jQuery (dan `js/utils.js`) diubah menjadi `defer` pada seluruh halaman, dan handler `$(document).ready(...)` diganti menjadi listener `DOMContentLoaded` yang tetap berjalan setelah jQuery selesai dimuat. Preconnect ditambahkan untuk domain API/CDN, favicon inline untuk menghilangkan 404, serta meta description pada semua halaman.

## Perbandingan Hasil Lighthouse

**Kondisi pengujian:** Lighthouse 13.9.1 CLI, Chromium headless (Playwright build 1243 / HeadlessChrome 153), emulasi mobile bawaan Lighthouse (412×823, DPR 1.75), throttling `simulate`, aplikasi dilayani `http-server` di `http://localhost:4173`. Audit sebelum dan sesudah dijalankan pada halaman dan kondisi yang sama.

### Halaman utama: `Dashboard.html`

| Metrik | Sebelum | Sesudah | Perubahan |
|---|---|---|---|
| Performance | 96 | 98 | +2 |
| Accessibility | 97 | 97 | 0 |
| Best Practices | 96 | 100 | +4 |
| SEO | 90 | 100 | +10 |

Metrik performa pendukung: FCP 2.2 s → 1.9 s, LCP 2.2 s → 1.9 s, TBT 20 ms → 10 ms, CLS 0.008 → 0.008.

### Halaman `RegisterPage.html` (bukti dampak optimisasi gambar)

| Metrik | Sebelum | Sesudah | Perubahan |
|---|---|---|---|
| Performance | 77 | 99 | +22 |
| Accessibility | 96 | 96 | 0 |
| Best Practices | 96 | 100 | +4 |
| SEO | 91 | 100 | +9 |

Metrik pendukung: FCP 1.9 s → 1.6 s, LCP 6.1 s → 1.7 s, TBT 20 ms → 0 ms.

> Catatan: skor dapat bervariasi sedikit antar-run karena kondisi jaringan. Angka di atas merupakan hasil pengukuran aktual yang tersimpan pada laporan tersebut.

## Referensi Screenshot

Seluruh screenshot asli tersimpan di `docs/screenshots/`:

1. `01-unit-test.png` — hasil `npm test` (13 passed).
2. `02-lighthouse-before.png` — Lighthouse Dashboard sebelum optimisasi.
3. `03-lighthouse-after.png` — Lighthouse Dashboard sesudah optimisasi.
4. `04-desktop.png` — tampilan Dashboard desktop (1440×900).
5. `05-mobile.png` — tampilan Dashboard mobile (viewport 390×844, DPR 2).
6. `06-lighthouse-register-before.png` — Lighthouse Register sebelum optimisasi (pendukung).
7. `07-lighthouse-register-after.png` — Lighthouse Register sesudah optimisasi (pendukung).
