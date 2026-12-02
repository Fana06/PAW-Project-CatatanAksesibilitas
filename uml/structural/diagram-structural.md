# Diagram Structural — PAW Project: Catatan Aksesibilitas Web

Diagram ini menggambarkan struktur statis modul, ketergantungan antarfolder, arsitektur komponen, dan lingkungan deployment pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`).

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.

## S1. Class diagram

Representasi modul aplikasi (model, route, controller, middleware, service, utility) serta aset pengujian Vitest.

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
}

class GeminiServiceError {
  +int statusCode
  +string publicMessage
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

RoutesIndex --> WebRoutes : mount /
RoutesIndex --> ApiRoutes : mount /api
RoutesIndex --> ChatRoutes : mount /api/chat
WebRoutes --> HomeController : render beranda dan ulasan
WebRoutes --> ProdukController : render halaman produk
WebRoutes --> AssistantController : render /assistant
ApiRoutes --> ApiController : handler CRUD dan status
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
GeminiService ..> GeminiServiceError : throws
LoggerMiddleware --> FormatUtil : timestamp ISO
```

## S2. Component diagram

Hubungan antara browser (EJS + aset statis), lapisan Express, service AI, database PostgreSQL, layanan eksternal Gemini API, dan suite pengujian Vitest.

```mermaid
flowchart LR
  subgraph BROWSER["Browser (Klien)"]
    EJS["Halaman HTML hasil render EJS (/, /ulasan, /produk, /assistant)"]
    PUBJS["public/js/ (Fetch API ke /api/produk dan /api/chat)"]
  end

  subgraph SERVER["Server Node.js + Express 4 (CommonJS)"]
    APP["app.js (json, urlencoded, static, error 404/500)"]
    LOG["middlewares/logger.js"]
    RI["routes/index.js"]
    RW["routes/web.js"]
    RA["routes/api.js"]
    RC["routes/chat.js + middlewares/validatechat.js"]
    CW["controllers: home, produk, assistant"]
    CA["controllers/apiController.js"]
    CC["controllers/chatController.js"]
    SVC["services: chatGuardrail, chatContextService, geminiService"]
    UTL["utils: validateProduk, format, dataTim"]
    MOD["models: index, produkModel, prinsipModel"]
    CFG["config/ (index, database, gemini)"]
  end

  subgraph STORAGE["Penyimpanan Lokal & Basis Data"]
    PG[("PostgreSQL: a11ylab_db (tabel produk)")]
    LOGFILE["logs/requests.log"]
  end

  subgraph EXT["Layanan AI Eksternal"]
    GEM["Google Gemini API (@google/genai)"]
  end

  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest)"]
    TU["tests/unit/ (utils, services, controllers)"]
    TI["tests/integration/ (status, produk, chat)"]
    TF["tests/fixtures/ & tests/setup/"]
    COV["@vitest/coverage-v8"]
  end

  EJS --> PUBJS
  PUBJS -- "HTTP /api/*" --> APP
  EJS -- "HTTP GET web" --> APP
  APP --> LOG --> RI
  LOG -. "appendFile" .-> LOGFILE
  RI --> RW --> CW
  RI --> RA --> CA
  RI --> RC --> CC
  CW --> MOD
  CW --> UTL
  CA --> MOD
  CA --> UTL
  CC --> SVC
  SVC --> MOD
  SVC --> CFG
  MOD --> CFG --> PG
  SVC -. "HTTPS Interactions API" .-> GEM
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
    V1["EJS templates (index, ulasan, produk/*, assistant)"]
    V2["CSS & JS frontend (public/js/assistant.js, dll.)"]
  end

  subgraph PROUTE["routes/"]
    R1["index.js, web.js, api.js, chat.js"]
  end

  subgraph PMW["middlewares/"]
    M1["logger.js, validatechat.js"]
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
    U1["validateProduk.js, format.js, dataTim.js"]
    U2["logs/requests.log"]
  end

  subgraph PTEST["tests/ & tugas/"]
    T1["unit/, integration/, fixtures/, setup/"]
    T2["vitest.config.js, tugas/week11-tugas.md"]
  end

  PVIEW -. "HTTP Request" .-> PMW
  PMW --> PROUTE
  PROUTE --> PCTRL
  PCTRL --> PSVC
  PCTRL --> PMOD
  PCTRL --> PUTIL
  PSVC --> PMOD
  PMW --> PUTIL
  PTEST --> PCTRL
  PTEST --> PSVC
  PTEST --> PMW
  PTEST --> PUTIL
  PTEST --> PMOD
```

## S4. Deployment diagram

Lingkungan eksekusi lokal untuk aplikasi, basis data PostgreSQL, integrasi Gemini API, dan runner pengujian Vitest.

```mermaid
flowchart LR
  subgraph N1["Perangkat Klien (Browser)"]
    BR["Web Browser mengakses http://localhost:3000"]
  end

  subgraph N2["Server Pengembangan Lokal (Windows / Node.js)"]
    NODE["Node.js + Express 4 (app.js, port 3000)"]
    ENV[".env lokal (DB config & GEMINI_API_KEY, di-ignore Git)"]
    LOGS["logs/requests.log"]
  end

  subgraph N3["Server Basis Data"]
    PG[("PostgreSQL (database: a11ylab_db)")]
  end

  subgraph N4["Layanan Cloud Eksternal"]
    GEMINI["Google Gemini API via SDK @google/genai (HTTPS)"]
  end

  subgraph N5["Lingkungan Pengujian (PowerShell / VS Code)"]
    VITEST["Vitest + Supertest (test:unit, test:integration, test:coverage)"]
    V8["@vitest/coverage-v8 (laporan Statements, Branches, Functions, Lines)"]
  end

  BR -- "HTTP :3000 (EJS & JSON)" --> NODE
  NODE -- "Sequelize ORM / TCP :5432" --> PG
  NODE -. "membaca" .-> ENV
  NODE -. "menulis log" .-> LOGS
  NODE -- "HTTPS (API Key backend)" --> GEMINI
  VITEST -- "import app.js + mock Produk & Gemini" --> NODE
  VITEST --> V8
```

## Catatan

- Modul JavaScript pada proyek ini memakai pola CommonJS (`module.exports`), sehingga *Class diagram* (S1) merepresentasikan modul dan fungsi ekspornya sebagai unit struktural (beserta `GeminiServiceError` yang merupakan kelas error eksplisit).
- `routes/web.js` dan `routes/chat.js` dipetakan sesuai pemanggilan di `routes/index.js`.
- Jika nanti lapisan keamanan Pertemuan 12 (misalnya `middlewares/keamananHeader.js` atau `utils/escapeHtml.js`) ikut ditambahkan ke proyek ini, cukup tambahkan node baru di `middlewares/` dan `utils/` pada diagram S1, S2, dan S3.