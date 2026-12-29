# Catatan Aksesibilitas Web (A11yLab)

Aplikasi web edukasi dan demonstrasi proyek mata kuliah **Pengembangan Aplikasi Web (PAW)** Kelas A yang membahas penerapan **Web Accessibility (WCAG & prinsip POUR)** berdasarkan jurnal ilmiah Daniel Dang (*"Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles"*, CITRENZ 2023), dilengkapi katalog produk berbasis PostgreSQL, **AI Accessibility Assistant** (Google Gemini), pengerasan keamanan (*Security Hardening*), pengujian otomatis, serta integrasi **Telegram Bot**.

---

## Fitur Utama

- **Beranda & Prinsip POUR (`/`):** Pengenalan aksesibilitas web, ringkasan 4 prinsip **POUR** (*Perceivable, Operable, Understandable, Robust*), pratinjau katalog produk dari PostgreSQL, panel pemantauan status API & layanan terintegrasi secara *live*, serta form simulasi masukan.
- **Ulasan Jurnal (`/ulasan`):** Ringkasan terstruktur jurnal Daniel Dang, tabel penerapan prinsip POUR, tantangan pembelajaran aksesibilitas, dan keterkaitannya dengan proyek.
- **Katalog & CRUD Produk (`/produk`):** Daftar produk pendukung aksesibilitas dengan fitur pencarian kata kunci dan filter kategori secara *real-time*. Operasi tambah (`/produk/tambah`), ubah (`/produk/:id/edit`), dan hapus dilindungi autentikasi admin + token CSRF.
- **AI Accessibility Assistant (`/assistant`):** Asisten tanya jawab interaktif berbasis Google Gemini (`gemini-3.5-flash-lite` dengan model *fallback* otomatis) yang dikontekstualisasi dengan prinsip POUR, ringkasan jurnal, dan data katalog PostgreSQL. Dilengkapi tombol pertanyaan cepat (*prompt chips*), penghitung karakter (`4.000`), tombol *Reset Chat*, perenderan respons terformat yang aman dari XSS, serta *guardrail* anti-*prompt injection*.
- **Integrasi Telegram Bot (`CA-Bot` / `@project_cabot`):** Mengirim notifikasi otomatis ke Telegram admin setiap kali produk ditambah, diubah, atau dihapus melalui `/api/produk`, serta menyediakan bot *commands* berbasis **Long Polling** dengan kontrol akses admin berbasis `TELEGRAM_CHAT_ID`.
- **Keamanan, Monitoring & Logging:** Proteksi *Content Security Policy* (Helmet), sesi cookie `HttpOnly` + `SameSite=Lax`, autentikasi admin berbasis `bcryptjs`, token CSRF per-sesi, pelacakan `X-Request-Id`, endpoint pemantauan `/health`, `/ready`, `/api/metrics` (`p50`/`p95`/`p99`, error `5xx`, memori), penyensoran kredensial (`utils/redactSecrets.js`), serta pencatatan log HTTP (`logs/requests.log`, `logs/requests.jsonl`) dan aktivitas aplikasi (`logs/app.log`).

---

## Teknologi yang Digunakan

- **Runtime & Backend:** Node.js, Express.js 4 (CommonJS)
- **View & Styling:** EJS, CSS kustom (`Atkinson Hyperlegible`), Bootstrap 5.3.3, Vanilla JavaScript (`fetch` API)
- **Database & ORM:** PostgreSQL (`a11ylab_db`), Sequelize ORM, `pg`
- **AI & Messaging:** Google Gemini API (`@google/genai`), Telegram Bot API (native `fetch` Long Polling)
- **Keamanan:** `helmet`, `express-session`, `bcryptjs`, proteksi CSRF kustom
- **Pengujian & Coverage:** Vitest, Supertest, `@vitest/coverage-v8`

---

## Struktur Proyek

