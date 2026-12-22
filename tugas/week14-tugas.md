# Week 14 — Implementasi Integrasi Telegram pada Aplikasi Web

- **Kelas:** A
- **Project:** Catatan Aksesibilitas Web (`PAW-Project-CatatanAksesibilitas`)
- **Bot Telegram:** `CA-Bot` (`@project_cabot`)

---

## 1. Tujuan

Mengintegrasikan **Telegram Bot API** ke dalam backend aplikasi web **Catatan Aksesibilitas Web (A11yLab)** menggunakan pendekatan *native* `fetch` (tanpa library pihak ketiga tambahan) sehingga:

1. Sistem mengirim notifikasi otomatis ke admin saat proses bisnis CRUD produk di `/api/produk` berhasil mengubah data di PostgreSQL.
2. Admin dapat berinteraksi langsung dengan data aplikasi melalui perintah (*bot command*) di Telegram yang dilindungi kontrol akses berbasis `TELEGRAM_CHAT_ID`.
3. Logika bisnis produk dipusatkan pada *shared service* (`services/produkService.js`) agar dipakai bersama oleh web controller, API controller, konteks AI chat, dan handler Telegram (**prinsip DRY**).
4. Penerimaan update Telegram menggunakan mekanisme **Long Polling** di lingkungan lokal tanpa memerlukan URL webhook publik HTTPS.

---

## 2. Pembuatan Bot melalui `@BotFather`

Bot dibuat melalui akun resmi `@BotFather` di Telegram dengan perintah `/newbot`:

- **Nama Bot:** `CA-Bot`
- **Username Bot:** `@project_cabot`
- **Chat ID Admin:** disimpan secara privat di environment lokal (`.env`).

> Bukti tangkapan layar BotFather dan perintah awal `/start` ke `@project_cabot`:
> ![BotFather dan Start CA-Bot](./images/week14/01-botfather-dan-start.png)

---

## 3. Konfigurasi Environment

Konfigurasi disimpan di file `.env` lokal (diabaikan Git melalui `.gitignore`), sedangkan `.env.example` hanya berisi placeholder:

```env
# Telegram Bot (Week 14)
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

- `TELEGRAM_BOT_TOKEN`: Token HTTP API dari `@BotFather`, dibaca oleh `config/telegram.js` dan disensor otomatis oleh `sanitizeTelegramLog()` serta `redactSecrets()` jika terjadi error.
- `TELEGRAM_CHAT_ID`: ID chat Telegram admin (mendukung satu atau beberapa ID dipisahkan koma) sebagai tujuan notifikasi otomatis sekaligus *allowlist* perintah administratif.

---

## 4. Arsitektur Integrasi & Prinsip DRY

### Shared Service (`services/produkService.js`)

Sebelum Week 14, query `Produk` dan pemformatan harga tersebar di beberapa modul. Kini seluruh operasi produk dipusatkan pada `services/produkService.js`:

- `listProduk`, `getProdukById`, `searchProduk`, `createProduk`, `updateProduk`, `deleteProduk`, `getProdukSummary`, `parseId`, dan `formatRupiah`.
- Dipakai bersama oleh:
  - `controllers/apiController.js` (endpoint REST API `/api/produk*`)
  - `controllers/homeController.js` (pratinjau 3 produk di beranda `/`)
  - `services/chatContextService.js` (formatter harga & konversi plain object)
  - `services/telegramService.js` (notifikasi dan command bot Telegram)

### Notifikasi Proses Bisnis (`controllers/apiController.js` → `services/telegramService.js`)

Notifikasi dikirim melalui `telegramService.notifyProdukActivity(aksi, produk)` **hanya setelah** operasi database berhasil pada endpoint:

- `POST /api/produk` → judul `PRODUK BARU DITAMBAHKAN`
- `PUT /api/produk/:id` → judul `DATA PRODUK DIPERBARUI`
- `DELETE /api/produk/:id` → judul `PRODUK DIHAPUS`

Contoh isi pesan notifikasi:

```text
PRODUK BARU DITAMBAHKAN

ID Produk: 5
Nama: Panduan ARIA Landmark
Kategori: Materi Belajar
Harga: Rp35.000
Deskripsi: Panduan penggunaan landmark dan peran ARIA.

