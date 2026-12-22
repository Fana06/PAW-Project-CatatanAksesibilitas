# Catatan Aksesibilitas Web (A11yLab)

Aplikasi web edukasi dan demonstrasi proyek mata kuliah **Pengembangan Aplikasi Web (PAW)** Kelas A yang membahas penerapan **Web Accessibility (WCAG & prinsip POUR)** berdasarkan jurnal ilmiah Daniel Dang (*"Using Blended HTML-CSS-JS Semantic to Implement Web Accessibility Principles"*, CITRENZ 2023), dilengkapi katalog produk berbasis PostgreSQL, **AI Accessibility Assistant** (Google Gemini), pengerasan keamanan (*Security Hardening*), pengujian otomatis, serta integrasi **Telegram Bot**.

---

## Fitur Utama

- **Beranda & Prinsip POUR (`/`):** Pengenalan aksesibilitas web, ringkasan 4 prinsip **POUR** (*Perceivable, Operable, Understandable, Robust*), pratinjau katalog produk dari PostgreSQL, panel pemantauan status API & layanan terintegrasi secara *live*, serta form simulasi masukan.
- **Ulasan Jurnal (`/ulasan`):** Ringkasan terstruktur jurnal Daniel Dang, tabel penerapan prinsip POUR, tantangan pembelajaran aksesibilitas, dan keterkaitannya dengan proyek.
- **Katalog & CRUD Produk (`/produk`):** Daftar produk pendukung aksesibilitas dengan fitur pencarian kata kunci dan filter kategori secara *real-time*. Operasi tambah (`/produk/tambah`), ubah (`/produk/:id/edit`), dan hapus dilindungi autentikasi admin + token CSRF.
- **AI Accessibility Assistant (`/assistant`):** Asisten tanya jawab interaktif berbasis Google Gemini (`gemini-3.5-flash-lite` dengan model *fallback* otomatis) yang dikontekstualisasi dengan prinsip POUR, ringkasan jurnal, dan data katalog PostgreSQL. Dilengkapi tombol pertanyaan cepat (*prompt chips*), penghitung karakter (`4.000`), tombol *Reset Chat*, perenderan respons terformat yang aman dari XSS, serta *guardrail* anti-*prompt injection*.
- **Integrasi Telegram Bot (`CA-Bot` / `@project_cabot`):** Mengirim notifikasi otomatis ke Telegram admin setiap kali produk ditambah, diubah, atau dihapus melalui `/api/produk`, serta menyediakan bot *commands* berbasis **Long Polling** dengan kontrol akses admin berbasis `TELEGRAM_CHAT_ID`.
- **Keamanan & Logging:** Proteksi *Content Security Policy* (Helmet), sesi cookie `HttpOnly` + `SameSite=Lax`, autentikasi admin berbasis `bcryptjs`, token CSRF per-sesi, validasi & normalisasi input, serta pencatatan seluruh request HTTP ke `logs/requests.log`.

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
├── app.js                     # Entry point Express, Helmet CSP, session, logger, dan server startup
├── config/                    # Konfigurasi aplikasi, PostgreSQL, Google Gemini, dan Telegram
├── controllers/               # Handler web, admin, REST API (/api/*), dan chat AI (/api/chat)
├── database/                  # Skrip SQL pembuatan database a11ylab_db
├── logs/                      # Direktori log request HTTP (requests.log)
├── middlewares/               # CSRF, session, requireAdmin, logger, dan validasi chat
├── models/                    # Model Sequelize (Produk) dan data statis prinsip POUR
├── public/                    # Aset statis (CSS, SVG, dan JavaScript frontend)
├── routes/                    # Definisi route web, admin, api, dan chat
├── seeders/                   # Seeder data awal produk
├── services/                  # Logika bisnis (produkService, geminiService, telegramService, guardrail, context)
├── tests/                     # Unit test, integration test, security test, fixtures, dan helpers
├── tugas/                     # Dokumentasi tugas Week 11–14 beserta screenshot bukti
├── uml/                       # Diagram structural dan behavior (Mermaid)
├── utils/                     # Validasi produk, format waktu, konstanta chat, dan data tim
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

# 2. (Opsional) Isi data awal katalog produk
npm run seed

# 3. Jalankan aplikasi (development watch mode)
npm run dev
```

Atau untuk mode standar:

```bash
npm start
```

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

### Endpoint REST API

| Method | Endpoint | Autentikasi & CSRF | Keterangan |
|---|---|---|---|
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
```

Pemeriksaan sintaks manual modul utama:

```bash
node --check app.js
node --check routes/index.js
node --check routes/web.js
node --check routes/api.js
node --check controllers/apiController.js
node --check controllers/chatController.js
node --check services/telegramService.js
node --check public/js/assistant.js
```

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
