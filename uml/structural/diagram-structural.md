# Diagram Structural — PAW Project: Catatan Aksesibilitas Web

Diagram ini menggambarkan struktur statis modul, ketergantungan antarfolder, arsitektur komponen, dan lingkungan deployment pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), termasuk lapisan keamanan (`helmet`, *session*, *CSRF*), komponen visual Status API, dan integrasi Google Gemini API (`models.generateContent`).

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.

## S1. Class diagram

Representasi modul aplikasi (model, konfigurasi, route, controller, middleware, service, utility) beserta relasi ketergantungannya.

```mermaid
classDiagram
direction LR

class Produk {
  +int id
  +string nama
  +string kategori
  +decimal harga
  +text deskripsi
  +datetime created_at
  +datetime updated_at
  +findAll(options) Promise
  +findByPk(id) Promise
  +create(data) Promise
  +update(data) Promise
  +destroy() Promise
}

class PrinsipModel {
  +getAll() Array
}

class GeminiConfig {
  +string GEMINI_MODEL
  +getGeminiClient() GoogleGenAI
}

class RoutesIndex {
  +router Router
}

class ApiRoutes {
  +router Router
}

class ChatRoutes {
  +router Router
}

class WebRoutes {
  +router Router
}

class ApiController {
  +status(req, res)
  +produk(req, res)
  +detailProduk(req, res)
  +tambahProduk(req, res)
  +ubahProduk(req, res)
  +hapusProduk(req, res)
  -parseId(value) Number
}

class ChatController {
  +chat(req, res)
  +createChatHandler(deps) Function
  -isServiceError(error) Boolean
}

class HomeController {
  +index(req, res, next)
  +ulasan(req, res)
}

class ProdukController {
  +index(req, res)
  +tambah(req, res)
  +edit(req, res)
}

class AssistantController {
  +index(req, res)
}

class LoggerMiddleware {
  +logger(req, res, next)
}

class SessionMiddleware {
  +createSessionMiddleware() Function
}

class CsrfMiddleware {
  +exposeSecurityLocals(req, res, next)
  +verifyCsrf(req, res, next)
}

class ValidateChatMiddleware {
  +MAX_MESSAGE_LENGTH int
  +validateChat(req, res, next)
}

class ChatGuardrail {
  +MAX_MESSAGE_LENGTH int
  +evaluatePesan(pesan) Object
  +detectPromptInjection(text) Object
  +checkTopik(text) Object
  +sanitizeUntrustedText(value, opts) String
  +redactSecrets(text) String
}

class ChatContextService {
  +MAX_PRODUK int
  +getPrinsip() Array
  +getRingkasanJurnal() Object
  +getProduk(opts) Promise
  +formatContextForPrompt(data, meta) String
  +buildSystemInstruction(teks) String
  +buildChatContext(opts) Promise
}

class GeminiService {
  +generateReply(params) Promise
  -getStatusCode(error) Number
  -redactSecrets(value) String
  -getPublicErrorMessage(status) String
}

class GeminiServiceError {
  +int statusCode
  +string publicMessage
}

class ChatConstants {
  +int MAX_MESSAGE_LENGTH
}

class ValidateProduk {
  +validateProduk(body) Object
}

class FormatUtil {
  +timestamp(date) String
}

class DataTim {
  +anggota Array
}

SessionMiddleware --> CsrfMiddleware : simpan token sesi
CsrfMiddleware --> RoutesIndex : proteksi request tulis
RoutesIndex --> WebRoutes : mount /
RoutesIndex --> ApiRoutes : mount /api
RoutesIndex --> ChatRoutes : mount /api/chat
WebRoutes --> HomeController : render beranda dan ulasan
WebRoutes --> ProdukController : render halaman produk
WebRoutes --> AssistantController : render /assistant
ApiRoutes --> ApiController : handler CRUD dan status API
ChatRoutes --> ValidateChatMiddleware : validasi body
ChatRoutes --> ChatController : handler POST /api/chat
ApiController --> Produk : query CRUD Sequelize
ApiController --> ValidateProduk : validasi input produk
HomeController --> Produk : ambil 3 produk
HomeController --> PrinsipModel : ambil prinsip POUR
HomeController --> DataTim : data tim
ProdukController --> DataTim : data tim
AssistantController --> DataTim : data tim
ChatController --> ChatGuardrail : evaluasi dan redaksi
ChatController --> ChatContextService : susun systemInstruction
ChatController --> GeminiService : generateReply
ChatContextService --> Produk : ambil katalog produk
ChatContextService --> PrinsipModel : ambil prinsip POUR
ChatContextService --> ChatGuardrail : sanitizeUntrustedText
ChatGuardrail --> ChatConstants : batas panjang pesan
ValidateChatMiddleware --> ChatConstants : batas panjang pesan
GeminiService --> GeminiConfig : inisialisasi client dan model
GeminiService ..> GeminiServiceError : throws
LoggerMiddleware --> FormatUtil : timestamp ISO
```

