# Diagram Behavior — PAW Project: Catatan Aksesibilitas Web

Diagram ini menggambarkan perilaku sistem pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), mencakup navigasi halaman EJS, pemantauan Status API, pengelolaan katalog produk (CRUD `/produk` dan `/api/produk`), fitur AI Accessibility Assistant (`POST /api/chat`) dengan *CSRF*, *guardrail*, dan *context service*, serta alur pengujian otomatis menggunakan Vitest dan Supertest.

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.
Diagram ini menggambarkan perilaku sistem pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), mencakup navigasi halaman EJS, autentikasi admin (`requireAdmin`), pemantauan Status API, pengelolaan katalog produk (CRUD `/produk` dan `/api/produk`) yang terhubung ke notifikasi & command **Telegram Bot**, fitur AI Accessibility Assistant (`POST /api/chat`), pencatatan log aplikasi (`logs/requests.log` dan `logs/app.log`), serta alur pengujian otomatis menggunakan Vitest dan Supertest.

Semua diagram ditulis dengan Mermaid dan disimpan bersama dokumentasi tugas di `tugas/uml/`.

## B1. Use case diagram

Aktor dan fungsi utama yang tersedia pada aplikasi Catatan Aksesibilitas Web serta aktivitas pengujian. Relasi `include` menandakan fungsi internal yang wajib dijalankan setiap kali use case utamanya dipanggil.

```mermaid
flowchart LR
  U(["Pengguna / Pengunjung"])
  A(["Admin"])
  M(["Mahasiswa / Penguji"])
  G(["Google Gemini API"])

  subgraph SYS["Sistem Catatan Aksesibilitas Web"]
    UC1(["Lihat beranda dan prinsip POUR"])
    UC2(["Baca ulasan jurnal aksesibilitas"])
    UC3(["Lihat katalog produk"])
    UC4(["Kelola katalog produk (CRUD)"])
    UC5(["Validasi input produk dan CSRF di server"])
    UC6(["Tanya AI Accessibility Assistant"])
    UC7(["Validasi CSRF, chat, dan filter guardrail"])
    UC8(["Bangun konteks POUR, jurnal, dan produk"])
    UC9(["Pantau status integrasi API"])
    UC10(["Catat log request (logger middleware)"])
    UC11(["Jalankan unit dan integration test (Vitest)"])
    UC12(["Ukur code coverage (v8)"])
  T(["Telegram Bot API"])

  subgraph SYS["Sistem Catatan Aksesibilitas Web"]
    UC1(["Lihat beranda dan prinsip POUR"])
    UC2(["Baca ulasan jurnal aksesibilitas (/ulasan)"])
    UC3(["Lihat katalog produk"])
    UC4(["Login Admin & kelola katalog produk (CRUD)"])
    UC5(["Validasi input produk, requireAdmin, dan CSRF"])
    UC6(["Tanya AI Accessibility Assistant"])
    UC7(["Validasi CSRF, chat, dan filter guardrail"])
    UC8(["Bangun konteks POUR, jurnalModel, dan produk"])
    UC9(["Pantau status integrasi API"])
    UC10(["Catat log request & aktivitas aplikasi"])
    UC11(["Kirim notifikasi produk & proses command Telegram"])
    UC12(["Jalankan unit, integration, & security test (Vitest)"])
    UC13(["Ukur code coverage (v8)"])
  end

  U --> UC1
  U --> UC2
  U --> UC3
  U --> UC6
  U --> UC9

  A --> UC3
  A --> UC4
  A --> UC9

  M --> UC11
  M --> UC12

  UC4 -. "include" .-> UC5
  UC4 -. "include" .-> UC10
  A --> UC11

  M --> UC12
  M --> UC13

  UC4 -. "include" .-> UC5
  UC4 -. "include" .-> UC10
  UC4 -. "include" .-> UC11
  UC6 -. "include" .-> UC7
  UC6 -. "include" .-> UC8
  UC6 -. "include" .-> UC10
  UC6 --> G
  UC11 --> T
```

## B2a. Activity diagram: POST /api/chat

Alur pemrosesan pesan pada fitur AI Accessibility Assistant, mulai dari pemeriksaan CSRF, middleware `validateChat`, evaluasi `chatGuardrail`, penyusunan konteks (`chatContextService`), pemanggilan `geminiService` (termasuk pencatatan *latency* dan token), hingga redaksi rahasia sebelum dikirim sebagai JSON.
Alur pemrosesan pesan pada fitur AI Accessibility Assistant, mulai dari pemeriksaan CSRF, middleware `validateChat`, evaluasi `chatGuardrail`, penyusunan konteks (`chatContextService` dari `prinsipModel`, `jurnalModel`, dan `Produk`), pemanggilan `geminiService` (termasuk pencatatan *latency* dan token ke konsol serta `logs/app.log`), hingga redaksi rahasia sebelum dikirim sebagai JSON.

