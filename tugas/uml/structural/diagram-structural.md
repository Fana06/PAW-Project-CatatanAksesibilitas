# Diagram Structural — PAW Project: Catatan Aksesibilitas Web

Diagram ini menggambarkan struktur statis modul, ketergantungan antarfolder, arsitektur komponen, dan lingkungan deployment pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), termasuk lapisan keamanan (`helmet`, *session*, *CSRF*), komponen visual Status API, dan integrasi Google Gemini API (`models.generateContent`).

Semua diagram ditulis dengan Mermaid. Buka di GitHub, VS Code (ekstensi Markdown Preview Mermaid), atau https://mermaid.live.

## S1. Class diagram

Representasi modul aplikasi (model, konfigurasi, route, controller, middleware, service, utility) beserta relasi ketergantungannya.
Diagram ini menggambarkan struktur statis modul, ketergantungan antarfolder, arsitektur komponen, dan lingkungan deployment pada proyek **Catatan Aksesibilitas Web** (`PAW-Project-CatatanAksesibilitas`), termasuk lapisan keamanan (`helmet`, *session*, `requireAdmin`, *CSRF*), komponen visual Status API, integrasi **Google Gemini API** (`models.generateContent`), integrasi **Telegram Bot API** (`CA-Bot`), dan utilitas terpusat di `utils/`.

Semua diagram ditulis dengan Mermaid dan disimpan bersama dokumentasi tugas di `tugas/uml/`.

## S1. Class diagram

Representasi modul aplikasi (entry point, model, konfigurasi, route, controller, middleware, service, utility) beserta relasi ketergantungannya.