```text
PAW-Project-CatatanAksesibilitas/
├── index.js                   # Entry point standar root (memanggil startServer dari app.js)
├── app.js                     # Konfigurasi Express, Helmet CSP, session, logger, dan server startup
├── config/                    # Konfigurasi aplikasi, PostgreSQL, Google Gemini, dan Telegram
├── controllers/               # Handler web, admin, REST API (/api/*), dan chat AI (/api/chat)
├── database/                  # Skrip SQL pembuatan database a11ylab_db
├── logs/                      # Direktori log HTTP (requests.log, requests.jsonl) dan aplikasi (app.log)
├── middlewares/               # CSRF, session, requireAdmin, logger (+ X-Request-Id), dan validasi chat
├── models/                    # Model Sequelize (Produk) dan model statis (PrinsipModel, JurnalModel)
├── public/                    # Aset statis (CSS, SVG, dan JavaScript frontend)
├── routes/                    # Definisi route web, monitoring, admin, api, dan chat (routes/index.js)
├── scripts/                   # Script otomatis E2E Testing (e2eTest.js) dan Load Testing (loadTest.js)
├── services/                  # Logika bisnis, metrik performa, Gemini AI, Telegram Bot, guardrail, context
├── tests/                     # Unit test, integration test, security test, fixtures, dan helpers
├── tugas/                     # Dokumentasi tugas Week 11–15, screenshot bukti, dan diagram UML (tugas/uml/)
├── utils/                     # Validasi produk, format Rupiah/waktu, redactSecrets, logger aplikasi, & data tim
└── views/                     # Template EJS dan partials
```

---

## Persiapan & Konfigurasi Environment

1. Pastikan **Node.js** (disarankan v22+) dan **PostgreSQL** sudah terpasang.
2. Buat database `a11ylab_db` (atau jalankan `database/create-database.sql`).
3. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
4. Lengkapi variabel environment di `.env` lokal:
   - **PostgreSQL:** `DB_HOST`, `DB_PORT`, `DB_NAME=a11ylab_db`, `DB_USER`, `DB_PASS`
   - **Google Gemini:** `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_TIMEOUT_MS=45000`
   - **Telegram Bot:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (isi dengan token dari `@BotFather` dan chat ID admin)
   - **Admin & Session:** `SESSION_SECRET` (acak minimal 32 karakter), `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`

Buat hash `bcrypt` untuk `ADMIN_PASSWORD_HASH` menggunakan perintah berikut (jangan bagikan password atau hash ke siapa pun):

```sh
node -e "const readline=require('node:readline');const bcrypt=require('bcryptjs');const rl=readline.createInterface({input:process.stdin,output:process.stdout});rl.question('Admin password: ',async password=>{console.log(await bcrypt.hash(password,12));rl.close();});"
```

> **Catatan Keamanan:** Jangan pernah meng-commit file `.env`, API key, token bot, password, atau session secret ke repository GitHub. Session admin disimpan di memory proses server, sehingga sesi akan direset saat server dimulai ulang.

---

## Instalasi & Menjalankan Aplikasi

```bash
# 1. Pasang dependency
npm install

# 2. Jalankan aplikasi (development watch mode)
npm run dev
```

Atau jalankan langsung dalam mode standar melalui `app.js` maupun `index.js`:

```bash
npm start
# atau:
node index.js
```

> **Catatan:** Proyek tidak menyertakan data *dummy* / skrip *seeder*; data katalog produk dikelola langsung melalui database PostgreSQL atau halaman `/produk` setelah login admin.

Buka di browser: **http://localhost:3000**

---

## Daftar Halaman & REST API

### Halaman Web

| Path | Akses | Keterangan |
|---|---|---|
| `/` | Publik | Beranda, prinsip POUR, pratinjau produk, status API, & form simulasi masukan |
| `/ulasan` | Publik | Ulasan jurnal ilmiah Daniel Dang dan implementasi POUR |
| `/produk` | Publik (kelola: Admin) | Katalog produk dengan pencarian & filter kategori |
| `/assistant` | Publik | Antarmuka AI Accessibility Assistant |
| `/admin/login` | Publik | Halaman login administrator |
| `/produk/tambah` | Admin | Form tambah produk baru |
| `/produk/:id/edit` | Admin | Form ubah data produk |

### Endpoint Monitoring & REST API

| Method | Endpoint | Autentikasi & CSRF | Keterangan |
|---|---|---|---|
| `GET` | `/health` | Publik | Liveness check proses server beserta header `X-Request-Id` |
| `GET` | `/ready` | Publik | Readiness check koneksi database PostgreSQL dan status layanan |
| `GET` | `/api/metrics` | Publik | Ringkasan metrik performa (`totalRequests`, `p50`/`p95`/`p99`, `error5xx`, memori) |
| `GET` | `/api/status` | Publik | Metadata server, status Gemini AI, dan status Telegram Bot |
| `GET` | `/api/produk` | Publik | Daftar seluruh produk dari PostgreSQL |
| `GET` | `/api/produk/:id` | Publik | Detail satu produk berdasarkan ID |
| `POST` | `/api/produk` | Admin + CSRF | Tambah produk baru & kirim notifikasi Telegram |
| `PUT` | `/api/produk/:id` | Admin + CSRF | Ubah data produk & kirim notifikasi Telegram |
| `DELETE` | `/api/produk/:id` | Admin + CSRF | Hapus produk & kirim notifikasi Telegram |
| `POST` | `/api/chat` | CSRF | Kirim pertanyaan ke AI Accessibility Assistant |