```mermaid
flowchart TD
  S((Mulai)) --> CSRF["Middleware CSRF: verifikasi token sesi"]
  CSRF -- "Tidak valid" --> E403["403 JSON: Token CSRF tidak valid"]
  CSRF -- "Valid" --> MW["Middleware validateChat: cek string, tidak kosong, maks 500 karakter"]
  MW -- "Tidak valid" --> E400A["400 JSON: success false, message error"]
  MW -- "Valid" --> GR["chatGuardrail.evaluatePesan(message)"]
  GR --> G1{"Hasil jenis evaluasi?"}
  G1 -- "input_tidak_valid" --> E400B["400 JSON: success false, pesanPenolakan"]
  G1 -- "ditolak (prompt injection / di luar topik)" --> R200A["Log kategori ke console.warn, kirim 200 penolakan sopan"]
  G1 -- "diizinkan" --> CTX["chatContextService.buildChatContext()"]
  CTX --> DB{"Ambil Produk.findAll() berhasil?"}
  DB -- "Ya" --> C1["Sanitasi teks produk, susun systemInstruction (POUR + jurnal + produk)"]
  DB -- "Gagal" --> C2["Fallback status produk 'tidak_tersedia', susun systemInstruction tanpa error"]
  C1 --> GEM["geminiService.generateReply(pesanBersih, systemInstruction)"]
  C2 --> GEM
  GEM --> RES{"Request Gemini berhasil?"}
  RES -- "GeminiServiceError (400/429/502/503)" --> ESVC["Kirim statusCode dan publicMessage aman"]
  RES -- "MODULE_NOT_FOUND" --> E503["503 JSON: layanan AI belum tersedia"]
  RES -- "Error lain" --> E500["Log teredaksi, kirim 500 pesan umum"]
  RES -- "Berhasil" --> LOG["Catat latency (ms) dan usageMetadata token ke console"]
  LOG --> RED["redactSecrets(balasan) dan trim"]
  RED --> EMPTY{"Balasan kosong?"}
  EMPTY -- "Ya" --> E502["502 JSON: balasan kosong"]
  CSRF -- "Valid" --> MW["Middleware validateChat: cek string, tidak kosong, maks 4.000 karakter"]
  MW -- "Tidak valid" --> E400A["400 JSON: success false, message error"]
  MW -- "Valid" --> GR["chatGuardrail.evaluatePesan(message)"]
  GR --> G1{"Hasil jenis evaluasi?"}
  G1 -- "input_tidak_valid" --> E400B["Log WARN, kirim 400 JSON pesanPenolakan"]
  G1 -- "ditolak (prompt injection / di luar topik)" --> R200A["Log WARN kategori ke app.log, kirim 200 penolakan sopan"]
  G1 -- "diizinkan" --> CTX["chatContextService.buildChatContext()"]
  CTX --> DB{"Ambil Produk.findAll() berhasil?"}
  DB -- "Ya" --> C1["Gabungkan prinsipModel + jurnalModel + produk tersanitasi"]
  DB -- "Gagal" --> C2["Log error, fallback status 'tidak_tersedia' tanpa menggagalkan chat"]
  C1 --> GEM["geminiService.generateReply(pesanBersih, systemInstruction)"]
  C2 --> GEM
  GEM --> RES{"Request Gemini berhasil?"}
  RES -- "GeminiServiceError (400/429/502/503/504)" --> ESVC["Log WARN/ERROR teredaksi, kirim statusCode & publicMessage aman"]
  RES -- "MODULE_NOT_FOUND" --> E503["Log ERROR, kirim 503 JSON layanan AI belum tersedia"]
  RES -- "Error lain" --> E500["Log ERROR teredaksi ke app.log, kirim 500 pesan umum"]
  RES -- "Berhasil" --> LOG["Catat latency & usageMetadata token ke konsol dan logs/app.log"]
  LOG --> RED["redactSecrets(balasan) dan trim"]
  RED --> EMPTY{"Balasan kosong?"}
  EMPTY -- "Ya" --> E502["Log WARN, kirim 502 JSON balasan kosong"]
  EMPTY -- "Tidak" --> OK["200 JSON: success true, data.reply"]
  E403 --> Z((Selesai))
  E400A --> Z
  E400B --> Z
  R200A --> Z
  ESVC --> Z
  E503 --> Z
  E500 --> Z
  E502 --> Z
  OK --> Z
```

