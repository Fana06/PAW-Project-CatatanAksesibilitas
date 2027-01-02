# Week 15 — Pengujian Menyeluruh, Monitoring Performa, dan Refactoring Aplikasi

- **Kelas:** A
- **Project:** Catatan Aksesibilitas Web (`PAW-Project-CatatanAksesibilitas` / A11yLab)
- **Repository:** https://github.com/Fana06/PAW-Project-CatatanAksesibilitas

---

## 1. Identitas Project dan Deskripsi Aplikasi

**Catatan Aksesibilitas Web (A11yLab)** adalah aplikasi web edukasi dan demonstrasi proyek mata kuliah Pengembangan Aplikasi Web (PAW) yang membahas penerapan prinsip **Web Accessibility (WCAG & POUR)** berdasarkan artikel ilmiah Daniel Dang (*"Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles"*, CITRENZ 2023), dilengkapi katalog produk PostgreSQL, **AI Accessibility Assistant** berbasis Google Gemini, keamanan sesi/CSRF/CSP, serta integrasi **Telegram Bot**.

- **Fungsi Utama:**
  - Halaman publik informasi aksesibilitas web & prinsip POUR (`/`), ulasan jurnal (`/ulasan`), katalog & pencarian produk (`/produk`), dan AI Accessibility Assistant (`/assistant`).
  - REST API produk (`/api/produk*`), autentikasi admin + CSRF (`/admin/login`, `/admin/logout`), notifikasi & command Telegram (`CA-Bot`), serta monitoring performa (`/health`, `/ready`, `/api/metrics`, `X-Request-Id`).
- **Teknologi:** Node.js, Express 4 (CommonJS), EJS, PostgreSQL (`a11ylab_db`), Sequelize ORM, Google Gemini API (`@google/genai`), Telegram Bot API (`fetch`), `helmet`, `express-session`, `bcryptjs`, Vitest, Supertest, dan `@vitest/coverage-v8`.

> Tampilan halaman utama & fitur aplikasi:
> ![Beranda Catatan Aksesibilitas Web](./images/readme/01-beranda.png)
> ![AI Accessibility Assistant](./images/readme/06-ai-assistant.png)

---

## 2. Hasil Review Kode Bersama Asisten

Kondisi awal aplikasi sebelum Week 15 sudah berjalan baik (lulus 30 file / 154 test Vitest setelah revisi struktur `index.js`, `utils/`, dan `jurnalModel`). Namun, hasil review kode mengidentifikasi beberapa area perbaikan:

1. **Duplikasi Penanganan Error & Lookup di `controllers/apiController.js`:**
   - Fungsi `detailProduk`, `ubahProduk`, dan `hapusProduk` mengulang blok pemeriksaan `result.status === "invalid_id"` (400) dan `result.status === "not_found"` (404) yang identik.
   - Fungsi `tambahProduk` dan `ubahProduk` mengulang format respons `validation_error` (400) + logging validasi, serta belum memiliki dokumentasi JSDoc pada setiap handler.
2. **Fungsi Monolitik Panjang di `services/telegramService.js` & `services/geminiService.js`:**
   - `processCommand()` di `services/telegramService.js` memiliki panjang >110 baris dengan rangkaian `if` bertingkat serta duplikasi pemformatan baris produk di `/produk` dan `/cari`.
   - `generateReply()` di `services/geminiService.js` menggabungkan validasi parameter, inisialisasi client, simulasi `429`, loop fallback model, dan pemetaan error dalam satu fungsi panjang (>130 baris).
3. **Observabilitas Performa Belum Lengkap (`middlewares/logger.js` & Endpoint Monitoring):**
   - Belum ada header pelacak `X-Request-Id` dan log terstruktur JSON Lines untuk analisis metrik.
   - Belum tersedia endpoint `GET /health`, `GET /ready`, serta `GET /api/metrics` untuk memantau `p50`, `p95`, `p99`, jumlah error `5xx`, dan penggunaan memori proses.

---

## 3. Implementasi Refactoring (Minimal 2 Sesi)

### Refactoring Pertama — Pembersihan Duplikasi & JSDoc pada `controllers/apiController.js` (`788767a`)

- **Masalah:** Tiga handler CRUD mengulang pengecekan `invalid_id`/`not_found` dan dua handler mengulang respons `validation_error`, sehingga fungsi controller lebih panjang dari yang diperlukan.
- **Alasan Perubahan:** Menerapkan prinsip DRY agar kontrak HTTP error (`400`/`404`) seragam dan perubahan format error cukup dilakukan di satu tempat.
- **Ringkasan Kode Sebelum & Sesudah:**

```js
// Sebelum (diulang di detailProduk, ubahProduk, dan hapusProduk)
if (result.status === "invalid_id") {
  return res.status(400).json({ sukses: false, pesan: "ID harus berupa angka positif." });
}
if (result.status === "not_found") {
  return res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });
}

// Sesudah (helper tunggal sendLookupErrorIfAny & sendValidationError)
const result = await produkService.updateProduk(req.params.id, req.body);
if (sendLookupErrorIfAny(res, result)) return res;
if (result.status === "validation_error") {
  return sendValidationError(res, `PUT /api/produk/${result.id}`, result);
}
```