### Format API Chat (`POST /api/chat`)

Request (sertakan header `X-CSRF-Token` dari `<meta name="csrf-token">`):

```json
{
  "message": "Apa itu semantic HTML?"
}
```

Response sukses (`200 OK`):

```json
{
  "success": true,
  "data": {
    "reply": "Semantic HTML adalah..."
  }
}
```

---

## Integrasi Telegram Bot (Week 14)

- **Notifikasi Otomatis:** Setiap aksi `POST`, `PUT`, dan `DELETE` pada `/api/produk` mengirim ringkasan aktivitas ke `TELEGRAM_CHAT_ID` setelah operasi database berhasil. Bila Telegram sedang tidak dapat dijangkau, transaksi web tetap berhasil (*fail-safe*).
- **Long Polling:** Aktif otomatis saat server dijalankan melalui `startServer()` di `app.js` dan dinonaktifkan saat pengujian Vitest.
- **Perintah Bot:**
  - `/start`, `/help` — Informasi bot dan daftar perintah.
  - `/produk` *(Admin)* — Menampilkan daftar produk dari database PostgreSQL.
  - `/detail <id>` *(Admin)* — Menampilkan detail produk berdasarkan ID.
  - `/cari <kata_kunci>` *(Admin)* — Mencari produk berdasarkan nama, kategori, atau deskripsi.
  - `/status` *(Admin)* — Menampilkan ringkasan status server, jumlah produk, dan Gemini AI.
  - `/hapus <id>` *(Admin)* — Menghapus produk langsung melalui layanan bersama (`produkService`).

---

## Pengujian Otomatis & Pemeriksaan Sintaks

```bash
# Jalankan seluruh unit test dan integration test
npm run test:run

# Jalankan unit test atau integration test saja
npm run test:unit
npm run test:integration

# Jalankan seluruh test beserta laporan code coverage V8
npm run test:coverage

# Jalankan End-to-End Testing terhadap server yang sedang berjalan (port 3000)
npm run test:e2e

# Jalankan Load Testing konkuren (default: 200 req/endpoint, concurrency 20)
npm run test:load
```

Pemeriksaan sintaks manual modul utama:

```bash
node --check index.js
node --check app.js
node --check routes/index.js
node --check routes/web.js
node --check routes/api.js
node --check controllers/apiController.js
node --check controllers/chatController.js
node --check services/chatContextService.js
node --check services/telegramService.js
node --check utils/logger.js
node --check public/js/assistant.js
```

Dokumentasi arsitektur UML tersedia pada [`tugas/uml/structural/diagram-structural.md`](./tugas/uml/structural/diagram-structural.md) dan [`tugas/uml/behavior/diagram-behavior.md`](./tugas/uml/behavior/diagram-behavior.md).

---

## Tangkapan Layar Aplikasi

### 1. Beranda & Status Integrasi API
![Halaman Beranda](./tugas/images/readme/01-beranda.png)
![Panel Status Integrasi API](./tugas/images/readme/02-status-api.png)

### 2. Ulasan Jurnal & Kelola Produk
![Halaman Ulasan Jurnal](./tugas/images/readme/03-ulasan-jurnal.png)
![Halaman Kelola Produk](./tugas/images/readme/04-kelola-produk.png)

### 3. Login Admin & AI Accessibility Assistant
![Halaman Login Admin](./tugas/images/readme/05-admin-login.png)
![AI Accessibility Assistant](./tugas/images/readme/06-ai-assistant.png)

### 4. Integrasi Telegram Bot (`CA-Bot`)
![BotFather dan Start CA-Bot](./tugas/images/week14/01-botfather-dan-start.png)

---

## Anggota Kelompok (Kelas A)

| Nama | NIM |
|---|---|
| Reyhan Arya Yudha | `20240140025` |
| Amiludin Nazar Ali Ghufron | `20240140005` |
| Aquilla Faza Naufan | `20240140006` |
| Bintang Aulia Farhantifka | `20240140051` |
| Arby Pangestu | `20240140167` |