## B2b. Activity diagram: CRUD /api/produk (Tambah, Ubah, Detail, Hapus)

Alur pemrosesan endpoint REST API produk pada `apiController.js` yang digunakan oleh **Pengunjung** (baca daftar/detail) dan **Admin** (tambah, ubah, hapus), dengan pemisahan pemeriksaan ID (`parseId`), validasi payload (`validateProduk`), dan operasi Sequelize ke PostgreSQL.
## B2b. Activity diagram: CRUD /api/produk & Notifikasi Telegram

Alur pemrosesan endpoint REST API produk pada `apiController.js` yang memisahkan akses baca publik (`GET`) dari operasi mutasi terproteksi Admin (`requireAdmin` + `csrfProtection` pada `POST`, `PUT`, `DELETE`), pencatatan log aplikasi (`utils/logger.js`), dan pengiriman notifikasi *fail-safe* ke Telegram admin.

```mermaid
flowchart TD
  S2((Mulai)) --> REQ["Terima HTTP request /api/produk atau /api/produk/:id"]
  REQ --> NEEDID{"Endpoint butuh parameter :id?"}
  NEEDID -- "Ya (GET detail / PUT / DELETE)" --> PID{"parseId(id) integer positif?"}
  PID -- "Tidak" --> E400ID["400 JSON: ID harus berupa angka positif"]
  PID -- "Ya" --> FIND["Produk.findByPk(id)"]
  FIND --> FOUND{"Produk ditemukan?"}
  FOUND -- "Tidak" --> E404["404 JSON: Produk tidak ditemukan"]
  FOUND -- "Ya" --> OPID{"Metode HTTP?"}
  OPID -- "GET (Pengunjung / Admin)" --> OKGET["200 JSON: sukses true, data"]
  OPID -- "DELETE (Admin)" --> DEL["produk.destroy() -> 200 JSON berhasil dihapus"]
  OPID -- "PUT (Admin)" --> VAL1{"validateProduk(req.body) valid?"}
  VAL1 -- "Tidak" --> E400V1["400 JSON: sukses false, errors"]
  VAL1 -- "Ya" --> UPD["produk.update(data) -> 200 JSON berhasil diperbarui"]
  NEEDID -- "Tidak (GET list / POST)" --> OPLIST{"Metode HTTP?"}
  OPLIST -- "GET (Pengunjung / Admin)" --> LIST["Produk.findAll() -> 200 JSON array produk"]
  OPLIST -- "POST (Admin)" --> VAL2{"validateProduk(req.body) valid?"}
  VAL2 -- "Tidak" --> E400V2["400 JSON: sukses false, errors"]
  VAL2 -- "Ya" --> CRT["Produk.create(data) -> 201 JSON produkBaru"]
  E400ID --> Z2((Selesai))
  REQ --> AUTH{"Metode mutasi (POST/PUT/DELETE)?"}
  AUTH -- "Ya" --> ADM{"Sesi Admin & CSRF valid?"}
  ADM -- "Tidak" --> E401["401/403 JSON ditolak"]
  ADM -- "Ya" --> NEEDID
  AUTH -- "Tidak (GET)" --> NEEDID{"Endpoint butuh parameter :id?"}
  NEEDID -- "Ya (GET detail / PUT / DELETE)" --> SVCID["produkService.getProdukById(id)"]
  SVCID --> CHECKID{"Status pemeriksaan ID?"}
  CHECKID -- "invalid_id" --> E400ID["400 JSON: ID harus berupa angka positif"]
  CHECKID -- "not_found" --> E404["404 JSON: Produk tidak ditemukan"]
  CHECKID -- "ok" --> OPID{"Metode HTTP?"}
  OPID -- "GET" --> OKGET["200 JSON: sukses true, data"]
  OPID -- "DELETE" --> DEL["produkService.deleteProduk() -> log INFO -> notifyProdukActivity('hapus') -> 200 JSON"]
  OPID -- "PUT" --> VAL1{"validateProduk valid?"}
  VAL1 -- "Tidak" --> E400V1["Log WARN -> 400 JSON errors"]
  VAL1 -- "Ya" --> UPD["produkService.updateProduk() -> log INFO -> notifyProdukActivity('ubah') -> 200 JSON"]
  NEEDID -- "Tidak (GET list / POST)" --> OPLIST{"Metode HTTP?"}
  OPLIST -- "GET" --> LIST["produkService.listProduk() -> 200 JSON array produk"]
  OPLIST -- "POST" --> VAL2{"validateProduk valid?"}
  VAL2 -- "Tidak" --> E400V2["Log WARN -> 400 JSON errors"]
  VAL2 -- "Ya" --> CRT["produkService.createProduk() -> log INFO -> notifyProdukActivity('tambah') -> 201 JSON"]
  E401 --> Z2((Selesai))
  E400ID --> Z2
  E404 --> Z2
  OKGET --> Z2
  DEL --> Z2
  E400V1 --> Z2
  UPD --> Z2
  LIST --> Z2
  E400V2 --> Z2
  CRT --> Z2
```

