
# Catatan Aksesibilitas Web - Project PAW

Project ini merupakan pengembangan website Catatan Aksesibilitas untuk mata kuliah Pengembangan Aplikasi Web.

Catatan untuk Week11: Tugas Week11 dijelaskan pad folder "Tugas"

## Teknologi
- Node.js
- Express.js 4
- CommonJS
- EJS
- PostgreSQL
- Sequelize ORM
- REST API
- Logger Middleware
- Google Gemini API (`@google/genai`)
- Telegram Bot API (Long Polling & Notifikasi via native `fetch`)

## Persiapan

1. Pastikan Node.js dan PostgreSQL tersedia.
2. Gunakan database existing `a11ylab_db`.
3. Salin `.env.example` menjadi `.env`.
4. Isi konfigurasi PostgreSQL.
6. Isi `GEMINI_API_KEY` dan `GEMINI_MODEL` (misalnya `gemini-3.5-flash-lite`) pada `.env` lokal.
7. Isi `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` pada `.env` lokal untuk integrasi Telegram Bot.
8. Isi `SESSION_SECRET` dengan nilai acak minimal 32 karakter.
9. Isi `ADMIN_USERNAME` dan `ADMIN_PASSWORD_HASH` untuk akun admin.
10. Jangan commit file `.env`.

Buat hash password admin menggunakan prompt lokal berikut. Masukkan password saat
diminta, lalu salin hash yang tercetak ke `ADMIN_PASSWORD_HASH` di `.env`:

```sh
node -e "const readline=require('node:readline');const bcrypt=require('bcryptjs');const rl=readline.createInterface({input:process.stdin,output:process.stdout});rl.question('Admin password: ',async password=>{console.log(await bcrypt.hash(password,12));rl.close();});"
```

Jangan membagikan hash maupun password admin. Session disimpan sementara di
memory proses (bukan database); sesi hilang ketika server dimulai ulang.

## Instalasi

```bash
npm install
```

Jalankan aplikasi:

```bash
npm run dev
```

Buka:

http://localhost:3000

## Halaman Website

| Path | Keterangan |
|---|---|
| / | Beranda |
| /ulasan | Ulasan jurnal |
| /produk | Pengelolaan produk |
| /admin/login | Login admin |
| /produk/tambah | Tambah produk (admin) |
| /produk/:id/edit | Edit produk (admin) |
| /assistant | AI Accessibility Assistant |

## REST API

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | /api/status | Status server |
| GET | /api/produk | Semua produk |
| GET | /api/produk/:id | Detail produk |
| POST | /api/produk | Tambah produk |
| PUT | /api/produk/:id | Ubah produk |
| DELETE | /api/produk/:id | Hapus produk |
| POST | /api/chat | Chat AI Gemini |

Endpoint baca produk tetap publik. Operasi tambah, ubah, dan hapus produk
membutuhkan sesi admin serta token CSRF. API Key Gemini, secret sesi, dan
kredensial admin harus berasal dari environment; test menggunakan nilai dummy.

## Format API Chat

Request:

```json
{
  "message": "Apa itu semantic HTML?"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "reply": "Semantic HTML adalah..."
  }
}
```

## Integrasi Telegram Bot (Week 14)

- Notifikasi otomatis dikirim ke `TELEGRAM_CHAT_ID` setiap kali produk berhasil ditambah, diubah, atau dihapus melalui `/api/produk`.
- Kegagalan koneksi Telegram tidak menggagalkan operasi CRUD aplikasi web.
- Long Polling berjalan otomatis saat server dimulai (`node app.js` / `npm run dev`) dan dinonaktifkan saat pengujian otomatis.
- Perintah bot tersedia: `/start`, `/help`, `/produk`, `/detail <id>`, `/cari <kata_kunci>`, `/status`, dan `/hapus <id>` (perintah data & administrasi dibatasi untuk `TELEGRAM_CHAT_ID` terdaftar).

## Keamanan API Key

- GEMINI_API_KEY disimpan di environment.
- API key hanya digunakan di backend.
- Jangan meletakkan API key di JavaScript frontend.
- Jangan menampilkan API key dalam log.
- Jangan memasukkan API key asli ke README atau GitHub.

## Database

Database menggunakan PostgreSQL existing:

`a11ylab_db`

Tidak membuat database pengganti.

## Logger Middleware

Logger Middleware tetap dipasang secara global melalui app.js.

Log request disimpan di:

`logs/requests.log`

## Pengujian

Pemeriksaan sintaks:

```bash
node --check app.js
node --check routes/index.js
node --check routes/web.js
node --check routes/api.js
node --check controllers/assistantController.js
node --check public/js/assistant.js
```

Endpoint yang perlu diperiksa:

- GET /api/status
- GET /api/produk
- POST /api/chat
- GET /assistant

Pengujian CRUD lama tetap dilakukan untuk memastikan tidak terjadi regresi.

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/7c40a471-923b-4e61-979e-2e0d315007db" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/a53376cb-b744-4434-b9e4-ea892823eb8a" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/e299f0a6-2fdf-479f-b237-7a0212932de9" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/965eb208-010b-4bd9-bd00-2ee6e0bdf332" />
RPD Gemini telah mencapai limit karena dicoba berkali-kali untuk troubleshooting
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/72a98001-9733-44e9-8c53-47e445d3559d" />
