# Week 11 — Unit Testing, Integration Testing, dan Code Coverage

## Tujuan

Unit testing memeriksa satu fungsi atau komponen secara terisolasi, misalnya validasi input, guardrail, service, dan controller. Dependency eksternal seperti model Sequelize dan klien Gemini diganti dengan mock agar hasil test deterministik.

Integration testing mengirim request HTTP melalui Express `app` yang diekspor dari `app.js`, lalu memeriksa status HTTP dan struktur JSON antar-middleware, route, dan controller. Test menggunakan Supertest; test tidak memanggil `app.listen()` dan operasi database/Gemini diisolasi dengan mock.

Code coverage mengukur bagian source yang dieksekusi oleh test melalui provider V8. Laporan menampilkan Statements, Branches, Functions, dan Lines. Cakupan dibatasi secara eksplisit pada validator, controller, middleware, serta service yang menjadi fokus Week 11; angka coverage tidak dipakai sebagai pengganti pemeriksaan kualitas test.

## Daftar pengujian

### Unit tests

- `validateProduk`: normalisasi, field wajib, panjang maksimum, harga invalid, dan harga nol.
- `validateChat`: input kosong/non-string, batas 4.000 dan 4.001 karakter, serta hitungan karakter Unicode.
- `chatGuardrail`: pesan relevan, input kosong/non-string, batas panjang, prompt injection, topik di luar cakupan, sanitasi data, dan redaksi kredensial.
- `chatContextService`: pembentukan konteks, sanitasi data produk, harga invalid, produk kosong/terpotong, dan kegagalan database.
- `geminiService`: output aktual dari klien mock, validasi input, API key tidak tersedia, output kosong, error provider, dan redaksi log. Tidak ada request ke Google Gemini.
- `chatController`: alur sukses, sanitasi balasan, input invalid, penolakan guardrail, error service, output kosong, dan service/module yang tidak tersedia.
- `apiController`: status/list/detail produk, CRUD, validasi ID dan payload, resource tidak ditemukan, serta error database.

### Integration tests

- `GET /api/status`: metadata status berhasil.
- `GET /api/produk`: daftar berhasil dan error database.
- `GET /api/produk/:id`: produk ditemukan, ID invalid, dan produk tidak ditemukan.
- `POST /api/produk`: produk berhasil dibuat dan payload invalid.
- `PUT /api/produk/:id`: update berhasil, ID invalid, dan produk tidak ditemukan.
- `DELETE /api/produk/:id`: penghapusan berhasil, ID invalid, dan produk tidak ditemukan.
- `POST /api/chat`: respons berhasil, pesan kosong, tipe bukan string, batas 4.000/4.001 karakter, dan error service.
- Smoke tests merender beranda, ulasan jurnal, halaman CRUD produk, dan AI Assistant; juga memeriksa Logger Middleware dan `maxlength` Assistant.

Integration tests mengganti method model dan service dengan spy/mock sebelum request. Karena itu suite tidak mengubah database dan tidak menghubungi Gemini.

## Menjalankan test

```sh
npm install
npm run test:unit
npm run test:integration
npm run test:run
npm run test:coverage
```

`npm test` juga menjalankan seluruh test. Laporan HTML tersedia di `coverage/index.html`, dan laporan LCOV di `coverage/lcov.info`; direktori `coverage/` diabaikan Git.

## Hasil eksekusi

Dieksekusi pada 1 Desember 2026:

| Perintah | Hasil |
| --- | --- |
| `npm install` | Berhasil; npm melaporkan 2 advisori moderate pada dependency Sequelize/UUID yang ada. |
| `npm run test:unit` | Lulus: 7 file, 42 test. |
| `npm run test:integration` | Lulus: 1 file, 10 test. |
| `npm run test:run` | Lulus: 8 file, 52 test; tidak ada test yang dilewati. |
| `npm run test:coverage` | Lulus: 8 file, 52 test. |

Coverage dari `npm run test:coverage`:

| Metric | Hasil |
| --- | ---: |
| Statements | 86.40% |
| Branches | 71.17% |
| Functions | 88.33% |
| Lines | 88.66% |

## Screenshot hasil

Screenshot tidak dibuat oleh test runner dan tidak tersedia dalam repository. Ambil screenshot baru dari hasil eksekusi aktual dan simpan pada lokasi berikut:

- [ ] `tugas/images/unit-testing.png` — hasil `npm run test:unit`.
- [ ] `tugas/images/integration-testing.png` — hasil `npm run test:integration`.
- [ ] `tugas/images/code-coverage.png` — hasil `npm run test:coverage`, termasuk tabel coverage.

Jangan gunakan screenshot lama yang tidak mencerminkan hasil eksekusi di atas. Pembuatan screenshot perlu dilakukan manual oleh mahasiswa.