## B3. Sequence diagram (aplikasi)

Urutan pemanggilan modul saat pengguna mengirim pertanyaan pada halaman `/assistant` hingga mendapatkan jawaban dari backend.
Urutan pemanggilan modul saat pengguna mengirim pertanyaan pada halaman `/assistant` hingga mendapatkan jawaban dari backend dan terekam di file log.

```mermaid
sequenceDiagram
  actor U as Pengguna
  participant B as Browser (views/assistant + assistant.js)
  participant L as middlewares/logger
  participant CS as middlewares/csrf
  participant V as middlewares/validatechat
  participant C as controllers/chatController
  participant G as services/chatGuardrail
  participant K as services/chatContextService
  participant D as PostgreSQL (Produk / Sequelize)
  participant AI as services/geminiService (@google/genai)
  participant J as models/jurnalModel & prinsipModel
  participant D as PostgreSQL (Produk / Sequelize)
  participant AI as services/geminiService (@google/genai)
  participant AL as utils/logger (logs/app.log)

  U->>B: Ketik pertanyaan aksesibilitas dan kirim
  B->>L: POST /api/chat ({ message } + CSRF Token)
  L->>CS: next() (catat waktu mulai)
  CS->>V: Token CSRF valid -> next()
  V->>C: Validasi 1..500 karakter lolos -> next()
  C->>G: evaluatePesan(req.body.message)
  G-->>C: diizinkan: true, pesanBersih
  C->>K: buildChatContext()
  V->>C: Validasi 1..4.000 karakter lolos -> next()
  C->>G: evaluatePesan(req.body.message)
  G-->>C: diizinkan: true, pesanBersih
  C->>K: buildChatContext()
  K->>J: getAll() & getRingkasan()
  J-->>K: data POUR & ringkasan jurnal /ulasan
  K->>D: Produk.findAll(limit 51)
  D-->>K: daftar baris produk
  K->>G: sanitizeUntrustedText(nama, kategori, deskripsi)
  G-->>K: teks produk tersanitasi
  K-->>C: systemInstruction (POUR + jurnal + produk)
  C->>AI: generateReply({ message, systemInstruction })
  Note over AI: Panggil models.generateContent & log latency/token
  AI-->>C: teks balasan AI
  C->>G: redactSecrets(balasan)
  G-->>C: balasan aman tanpa rahasia
  C-->>B: 200 JSON { success: true, data: { reply } }
  Note over L: Event res 'finish' menulis ke logs/requests.log
  B-->>U: Tampilkan balasan asisten
  K->>AL: recordOnly(INFO, CHAT-CONTEXT)
  K-->>C: systemInstruction (POUR + jurnal + produk)
  C->>AI: generateReply({ message, systemInstruction })
  AI->>AL: recordOnly(INFO, GEMINI latency & token)
  AI-->>C: teks balasan AI
  C->>G: redactSecrets(balasan)
  G-->>C: balasan aman tanpa rahasia
  C->>AL: info(GEMINI selesai)
  C-->>B: 200 JSON { success: true, data: { reply } }
  Note over L: Event res 'finish' menulis ke logs/requests.log
  B-->>U: Tampilkan balasan asisten terformat aman
```

## B4. Sequence diagram (pengujian otomatis)

Urutan eksekusi saat mahasiswa menjalankan `npm run test:integration` pada `tests/integration/chat.test.js` menggunakan Vitest dan Supertest tanpa memanggil database atau Gemini API asli.

