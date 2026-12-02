# Week 12 — Security Hardening

- **Project:** Catatan Aksesibilitas Web (`PAW-Project-CatatanAksesibilitas`)

## Temuan audit dan perbaikan

| Temuan | Severity awal | Perbaikan |
| --- | --- | --- |
| Endpoint `POST`, `PUT`, dan `DELETE /api/produk` dapat diakses tanpa autentikasi. | High | Semua operasi tulis sekarang mewajibkan sesi admin dan token CSRF. Endpoint baca tetap publik. |
| Aplikasi belum mengirim Content Security Policy. | Medium | Helmet mengirim CSP yang membatasi script ke origin sendiri, mengizinkan style/font yang dipakai UI, dan melarang object/frame. |
| Harga produk belum dibatasi sesuai rentang dan presisi kolom database. | Hardening | Validator menerima nilai hingga `DECIMAL(12,2)` dan menolak nilai negatif, format eksponen, serta lebih dari dua angka desimal. |

Audit source juga memeriksa query database, output template, dan DOM: tidak ditemukan query SQL mentah pada alur yang diperiksa; output EJS menggunakan escaping `<%= %>` kecuali pemanggilan partial; field produk di DOM ditampilkan menggunakan `textContent`. Pengujian mencakup validasi ID SQL-like, escaping template, dan rendering teks, tanpa menjalankan payload berbahaya.

## Implementasi

- Login dan logout admin menggunakan username dari environment, bcrypt hash, dan regenerasi session setelah login.
- Operasi tambah, ubah, dan hapus produk serta halaman form admin dilindungi autentikasi.
- Request yang mengubah state memerlukan token CSRF dari session.
- Cookie session menggunakan `HttpOnly`, `SameSite=Lax`, waktu kedaluwarsa delapan jam, dan flag `Secure` saat `NODE_ENV=production`.
- Secret session wajib diisi melalui `SESSION_SECRET` dengan panjang minimal 32 karakter. Session disimpan sementara di memory proses; tidak ada perubahan skema atau data database.
- `.env.example` hanya berisi placeholder. Konfigurasikan `SESSION_SECRET`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD_HASH` di `.env` lokal. Cara membuat bcrypt hash dijelaskan di README.
- Test menggunakan kredensial dummy, mock model Sequelize, dan mock Gemini. Tidak ada test yang membutuhkan API key asli, menghubungi Gemini, menjalankan seeder, atau menulis ke database.

## Pengujian

Unit test mencakup middleware session/admin/CSRF, batas harga produk, normalisasi dan tipe input, serta escaping EJS.

Integration test melalui Express app dan Supertest mencakup:

- Header CSP dan atribut cookie session.
- Endpoint baca publik dan penolakan akses form/mutasi produk tanpa login.
- Penolakan request mutasi/chat tanpa token CSRF.
- Login gagal dengan pesan generik, login berhasil, rotasi session, dan logout.
- Validasi ID yang berisi pola SQL-like sebelum pemanggilan model.
- Escaping output halaman beranda dan penggunaan `textContent` pada produk.
- Regression suite Week 11: CRUD API, chat, halaman aplikasi, dan logger.

Jalankan semua pemeriksaan dari root repository:

```sh
npm install
npm run test:unit
npm run test:integration
npm run test:run
npm run test:coverage
```

## Hasil eksekusi

| Perintah | Hasil |
| --- | --- |
| `npm install` | Berhasil; 226 package diaudit. npm melaporkan 2 advisory moderate dan memberi peringatan bahwa postinstall `protobufjs` diblokir oleh konfigurasi izin script. |
| `npm run test:unit` | Lulus: 19 file, 97 test. |
| `npm run test:integration` | Lulus: 5 file, 28 test. |
| `npm run test:run` | Lulus: 24 file, 125 test; tidak ada test yang dilewati. |
| `npm run test:coverage` | Lulus: 24 file, 125 test. |

Coverage dari `npm run test:coverage`:

| Metric | Hasil |
| --- | ---: |
| Statements | 90.74% |
| Branches | 77.19% |
| Functions | 92.50% |
| Lines | 93.59% |

Coverage dibatasi secara eksplisit di `vitest.config.js` pada controller, middleware, route, service, dan utility yang relevan dengan testing aplikasi serta hardening ini. Laporan HTML dan LCOV dibuat di folder `coverage/`, yang diabaikan Git.

## Screenshot

Tidak ada screenshot Week 12 yang dibuat atau dimanipulasi. Ambil screenshot baru secara manual setelah memeriksa UI dan hasil lokal:

- `tugas/images/week12/admin-authentication.png` — login/logout admin tanpa menampilkan kredensial.
- `tugas/images/week12/security-tests.png` — hasil `npm run test:integration`.
- `tugas/images/week12/coverage.png` — hasil `npm run test:coverage`.

Screenshot lama Week 11 di `tugas/images/` bukan bukti hasil Week 12.