```mermaid
classDiagram
direction LR

class RootIndex {
  +app Express
  +startServer() Promise
}

class AppServer {
  +app Express
  +startServer() Promise
}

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

class JurnalModel {
  +getRingkasan() Object
}

class GeminiConfig {
  +string GEMINI_MODEL
  +Array GEMINI_FALLBACK_MODELS
  +int GEMINI_TIMEOUT_MS
  +getGeminiClient() GoogleGenAI
}

class TelegramConfig {
  +getTelegramConfig() Object
  +parseAdminChatIds(raw) Array
}

class RoutesIndex {
  +router Router
}

class ApiRoutes {
  +router Router
}

class AdminRoutes {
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
class AdminController {
  +loginPage(req, res)
  +login(req, res, next) Promise
  +logout(req, res, next)
}

class ApiController {
  +status(req, res)
  +produk(req, res) Promise
  +detailProduk(req, res) Promise
  +tambahProduk(req, res) Promise
  +ubahProduk(req, res) Promise
  +hapusProduk(req, res) Promise
}

class ChatController {
  +chat(req, res) Promise
  +createChatHandler(deps) Function
  -isServiceError(error) Boolean
}

class HomeController {
  +index(req, res, next)
  +index(req, res, next) Promise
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
  +csrfProtection(req, res, next)
}

class RequireAdminMiddleware {
  +requireAdmin(req, res, next)
}

class ValidateChatMiddleware {
  +MAX_MESSAGE_LENGTH int
  +validateChat(req, res, next)
}

class ProdukService {
  +parseId(value) Number
  +toPlainProduk(row) Object
  +formatRupiah(value) String
  +listProduk(opts) Promise
  +getProdukById(id) Promise
  +searchProduk(keyword, opts) Promise
  +createProduk(payload) Promise
  +updateProduk(id, payload) Promise
  +deleteProduk(id) Promise
  +getProdukSummary() Promise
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
  -isTimeoutError(error) Boolean
  -getPublicErrorMessage(status) String
}

class GeminiServiceError {
  +int statusCode
  +string publicMessage
}

class TelegramService {
  +notifyProdukActivity(aksi, produk) Promise
  +processCommand(rawText, ctx) Promise
  +handleUpdate(update) Promise
  +startPolling() Boolean
  +stopPolling() Boolean
}

class ChatConstants {
  +int MAX_MESSAGE_LENGTH
}

class ValidateProduk {
  +validateProduk(body) Object
}

class FormatUtil {
  +timestamp(date) String
  +formatRupiah(value) String
  +truncateText(value, maxLength) String
}

class RedactSecretsUtil {
  +redactSecrets(value, opts) String
}

class AppLoggerUtil {
  +info(scope, message) String
  +warn(scope, message) String
  +error(scope, message) String
  +recordOnly(level, scope, message) String
  +appendLogFile(filePath, row)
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
RootIndex --> AppServer : delegasi startServer
AppServer --> RoutesIndex : mount router
AppServer --> TelegramService : start/stop polling
AppServer --> AppLoggerUtil : log server & error
SessionMiddleware --> CsrfMiddleware : simpan token sesi
RoutesIndex --> WebRoutes : mount /
RoutesIndex --> AdminRoutes : mount /admin
RoutesIndex --> ApiRoutes : mount /api
RoutesIndex --> ChatRoutes : mount /api/chat
AdminRoutes --> CsrfMiddleware : proteksi login/logout
AdminRoutes --> RequireAdminMiddleware : proteksi logout
AdminRoutes --> AdminController : auth admin
WebRoutes --> RequireAdminMiddleware : proteksi form admin
WebRoutes --> HomeController : render beranda & ulasan
WebRoutes --> ProdukController : render halaman produk
WebRoutes --> AssistantController : render /assistant
ApiRoutes --> RequireAdminMiddleware : proteksi mutasi produk
ApiRoutes --> CsrfMiddleware : verifikasi token CSRF
ApiRoutes --> ApiController : handler CRUD & status API
ChatRoutes --> CsrfMiddleware : verifikasi token CSRF
ChatRoutes --> ValidateChatMiddleware : validasi panjang & tipe
ChatRoutes --> ChatController : handler POST /api/chat
AdminController --> AppLoggerUtil : log aktivitas login/logout
ApiController --> ProdukService : CRUD produk
ApiController --> TelegramService : notifikasi aktivitas produk
ApiController --> AppLoggerUtil : log CRUD & error
HomeController --> ProdukService : ambil 3 produk
HomeController --> PrinsipModel : ambil prinsip POUR
HomeController --> JurnalModel : ambil ringkasan jurnal /ulasan
HomeController --> DataTim : data tim
ProdukController --> DataTim : data tim
AssistantController --> DataTim : data tim
ProdukService --> Produk : query Sequelize
ProdukService --> ValidateProduk : validasi payload produk
ProdukService --> FormatUtil : formatRupiah
ChatController --> ChatGuardrail : evaluasi & redaksi
ChatController --> ChatContextService : susun systemInstruction
ChatController --> GeminiService : generateReply
ChatController --> AppLoggerUtil : log chat & error
ChatContextService --> ProdukService : toPlainProduk
ChatContextService --> Produk : ambil katalog produk
ChatContextService --> PrinsipModel : ambil prinsip POUR
ChatContextService --> JurnalModel : ambil ringkasan jurnal
ChatContextService --> ChatGuardrail : sanitizeUntrustedText
ChatContextService --> FormatUtil : formatRupiah
ChatContextService --> AppLoggerUtil : log konteks
ChatGuardrail --> ChatConstants : batas panjang pesan
ChatGuardrail --> RedactSecretsUtil : redactSecrets
ValidateChatMiddleware --> ChatConstants : batas panjang pesan
GeminiService --> GeminiConfig : client, model & timeout
GeminiService --> RedactSecretsUtil : sensor error log
GeminiService --> AppLoggerUtil : log latency & token
GeminiService ..> GeminiServiceError : throws
TelegramService --> TelegramConfig : token & admin chat IDs
TelegramService --> ProdukService : query & hapus produk
TelegramService --> FormatUtil : timestamp & truncateText
TelegramService --> RedactSecretsUtil : sanitasi token di log
TelegramService --> AppLoggerUtil : log bot command & polling
LoggerMiddleware --> FormatUtil : timestamp ISO
LoggerMiddleware --> AppLoggerUtil : appendLogFile
AppLoggerUtil --> RedactSecretsUtil : sensor rahasia
AppLoggerUtil --> FormatUtil : timestamp ISO
```

## S2. Component diagram