```mermaid
sequenceDiagram
  actor T as Mahasiswa
  participant VT as Vitest Runner
  participant IT as tests/integration/chat.test.js
  participant ST as Supertest
  participant APP as app.js (Express)
  participant C as chatController
  participant K as chatContextService
  participant MOCK as vi.spyOn (Produk & geminiService)

  T->>VT: npm run test:integration
  VT->>IT: Muat setupFiles (test-setup.js) dan jalankan suite
  IT->>MOCK: Spy Produk.findAll dan geminiService.generateReply
  IT->>ST: request(app).post('/api/chat').send({ message })
  ST->>APP: Simulasi HTTP POST tanpa app.listen()
  APP->>C: Lewati logger -> validateChat -> chatController.chat
  IT->>ST: request(app).post('/api/chat').set('X-CSRF-Token', token).send({ message })
  ST->>APP: Simulasi HTTP POST tanpa app.listen()
  APP->>C: Lewati logger -> csrfProtection -> validateChat -> chatController.chat
  C->>K: buildChatContext()
  K->>MOCK: Panggil Produk.findAll() tiruan
  MOCK-->>K: mockProdukList (dari tests/fixtures/produk.js)
  K-->>C: systemInstruction berisi data fixture
  C->>MOCK: Panggil geminiService.generateReply() tiruan
  MOCK-->>C: mockAiReply
  C-->>ST: 200 JSON { success: true, data: { reply } }
  ST-->>IT: objek response
  IT->>IT: expect(res.status).toBe(200) & verifikasi argumen spy
  IT->>MOCK: afterEach -> vi.restoreAllMocks()
  VT-->>T: Ringkasan pass / fail
```

## B5. State diagram

Perpindahan status antarmuka halaman `/assistant` saat pengguna berinteraksi dengan AI Accessibility Assistant.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Mengirim: Kirim pertanyaan (POST /api/chat)
  Mengirim --> SesiTidakValid: 403 (Token CSRF tidak valid / sesi kedaluwarsa)
  Mengirim --> InputTidakValid: 400 (kosong / bukan teks / >500 karakter)
  Mengirim --> PenolakanSopan: 200 (guardrail tolak off-topic / prompt injection)
  Mengirim --> MenampilkanBalasan: 200 (balasan AI berhasil & teredaksi)
  Mengirim --> BatasKuota: 429 (limit permintaan Gemini tercapai)
  Mengirim --> InputTidakValid: 400 (kosong / bukan teks / >4.000 karakter)
  Mengirim --> PenolakanSopan: 200 (guardrail tolak off-topic / prompt injection)
  Mengirim --> MenampilkanBalasan: 200 (balasan AI berhasil & teredaksi)
  Mengirim --> BatasKuota: 429 (limit permintaan Gemini tercapai)
  Mengirim --> TimeoutLayanan: 504 (melewati batas waktu Gemini / frontend)
  Mengirim --> GalatLayanan: 500 / 502 / 503 (server, API key kosong, atau AI bermasalah)
  SesiTidakValid --> Idle: Muat ulang halaman untuk token CSRF baru
  InputTidakValid --> Idle: Perbaiki input pesan
  PenolakanSopan --> Idle: Ajukan pertanyaan sesuai topik
  MenampilkanBalasan --> Idle: Kirim pertanyaan lanjutan
  BatasKuota --> Idle: Tunggu lalu coba lagi
  TimeoutLayanan --> Idle: Coba kirim ulang
  GalatLayanan --> Idle: Coba kirim ulang
```

## Catatan

- Nama file, fungsi, format JSON, dan kode status HTTP mengikuti kode aktual di repository `PAW-Project-CatatanAksesibilitas`.
- Aktor **Admin** dimodelkan pada diagram untuk memisahkan peran konseptual pengelolaan katalog produk (CRUD) dan pemantauan status API dari **Pengguna / Pengunjung**. Pada implementasi saat ini, proteksi permintaan tulis masih berbasis *session* dan *CSRF* (belum menggunakan autentikasi login/RBAC khusus Admin).
- Perbedaan kontrak JSON dipertahankan sesuai kode: endpoint `/api/produk` memakai `{ sukses, pesan, data, errors }`, sedangkan `/api/chat` memakai `{ success, data: { reply } }` atau `{ success: false, message }`.
- Diagram B4 menggambarkan eksekusi test otomatis dengan `vi.spyOn` sehingga database `a11ylab_db` dan kuota RPD Gemini tetap aman selama pengujian.
- Operasi tulis produk (`/api/produk` dan form `/produk/tambah`, `/produk/:id/edit`) kini dilindungi autentikasi sesi Admin (`requireAdmin`) dan token `CSRF`.
- Seluruh aktivitas penting aplikasi, peringatan, dan error dicatat melalui `utils/logger.js` ke `logs/app.log` dengan penyensoran kredensial otomatis (`utils/redactSecrets.js`), sedangkan HTTP access log dicatat di `logs/requests.log`.
- Diagram B4 menggambarkan eksekusi test otomatis dengan `vi.spyOn` sehingga database `a11ylab_db` dan kuota RPD Gemini tetap aman selama pengujian.