## S2. Component diagram

Hubungan antara browser (EJS + kartu Status API + aset statis), lapisan Express dan middleware keamanan, service AI, database PostgreSQL, layanan eksternal Gemini API, serta suite pengujian Vitest.

```mermaid
flowchart LR
  subgraph BROWSER["Browser (Klien)"]
    EJS["Halaman HTML hasil render EJS (/, /ulasan, /produk, /assistant + partials/statusApiCard)"]
    PUBJS["public/js/ (home.js, statusApi.js, assistant.js — Fetch API ke /api/status, /api/produk, /api/chat)"]
  end

  subgraph SERVER["Server Node.js + Express 4 (CommonJS)"]
    APP["app.js (helmet CSP, json, urlencoded, static, error 404/500)"]
    SEC["middlewares: logger.js, session.js, csrf.js"]
    RI["routes/index.js"]
    RW["routes/web.js"]
    RA["routes/api.js"]
    RC["routes/chat.js + middlewares/validatechat.js"]
    CW["controllers: home, produk, assistant"]
    CA["controllers/apiController.js"]
    CC["controllers/chatController.js"]
    SVC["services: chatGuardrail, chatContextService, geminiService"]
    UTL["utils: validateProduk, chatConstants, format, dataTim"]
    MOD["models: index, produkModel, prinsipModel"]
    CFG["config/ (index, database, gemini)"]
  end

  subgraph STORAGE["Penyimpanan Lokal & Basis Data"]
    PG[("PostgreSQL: a11ylab_db (tabel produk)")]
    LOGFILE["logs/requests.log"]
  end

  subgraph EXT["Layanan AI Eksternal"]
    GEM["Google Gemini API (@google/genai — gemini-3.1-flash-lite)"]
  end

  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest)"]
    TU["tests/unit/ (utils, services, controllers)"]
    TI["tests/integration/ (status, produk, chat)"]
    TF["tests/fixtures/ & tests/setup/"]
    COV["@vitest/coverage-v8"]
  end

  EJS --> PUBJS
  PUBJS -- "HTTP /api/* + CSRF Token" --> APP
  EJS -- "HTTP GET web" --> APP
  APP --> SEC --> RI
  SEC -. "appendFile" .-> LOGFILE
  RI --> RW --> CW
  RI --> RA --> CA
  RI --> RC --> CC
  CW --> MOD
  CW --> UTL
  CA --> MOD
  CA --> UTL
  CC --> SVC
  SVC --> MOD
  SVC --> UTL
  SVC --> CFG
  MOD --> CFG --> PG
  SVC -. "HTTPS models.generateContent" .-> GEM
  TI -- "Supertest HTTP" --> APP
  TU --> UTL
  TU --> SVC
  TU --> CC
  TU --> CA
  TU --> TF
  TI --> TF
  COV -. "ukur coverage" .-> TU
  COV -. "ukur coverage" .-> TI
```

## S3. Package diagram

Pembagian folder utama di root proyek `PAW-Project-CatatanAksesibilitas` dan arah ketergantungan antarfolder.