### Refactoring Kedua — Pemecahan Handler `services/telegramService.js` & `services/geminiService.js` (`f5c18ef`)

- **Masalah:** `processCommand()` (>110 baris) di `telegramService.js` dan `generateReply()` (>130 baris) di `geminiService.js` menangani banyak tanggung jawab sekaligus dengan alur bercabang panjang.
- **Alasan Perubahan:** Memecah fungsi panjang menjadi fungsi kecil bertanggung jawab tunggal (*single-purpose*) beserta *command lookup table* (`ADMIN_COMMAND_HANDLERS`) sehingga alur lebih mudah dibaca, diuji, dan dipelihara tanpa mengubah perilaku eksternal.
- **Ringkasan Kode Sebelum & Sesudah:**

```js
// Sesudah di services/telegramService.js
const ADMIN_COMMAND_HANDLERS = {
  "/produk": () => handleProdukCommand(),
  "/detail": (args) => handleDetailCommand(args),
  "/cari": (args) => handleCariCommand(args),
  "/status": () => handleStatusCommand(),
  "/hapus": (args) => handleHapusCommand(args)
};

// Sesudah di services/geminiService.js
validateGenerateParams(message, systemInstruction);
const client = loadGeminiClientOrThrow();
simulateQuotaErrorIfEnabled(startedAt);
```

---

## 4. Hasil Pengujian Ulang Setelah Refactoring

Setelah dua sesi refactoring dan penambahan fitur monitoring (`aab353e`), dilakukan pengujian ulang:

1. **Unit & Integration Test Terkait Refactoring & Monitoring:**
   - `apiController`, `produk`: **4 file, 26 test lulus** (`0` gagal).
   - `telegramService`, `geminiService`, `chat`: **5 file, 31 test lulus** (`0` gagal).
   - `logger`, `metricsService`, `monitoring`, `status`, `api`: **5 file, 20 test lulus** (`0` gagal).
2. **End-to-End Testing Live (`scripts/e2eTest.js` -> `7284938`) terhadap Server Express + PostgreSQL (`http://localhost:3016`):**
   - **9/9 skenario lulus** (`0` error tak terduga), mencakup skenario berhasil (monitoring `/health`, `/ready`, halaman publik, login admin valid, CRUD `POST -> GET -> PUT -> DELETE` produk di PostgreSQL, logout) dan skenario gagal/penolakan (mutasi tanpa login `401`, login salah `401`, chat kosong `400`, chat *off-topic* guardrail, mutasi tanpa CSRF `403`, validasi produk invalid `400`).

---

## 5. End-to-End Testing & Tautan Video

- **Script Otomatis:** `scripts/e2eTest.js` (`npm run test:e2e`) memverifikasi alur end-to-end dengan cookie jar sesi, token CSRF nyata, validasi `X-Request-Id`, penolakan input/akses, dan CRUD database PostgreSQL.
- **Tautan Video Screen Recording E2E Testing:**
  - **Link Video (Google Drive):** https://drive.google.com/file/d/1Ji5vhtlPZzXOZ9sy6yaXE82jeqO3fTtI/view?usp=sharing
  - **Durasi:** `00:43`
  - **Rangkaian Skenario di Video:** `[00:00]` Monitoring `/health`, `/ready`, Beranda & Status API → `[00:09]` Ulasan Jurnal (`/ulasan`) → `[00:12]` Skenario gagal akses admin & login salah (`401`) → `[00:16]` Login admin, uji validasi produk, CRUD PostgreSQL (`201/200`), & logout → `[00:30]` AI Assistant (validasi kosong, guardrail off-topic, & jawaban Gemini live) → `[00:40]` Ringkasan `/api/metrics`.

---

## 6. Performance Monitoring & Hasil Load Testing

### Mekanisme Monitoring yang Ditambahkan
- **`X-Request-Id` & Request JSON Logging (`middlewares/logger.js`):** Setiap request memperoleh ID unik (`req-<hex>`) di response header `X-Request-Id`, dicatat ke `logs/requests.log`, dan ditulis sebagai JSON terstruktur di `logs/requests.jsonl` (tanpa mencatat password/API key/token).
- **`services/metricsService.js` & `controllers/monitoringController.js`:**
  - `GET /health` — status hidup proses aplikasi + `X-Request-Id` + `uptimeSeconds`.
  - `GET /ready` — verifikasi kesiapan koneksi PostgreSQL (`sequelize.authenticate()`) serta status konfigurasi Gemini & Telegram (`200` / `503`).
  - `GET /api/metrics` — ringkasan `totalRequests`, distribusi status HTTP (`2xx`, `3xx`, `4xx`, `5xx`), `error5xx`, latensi `p50`/`p95`/`p99`, dan `memoryUsage`.