Status: Berhasil disimpan ke database
Waktu: 2026-12-22T13:55:00.000Z
```

**Ketahanan (Fail-safe):** Pengiriman notifikasi dibungkus `try/catch` dengan batas timeout 5 detik. Jika `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` belum diatur atau API Telegram gagal/offline, backend hanya mencatat peringatan teredaksi di log dan **proses bisnis web tetap berhasil (`201`/`200`)**.

> Bukti halaman katalog produk terhubung ke PostgreSQL:
> ![Halaman Kelola Produk](./images/week14/02-web-produk.png)
>
> Untuk melengkapi bukti sisi Telegram Desktop, Anda dapat menambahkan screenshot notifikasi (`./images/week14/03-telegram-notifikasi.png`) dan command Telegram (`./images/week14/04-telegram-commands.png`) bila diperlukan.

---

## 5. Daftar Bot Command & Pembatasan Akses

| Command | Akses | Fungsi |
|---|---|---|
| `/start`, `/help` | Publik | Menampilkan informasi bot dan daftar perintah (dengan catatan akses admin). |
| `/produk` | Admin (`TELEGRAM_CHAT_ID`) | Mengambil daftar produk dari PostgreSQL lewat `produkService.listProduk()`. |
| `/detail <id>` | Admin (`TELEGRAM_CHAT_ID`) | Menampilkan detail lengkap satu produk berdasarkan ID. |
| `/cari <kata_kunci>` | Admin (`TELEGRAM_CHAT_ID`) | Mencari produk berdasarkan nama, kategori, atau deskripsi. |
| `/status` | Admin (`TELEGRAM_CHAT_ID`) | Menampilkan status server, total produk, kategori, dan status Gemini AI. |
| `/hapus <id>` | Admin (`TELEGRAM_CHAT_ID`) | Menghapus produk dari PostgreSQL langsung via `produkService.deleteProduk()`. |

Pengguna di luar `TELEGRAM_CHAT_ID` yang mengirim perintah data/administrasi akan mendapat pesan penolakan `"Akses ditolak. Perintah ini hanya tersedia untuk admin terdaftar."`.

> Tambahkan tangkapan layar eksekusi bot command:
> - `tugas/images/week14/04-telegram-commands.png` — hasil perintah `/start`, `/produk`, `/detail`, dan `/status` di Telegram.

---

## 6. Mekanisme Long Polling (`services/telegramService.js`)

- `app.js` memanggil `telegramService.startPolling()` di dalam `startServer()` (hanya ketika server benar-benar dijalankan via `node app.js`, **tidak aktif** saat Vitest mengimpor `app.js`).
- Sebelum loop dimulai, bot memanggil `deleteWebhook` agar tidak bentrok dengan webhook lama.
- Loop memanggil `getUpdates` dengan `offset = update_id + 1`, `timeout = 25` detik, dan `allowed_updates: ["message"]`.
- Flag `pollingActive` memastikan hanya ada satu loop aktif per proses server. Jika Telegram mengembalikan HTTP `409 Conflict` (token sedang dipakai proses polling lain), loop lokal otomatis berhenti agar tidak bentrok.
- `SIGINT` dan `SIGTERM` memanggil `telegramService.stopPolling()` untuk menghentikan `AbortController` secara bersih.

---

## 7. Pengujian Integrasi & Hasil

### Pengujian Otomatis (Vitest + Supertest)

Pengujian dijalankan menggunakan `npm run test:coverage` (dengan mock `fetch` global dan spy model `Produk` agar aman bagi database dan kuota eksternal):

- `tests/unit/services/produkService.test.js`: menguji CRUD, validasi ID, pencarian, ringkasan katalog, dan format Rupiah.
- `tests/unit/services/telegramService.test.js`: menguji otorisasi admin, penyensoran token di log, pengiriman notifikasi, skenario gagal jaringan yang fail-safe, seluruh command (`/start`, `/produk`, `/detail`, `/cari`, `/status`, `/hapus`), dan `pollOnce`.
- `tests/integration/telegram.test.js`: menguji endpoint `POST`/`PUT`/`DELETE /api/produk` mengirim notifikasi saat sukses, tetap mengembalikan HTTP `201` walau Telegram gagal, dan tidak mengirim notifikasi jika validasi `400`.

Hasil eksekusi `npm run test:coverage`:

- **Total Test:** 28 file, **147 test lulus** (0 gagal).
- **Coverage (All files di `vitest.config.js`):** Statements `84.79%`, Branches `75.13%`, Functions `89.25%`, Lines `87.60%` (`config/telegram.js` 100%, `services/produkService.js` 96.49% Stmts / 98.11% Lines).
- **Uji Koneksi & Fitur Live (22 Desember 2026):**
  - `getMe` ke `@project_cabot` (`CA-Bot`) berhasil terhubung dan perintah `/start` melalui Telegram Desktop langsung dibalas oleh loop Long Polling lokal.
  - Pengujian notifikasi otomatis pada aksi `tambah` dan `hapus` produk terhadap PostgreSQL (`a11ylab_db`) berhasil mengirim pesan ke `TELEGRAM_CHAT_ID` (`{ sent: true }`).
  - Pengujian browser pada `http://localhost:3000/`, `/produk`, dan `/assistant` berjalan lancar (`GET /api/status` 200 dengan model `gemini-3.5-flash-lite`, 4 produk tampil dari PostgreSQL, dan `POST /api/chat` 200 dalam `2.395 ms`).

> Bukti pengujian live AI Assistant setelah perbaikan timeout & model:
> ![Pengujian Live AI Assistant](./images/week14/06-ai-assistant-live.png)

### Perbaikan Bug Terkait Selama Pengerjaan

1. **Sinkronisasi & perbaikan test Week 11–13:** memperbarui unit test `geminiService` agar selaras dengan pemanggilan `client.models.generateContent`, memperbaiki typo regex `\vert{}` di `services/chatGuardrail.js`, dan mengembalikan default strict topic guardrail agar proteksi off-topic konsisten.
2. **Stabilitas AI Assistant:** menambahkan batas `GEMINI_TIMEOUT_MS` + `retryOptions: { attempts: 1 }` di `config/gemini.js`, deteksi `APIConnectionTimeoutError` → HTTP `504` di `services/geminiService.js`, serta memperbarui default model ke `gemini-3.5-flash-lite` karena `gemini-2.5-flash` mengembalikan `404` untuk kunci baru dan `gemini-3.8-flash` sempat mengalami `503 UNAVAILABLE` dengan retry SDK yang memicu timeout 100 detik di frontend.
3. **Bug UI & API minor:** memperbaiki tautan `href="#status-api"` di `views/index.ejs`, menghapus duplikasi tag `<script src="/js/statusApi.js">` di `views/partials/statusApiCard.ejs`, menyatukan `modelAi` pada `/api/status` dengan `config/gemini.js`, serta membaca `result.pesan || result.message` pada `public/js/produk.js`.

> Tambahkan tangkapan layar hasil pengujian:
> - `tugas/images/week14/05-testing-dan-coverage.png` — hasil `npm run test:coverage`.