```mermaid
flowchart TB
  subgraph PVIEW["views/ & public/"]
    V1["EJS templates (index, ulasan, produk/*, assistant, partials/statusApiCard)"]
    V2["CSS & JS frontend (public/css/, public/js/home.js, statusApi.js, assistant.js)"]
  end

  subgraph PROUTE["routes/"]
    R1["index.js, web.js, api.js, chat.js"]
  end

  subgraph PMW["middlewares/"]
    M1["logger.js, session.js, csrf.js, validatechat.js"]
  end

  subgraph PCTRL["controllers/"]
    C1["homeController.js, produkController.js, assistantController.js"]
    C2["apiController.js, chatController.js"]
  end

  subgraph PSVC["services/"]
    S1["chatGuardrail.js, chatContextService.js, geminiService.js"]
  end

  subgraph PMOD["models/ & config/"]
    D1["index.js, produkModel.js, prinsipModel.js"]
    D2["config/index.js, config/database.js, config/gemini.js"]
  end

  subgraph PUTIL["utils/ & logs/"]
    U1["validateProduk.js, chatConstants.js, format.js, dataTim.js"]
    U2["logs/requests.log"]
  end

  subgraph PDOC["tests/, tugas/, & uml/"]
    T1["tests/: unit/, integration/, fixtures/, setup/"]
    T2["vitest.config.js, tugas/week11-tugas.md, tugas/week13-tugas.md"]
    T3["uml/behavior/, uml/structural/"]
  end

  PVIEW -. "HTTP Request" .-> PMW
  PMW --> PROUTE
  PROUTE --> PCTRL
  PCTRL --> PSVC
  PCTRL --> PMOD
  PCTRL --> PUTIL
  PSVC --> PMOD
  PSVC --> PUTIL
  PMW --> PUTIL
  PDOC --> PCTRL
  PDOC --> PSVC
  PDOC --> PMW
  PDOC --> PUTIL
  PDOC --> PMOD
```

## S4. Deployment diagram

Lingkungan eksekusi lokal untuk aplikasi, basis data PostgreSQL, integrasi Gemini API, dan runner pengujian Vitest.

```mermaid
flowchart LR
  subgraph N1["Perangkat Klien (Browser)"]
    BR["Web Browser mengakses http://localhost:3000 (EJS, Status API UI, /assistant)"]
  end

  subgraph N2["Server Pengembangan Lokal (Windows / Node.js)"]
    NODE["Node.js + Express 4 (app.js, Helmet, Session, CSRF, port 3000)"]
    ENV[".env lokal (DB config, GEMINI_API_KEY, GEMINI_MODEL, CHAT_STRICT_TOPIC — di-ignore Git)"]
    LOGS["logs/requests.log"]
  end

  subgraph N3["Server Basis Data"]
    PG[("PostgreSQL (database: a11ylab_db)")]
  end

  subgraph N4["Layanan Cloud Eksternal"]
    GEMINI["Google Gemini API via SDK @google/genai (models.generateContent / HTTPS)"]
  end

  subgraph N5["Lingkungan Pengujian (PowerShell / VS Code)"]
    VITEST["Vitest + Supertest (test:unit, test:integration, test:coverage)"]
    V8["@vitest/coverage-v8 (laporan Statements, Branches, Functions, Lines)"]
  end

  BR -- "HTTP :3000 (EJS, JSON & CSRF)" --> NODE
  NODE -- "Sequelize ORM / TCP :5432" --> PG
  NODE -. "membaca" .-> ENV
  NODE -. "menulis log" .-> LOGS
  NODE -- "HTTPS (API Key backend + log latency/token)" --> GEMINI
  VITEST -- "import app.js + mock Produk & Gemini" --> NODE
  VITEST --> V8
```

## Catatan

- Modul JavaScript pada proyek ini memakai pola CommonJS (`module.exports`), sehingga *Class diagram* (S1) merepresentasikan modul dan fungsi ekspornya sebagai unit struktural (beserta `GeminiServiceError` yang merupakan kelas error eksplisit).
- Lapisan keamanan aktif (`helmet` dengan CSP di `app.js`, `middlewares/session.js`, dan `middlewares/csrf.js`) serta `utils/chatConstants.js` telah dipetakan langsung ke diagram S1–S4 sesuai kode aktual.
- Pemanggilan layanan AI pada `services/geminiService.js` menggunakan metode standar `client.models.generateContent()` dari SDK `@google/genai` (model `gemini-3.1-flash-lite`) dengan pencatatan *latency* dan `usageMetadata` token serta saklar simulasi error `GEMINI_SIMULATE_429` untuk pengujian Week 13.
- Komponen UI Status API (`views/partials/statusApiCard.ejs` dan `public/js/statusApi.js`) memanggil `GET /api/status` melalui skrip eksternal agar kompatibel dengan kebijakan CSP dari `helmet` dan tetap mempertahankan kontrak JSON endpoint.