### Konfigurasi & Hasil Load Testing (`scripts/loadTest.js` / `npm run test:load`)
- **Target URL:** `http://localhost:3016` (server Express lokal terhubung ke PostgreSQL `a11ylab_db`)
- **Jumlah Request:** `200` request per endpoint (total `800` request load test)
- **Concurrency:** `20` pekerja paralel (*timeout* `10.000 ms`)

| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
|---|---:|---:|---:|---:|---|
| `/health` | `10,93 ms` | `29,82 ms` | `37,78 ms` | `1129,51` | `200: 200` |
| `/` | `49,65 ms` | `69,87 ms` | `75,36 ms` | `389,99` | `200: 200` |
| `/ready` | `12,61 ms` | `19,19 ms` | `21,32 ms` | `1515,91` | `200: 200` |
| `/api/produk` | `14,24 ms` | `24,51 ms` | `27,00 ms` | `1215,92` | `200: 200` |

Ringkasan dari `GET /api/metrics` tepat setelah rangkaian E2E + Load Testing (`825` request terukur sebelum permintaan `/api/metrics`):
- **Total Requests:** `825` | **Error 5xx:** `0`
- **Latensi agregat server:** `min = 0,41 ms`, `avg = 11,30 ms`, `p50 = 6,01 ms`, `p95 = 40,20 ms`, `p99 = 46,76 ms`, `max = 65,35 ms`
- **Penggunaan Memori Proses Node.js:** `rss = 127,80 MB`, `heapTotal = 95,34 MB`, `heapUsed = 30,44 MB`, `external = 2,96 MB`

---

## 7. Analisis Log, Error, dan Kendala

Pemeriksaan file log terstruktur `logs/requests.jsonl` untuk seluruh sesi pengujian E2E + Load Testing mencatat **826 baris request** (termasuk 1 request terakhir ke `/api/metrics`):

| Status | Jumlah | Keterangan |
|---|---:|---|
| `200 OK` | `818` | 800 request load testing + 18 request halaman/API sukses pada E2E testing |
| `201 Created` | `1` | Pengujian E2E pembuatan produk baru ke PostgreSQL |
| `302 Found` | `2` | Pengujian E2E redirect login & logout admin yang berhasil |
| `4xx` | `5` | Skenario uji negatif disengaja di E2E (`400`: 2, `401`: 2, `403`: 1) |
| `5xx` | `0` | Tidak ada server error |
| `Timeout` | `0` | Tidak ada request yang melewati batas waktu |

Contoh entri log JSON terstruktur di `logs/requests.jsonl`:

```json
{"timestamp":"2026-12-29T16:25:56.624Z","request_id":"req-3440a8c17a58","method":"GET","path":"/health","status":200,"response_time_ms":3}
```

- **Analisis & Kendala:** Seluruh pengujian E2E (`9/9`) dan Load Testing (`800/800`) berjalan tanpa error `5xx` maupun *timeout*. Lima respons `4xx` yang muncul di log merupakan skenario uji validasi/keamanan yang memang diharapkan (input kosong, akses tanpa login, login salah, dan token CSRF tidak valid). Pada Windows PowerShell, pemutaran E2E terotomasi memakai env proses sementara untuk akun admin uji agar file `.env` lokal tidak perlu diubah dan data uji langsung dihapus kembali di akhir skenario.

---

## 8. Implementasi JSDoc

Dokumentasi JSDoc (`@param`, `@returns`, `@throws`) ditambahkan dan dilengkapi pada modul-modul utama aplikasi, antara lain:
- `controllers/apiController.js`, `controllers/monitoringController.js`, `controllers/adminController.js`, `controllers/homeController.js`, `controllers/produkController.js`, `controllers/assistantController.js`
- `services/metricsService.js`, `services/produkService.js`, `services/telegramService.js`, `services/geminiService.js`, `services/chatContextService.js`
- `middlewares/logger.js`, `utils/format.js`, `utils/redactSecrets.js`, `utils/logger.js`, `scripts/e2eTest.js`, `scripts/loadTest.js`

Contoh implementasi JSDoc dari `controllers/apiController.js`:

```js
/**
 * Mengambil detail satu produk berdasarkan parameter `:id`.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.detailProduk = async (req, res) => {
  try {
    const result = await produkService.getProdukById(req.params.id);
    if (sendLookupErrorIfAny(res, result)) return res;

    return res.status(200).json({ sukses: true, data: result.data });
  } catch (error) {
    appLogger.error("API", `GET /api/produk/${req.params.id} gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Gagal mengambil detail produk." });
  }
};
```

---

## 9. Ringkasan Perubahan `README.md` dan Dokumentasi Aplikasi

Pembaruan pada [README.md](../README.md) mencakup:
1. Menambahkan informasi fitur monitoring performa (`X-Request-Id`, `GET /health`, `GET /ready`, `GET /api/metrics`) dan format log `logs/requests.jsonl`.
2. Memperbarui pohon struktur proyek dengan direktori `scripts/` (`e2eTest.js`, `loadTest.js`) dan folder `tugas/` (Week 11–15 + `tugas/uml/`).
3. Menambahkan perintah menjalankan pengujian E2E (`npm run test:e2e`) dan load testing (`npm run test:load`).