Hubungan antara browser (EJS + kartu Status API + aset statis), lapisan Express dan middleware keamanan, service AI, database PostgreSQL, layanan eksternal Gemini API, serta suite pengujian Vitest.
Hubungan antara browser (EJS + kartu Status API + aset statis), lapisan Express dan middleware keamanan, service bisnis & AI, Telegram Bot API, database PostgreSQL, serta suite pengujian Vitest.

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
    EJS["Halaman HTML hasil render EJS (/, /ulasan, /produk, /admin/login, /assistant + partials/statusApiCard)"]
    PUBJS["public/js/ (home.js, statusApi.js, produk.js, assistant.js)"]
  end

  subgraph SERVER["Server Node.js + Express 4 (CommonJS)"]
    ENTRY["index.js & app.js (helmet CSP, json, urlencoded, static, 404/500)"]
    SEC["middlewares: logger.js, session.js, csrf.js, requireAdmin.js, validatechat.js"]
    ROUTES["routes/ (index.js, web.js, admin.js, api.js, chat.js)"]
    CTRL["controllers: home, admin, produk, assistant, api, chat"]
    SVC["services: produkService, chatGuardrail, chatContextService, geminiService, telegramService"]
    UTL["utils: validateProduk, chatConstants, format, redactSecrets, logger, dataTim"]
    MOD["models: index, produkModel, prinsipModel, jurnalModel"]
    CFG["config/ (index, database, gemini, telegram)"]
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
    LOGFILE["logs/requests.log & logs/app.log"]
  end

  subgraph EXT["Layanan Eksternal"]
    GEM["Google Gemini API (@google/genai — gemini-3.5-flash-lite)"]
    TG["Telegram Bot API (CA-Bot — Long Polling & Notifikasi)"]
  end

  subgraph TESTS["Pengujian Otomatis (Vitest + Supertest)"]
    TU["tests/unit/ (utils, services, controllers, security)"]
    TI["tests/integration/ (status, produk, chat, security, telegram)"]
    TF["tests/fixtures/, tests/helpers/ & tests/setup/"]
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
  PUBJS -- "HTTP /api/* + CSRF Token" --> ENTRY
  EJS -- "HTTP GET/POST Web & Admin" --> ENTRY
  ENTRY --> SEC --> ROUTES --> CTRL
  SEC -. "appendLogFile" .-> LOGFILE
  UTL -. "writeLog" .-> LOGFILE
  CTRL --> SVC
  CTRL --> MOD
  CTRL --> UTL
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
  SVC -. "HTTPS Long Polling & sendMessage" .-> TG
  TI -- "Supertest HTTP" --> ENTRY
  TU --> UTL
  TU --> SVC
  TU --> CTRL
  TU --> TF
  TI --> TF
  COV -. "ukur coverage" .-> TU
  COV -. "ukur coverage" .-> TI
