# Diagram Behavior — PAW Project: Catatan Aksesibilitas Web

Diagram ini menggambarkan perilaku sistem pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), mencakup navigasi halaman EJS, CRUD `/api/produk`, fitur AI Accessibility Assistant (`POST /api/chat`) dengan *guardrail* dan *context service*, serta alur pengujian otomatis menggunakan Vitest dan Supertest.

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.

## B1. Use case diagram

Aktor dan fungsi utama yang tersedia pada aplikasi Catatan Aksesibilitas Web serta aktivitas pengujian.

```mermaid
flowchart LR
  U(["Pengguna / Pengunjung"])
  M(["Mahasiswa / Penguji"])
  G(["Google Gemini API"])
  subgraph SYS["Sistem Catatan Aksesibilitas Web"]
    UC1(["Lihat beranda dan prinsip POUR"])
    UC2(["Baca ulasan jurnal aksesibilitas"])
    UC3(["Kelola katalog produk (CRUD)"])
    UC4(["Validasi input produk di server"])
    UC5(["Tanya AI Accessibility Assistant"])
    UC6(["Validasi chat dan filter guardrail"])
    UC7(["Bangun konteks POUR, jurnal, dan produk"])
    UC8(["Catat log request (logger middleware)"])
    UC9(["Jalankan unit dan integration test (Vitest)"])
    UC10(["Ukur code coverage (v8)"])
  end
  U --> UC1
  U --> UC2
  U --> UC3
  U --> UC5
  M --> UC9
  M --> UC10
  UC3 -. "include" .-> UC4
  UC3 -. "include" .-> UC8
  UC5 -. "include" .-> UC6
  UC5 -. "include" .-> UC7
  UC5 -. "include" .-> UC8
  UC5 --> G
```

## B2a. Activity diagram: POST /api/chat

Alur pemrosesan pesan pada fitur AI Accessibility Assistant, mulai dari middleware `validateChat`, evaluasi `chatGuardrail`, penyusunan konteks (`chatContextService`), pemanggilan `geminiService`, hingga redaksi rahasia sebelum dikirim sebagai JSON.

```mermaid
flowchart TD
  S((Mulai)) --> MW["Middleware validateChat: cek string, tidak kosong, maks 500 karakter"]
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
  RES -- "Berhasil" --> RED["redactSecrets(balasan) dan trim"]
  RED --> EMPTY{"Balasan kosong?"}
  EMPTY -- "Ya" --> E502["502 JSON: balasan kosong"]
  EMPTY -- "Tidak" --> OK["200 JSON: success true, data.reply"]
  E400A --> Z((Selesai))
  E400B --> Z
  R200A --> Z
  ESVC --> Z
  E503 --> Z
  E500 --> Z
  E502 --> Z
  OK --> Z
```

## B2b. Activity diagram: CRUD /api/produk (Tambah, Ubah, Detail, Hapus)

Alur pemrosesan endpoint REST API produk pada `apiController.js` yang memisahkan pemeriksaan ID (`parseId`), validasi payload (`validateProduk`), dan operasi Sequelize ke PostgreSQL.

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
  OPID -- "GET" --> OKGET["200 JSON: sukses true, data"]
  OPID -- "DELETE" --> DEL["produk.destroy() -> 200 JSON berhasil dihapus"]
  OPID -- "PUT" --> VAL1{"validateProduk(req.body) valid?"}
  VAL1 -- "Tidak" --> E400V1["400 JSON: sukses false, errors"]
  VAL1 -- "Ya" --> UPD["produk.update(data) -> 200 JSON berhasil diperbarui"]
  NEEDID -- "Tidak (GET list / POST)" --> OPLIST{"Metode HTTP?"}
  OPLIST -- "GET" --> LIST["Produk.findAll() -> 200 JSON array produk"]
  OPLIST -- "POST" --> VAL2{"validateProduk(req.body) valid?"}
  VAL2 -- "Tidak" --> E400V2["400 JSON: sukses false, errors"]
  VAL2 -- "Ya" --> CRT["Produk.create(data) -> 201 JSON produkBaru"]
  E400ID --> Z2((Selesai))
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

```mermaid
sequenceDiagram
  actor U as Pengguna
  participant B as Browser (views/assistant + assistant.js)
  participant L as middlewares/logger
  participant V as middlewares/validatechat
  participant C as controllers/chatController
  participant G as services/chatGuardrail
  participant K as services/chatContextService
  participant D as PostgreSQL (Produk / Sequelize)
  participant AI as services/geminiService (@google/genai)

  U->>B: Ketik pertanyaan aksesibilitas dan kirim
  B->>L: POST /api/chat ({ message })
  L->>V: next() (catat waktu mulai)
  V->>C: Validasi 1..500 karakter lolos -> next()
  C->>G: evaluatePesan(req.body.message)
  G-->>C: diizinkan: true, pesanBersih
  C->>K: buildChatContext()
  K->>D: Produk.findAll(limit 51)
  D-->>K: daftar baris produk
  K->>G: sanitizeUntrustedText(nama, kategori, deskripsi)
  G-->>K: teks produk tersanitasi
  K-->>C: systemInstruction (POUR + jurnal + produk)
  C->>AI: generateReply({ message, systemInstruction })
  AI-->>C: teks balasan AI
  C->>G: redactSecrets(balasan)
  G-->>C: balasan aman tanpa rahasia
  C-->>B: 200 JSON { success: true, data: { reply } }
  Note over L: Event res 'finish' menulis ke logs/requests.log
  B-->>U: Tampilkan balasan asisten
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
  Mengirim --> InputTidakValid: 400 (kosong / bukan teks / >500 karakter)
  Mengirim --> PenolakanSopan: 200 (guardrail tolak off-topic / prompt injection)
  Mengirim --> MenampilkanBalasan: 200 (balasan AI berhasil & teredaksi)
  Mengirim --> BatasKuota: 429 (limit permintaan Gemini tercapai)
  Mengirim --> GalatLayanan: 500 / 502 / 503 (server atau AI bermasalah)
  InputTidakValid --> Idle: Perbaiki input pesan
  PenolakanSopan --> Idle: Ajukan pertanyaan sesuai topik
  MenampilkanBalasan --> Idle: Kirim pertanyaan lanjutan
  BatasKuota --> Idle: Tunggu lalu coba lagi
  GalatLayanan --> Idle: Coba kirim ulang
```

## Catatan

- Nama file, fungsi, format JSON, dan kode status HTTP mengikuti kode aktual di repository `PAW-Project-CatatanAksesibilitas`.
- Perbedaan kontrak JSON dipertahankan sesuai kode: endpoint `/api/produk` memakai `{ sukses, pesan, data, errors }`, sedangkan `/api/chat` memakai `{ success, data: { reply } }` atau `{ success: false, message }`.
- Diagram B4 menggambarkan eksekusi test otomatis dengan `vi.spyOn` sehingga database `a11ylab_db` dan kuota RPD Gemini tetap aman selama pengujian.