```

## S3. Package diagram

Pembagian folder utama di root proyek `PAW-Project-CatatanAksesibilitas` dan arah ketergantungan antarfolder.
Pembagian folder utama di root proyek `PAW-Project-CatatanAksesibilitas` (termasuk penyatuan `uml/` ke dalam folder `tugas/` dan penghapusan dummy data `seeders/`).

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
    V1["EJS templates (index, ulasan, produk/*, admin/login, assistant, partials/*)"]
    V2["CSS & JS frontend (public/css/, public/js/)"]
  end

  subgraph PROUTE["routes/"]
    R1["index.js, web.js, admin.js, api.js, chat.js"]
  end

  subgraph PMW["middlewares/"]
    M1["logger.js, session.js, csrf.js, requireAdmin.js, validatechat.js"]
  end

  subgraph PCTRL["controllers/"]
    C1["homeController.js, adminController.js, produkController.js, assistantController.js"]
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
    S1["produkService.js, chatGuardrail.js, chatContextService.js, geminiService.js, telegramService.js"]
  end

  subgraph PMOD["models/ & config/"]
    D1["index.js, produkModel.js, prinsipModel.js, jurnalModel.js"]
    D2["config/index.js, config/database.js, config/gemini.js, config/telegram.js"]
  end

  subgraph PUTIL["utils/ & logs/"]
    U1["validateProduk.js, chatConstants.js, format.js, redactSecrets.js, logger.js, dataTim.js"]
    U2["logs/requests.log & logs/app.log"]
  end

  subgraph PDOC["tests/ & tugas/"]
    T1["tests/: unit/, integration/, fixtures/, helpers/, setup/"]
    T2["tugas/: week11-tugas.md s.d. week14-tugas.md & images/"]
    T3["tugas/uml/: behavior/diagram-behavior.md & structural/diagram-structural.md"]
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
Lingkungan eksekusi lokal untuk aplikasi, basis data PostgreSQL, integrasi Gemini API, Telegram Bot API, dan runner pengujian Vitest.

```mermaid
flowchart LR
  subgraph N1["Perangkat Klien & Admin"]
    BR["Web Browser mengakses http://localhost:3000 (EJS, Status API UI, /produk, /assistant)"]
    TGC["Aplikasi Telegram Admin (@project_cabot)"]
  end

  subgraph N2["Server Pengembangan Lokal (Windows / Node.js)"]
    NODE["Node.js + Express 4 (index.js / app.js, Helmet, Session, CSRF, port 3000)"]
    ENV[".env lokal (DB, ADMIN, SESSION_SECRET, GEMINI_API_KEY, TELEGRAM_BOT_TOKEN — di-ignore Git)"]
    LOGS["logs/requests.log & logs/app.log"]
  end

  subgraph N3["Server Basis Data"]
    PG[("PostgreSQL (database: a11ylab_db)")]
  end

  subgraph N4["Layanan Cloud Eksternal"]
    GEMINI["Google Gemini API via SDK @google/genai (models.generateContent / HTTPS)"]
    GEMINI["Google Gemini API via SDK @google/genai (gemini-3.5-flash-lite)"]
    TGAPI["Telegram Bot API (api.telegram.org — Long Polling & sendMessage)"]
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
  TGC -- "Perintah & Notifikasi Bot" --> TGAPI
  NODE -- "Sequelize ORM / TCP :5432" --> PG
  NODE -. "membaca" .-> ENV
  NODE -. "menulis log" .-> LOGS
  NODE -- "HTTPS (API Key backend)" --> GEMINI
  NODE -- "HTTPS Long Polling & Notifikasi" --> TGAPI
  VITEST -- "import app.js + mock Produk, Gemini & fetch" --> NODE
  VITEST --> V8
```

## Catatan

- Modul JavaScript pada proyek ini memakai pola CommonJS (`module.exports`), sehingga *Class diagram* (S1) merepresentasikan modul dan fungsi ekspornya sebagai unit struktural (beserta `GeminiServiceError` yang merupakan kelas error eksplisit).
- Lapisan keamanan aktif (`helmet` dengan CSP di `app.js`, `middlewares/session.js`, dan `middlewares/csrf.js`) serta `utils/chatConstants.js` telah dipetakan langsung ke diagram S1–S4 sesuai kode aktual.
- Pemanggilan layanan AI pada `services/geminiService.js` menggunakan metode standar `client.models.generateContent()` dari SDK `@google/genai` (model `gemini-3.1-flash-lite`) dengan pencatatan *latency* dan `usageMetadata` token serta saklar simulasi error `GEMINI_SIMULATE_429` untuk pengujian Week 13.
- Komponen UI Status API (`views/partials/statusApiCard.ejs` dan `public/js/statusApi.js`) memanggil `GET /api/status` melalui skrip eksternal agar kompatibel dengan kebijakan CSP dari `helmet` dan tetap mempertahankan kontrak JSON endpoint.
- Folder `uml/` telah disatukan ke dalam `tugas/uml/`, sementara data *dummy* / skrip `seeders/seed.js` telah dihapus dari repository.
- Seluruh sumber ringkasan jurnal dipusatkan di `models/jurnalModel.js` agar halaman `/ulasan` dan konteks AI Assistant (`services/chatContextService.js`) memakai satu sumber data yang konsisten.
- Utilitas bersama (`utils/format.js`, `utils/redactSecrets.js`, `utils/logger.js`, `utils/validateProduk.js`, `utils/chatConstants.js`, `utils/dataTim.js`) digunakan lintas controller, middleware, dan service untuk menghindari duplikasi logika.
