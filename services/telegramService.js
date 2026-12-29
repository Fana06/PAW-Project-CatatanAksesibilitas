const config = require("../config");
const { GEMINI_MODEL } = require("../config/gemini");
const { getTelegramConfig } = require("../config/telegram");
const produkService = require("./produkService");
const format = require("../utils/format");
const { redactSecrets } = require("../utils/redactSecrets");
const appLogger = require("../utils/logger");

const { truncateText } = format;

const AKSI_LABEL = {
  tambah: {
    judul: "PRODUK BARU DITAMBAHKAN",
    status: "Berhasil disimpan ke database"
  },
  ubah: {
    judul: "DATA PRODUK DIPERBARUI",
    status: "Berhasil diperbarui"
  },
  hapus: {
    judul: "PRODUK DIHAPUS",
    status: "Berhasil dihapus dari database"
  }
};

function sanitizeTelegramLog(value, token) {
  const activeToken = token || (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  return redactSecrets(value, {
    placeholder: "[REDACTED]",
    extraSecrets: activeToken ? [activeToken] : []
  });
}

function isAuthorizedAdmin(chatId, userId, telegramConfig = getTelegramConfig()) {
  const candidates = [chatId, userId]
    .filter((v) => v !== undefined && v !== null)
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (telegramConfig.adminChatIdSet.size === 0) return false;
  return candidates.some((id) => telegramConfig.adminChatIdSet.has(id));
}

async function callTelegramApi(method, payload = {}, { timeoutMs, signal } = {}) {
  const tg = getTelegramConfig();
  if (!tg.botToken) {
    const err = new Error("TELEGRAM_BOT_TOKEN belum dikonfigurasi.");
    err.code = "TELEGRAM_NOT_CONFIGURED";
    throw err;
  }

  const controller = new AbortController();
  const effectiveTimeout = timeoutMs ?? tg.requestTimeoutMs;
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(`${tg.apiBaseUrl}/bot${tg.botToken}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.ok !== true) {
      const apiError = new Error(
        data?.description || `Telegram API error (${response.status})`
      );
      apiError.statusCode = response.status;
      apiError.errorCode = data?.error_code || response.status;
      throw apiError;
    }

    return data.result;
  } catch (error) {
    const safeError = new Error(sanitizeTelegramLog(error.message || error, tg.botToken));
    safeError.name = error.name;
    safeError.code = error.code;
    safeError.statusCode = error.statusCode;
    safeError.errorCode = error.errorCode;
    throw safeError;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onExternalAbort);
  }
}

async function sendMessage(chatId, text, options = {}) {
  if (!chatId) {
    throw new Error("Target chatId Telegram wajib diisi.");
  }
  return callTelegramApi(
    "sendMessage",
    {
      chat_id: String(chatId),
      text: String(text || "").slice(0, 4096)
    },
    options
  );
}

function formatProdukNotification(aksi, produk) {
  const meta = AKSI_LABEL[aksi] || {
    judul: "AKTIVITAS PRODUK",
    status: "Berhasil diproses"
  };
  const item = produkService.toPlainProduk(produk) || {};

  const lines = [
    meta.judul,
    "",
    `ID Produk: ${item.id ?? "-"}`,
    `Nama: ${item.nama || "-"}`,
    `Kategori: ${item.kategori || "-"}`,
    `Harga: ${produkService.formatRupiah(item.harga)}`
  ];

  if (item.deskripsi) {
    lines.push(`Deskripsi: ${truncateText(item.deskripsi, 180)}`);
  }

  lines.push("", `Status: ${meta.status}`, `Waktu: ${format.timestamp()}`);
  return lines.join("\n");
}

/**
 * Mengirim notifikasi aktivitas produk ke Telegram admin.
 * Fail-safe: kegagalan Telegram tidak boleh menggagalkan proses bisnis web.
 */
async function notifyProdukActivity(aksi, produk) {
  const tg = getTelegramConfig();
  if (!tg.notificationEnabled) {
    return { sent: false, reason: "not_configured" };
  }

  try {
    const pesan = formatProdukNotification(aksi, produk);
    await sendMessage(tg.defaultChatId, pesan, { timeoutMs: 5000 });
    appLogger.info("TELEGRAM", `Notifikasi (${aksi}) terkirim untuk produk ID ${produk?.id ?? "-"}.`);
    return { sent: true };
  } catch (error) {
    const safeErr = sanitizeTelegramLog(error.message, tg.botToken);
    console.warn("[TELEGRAM] Gagal mengirim notifikasi:", safeErr);
    appLogger.recordOnly("WARN", "TELEGRAM", `Gagal mengirim notifikasi (${aksi}): ${safeErr}`);
    return { sent: false, reason: "send_failed" };
  }
}

function parseCommand(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed.startsWith("/")) return null;

  const firstSpace = trimmed.search(/\s/);
  const head = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
  const args = firstSpace === -1 ? "" : trimmed.slice(firstSpace + 1).trim();
  const command = head.split("@")[0].toLowerCase();

  return { command, args };
}

function buildHelpMessage(isAdmin) {
  const lines = [
    `${config.appName} — Bot Admin Telegram`,
    "",
    "Perintah tersedia:",
    "/start - Informasi bot dan bantuan",
    "/help - Daftar perintah bot",
    "/produk - Daftar produk dari database",
    "/detail <id> - Detail produk berdasarkan ID",
    "/cari <kata_kunci> - Cari produk berdasarkan nama/kategori",
    "/status - Ringkasan status server & katalog",
    "/hapus <id> - Hapus produk berdasarkan ID (khusus admin)"
  ];

  if (!isAdmin) {
    lines.push(
      "",
      "Catatan: Perintah data & administrasi hanya dapat dijalankan oleh admin terdaftar."
    );
  }

  return lines.join("\n");
}

/**
 * Memformat satu baris ringkas produk untuk daftar dan hasil pencarian Telegram.
 *
 * @param {{ id?: number, nama?: string, kategori?: string, harga?: number|string }} item
 * @param {number} idx
 * @returns {string}
 */
function formatProdukSummaryLine(item, idx) {
  return `${idx + 1}. [ID ${item.id}] ${item.nama} (${item.kategori}) - ${produkService.formatRupiah(item.harga)}`;
}

/**
 * Mengambil maksimal 20 produk pertama dari PostgreSQL untuk command `/produk`.
 *
 * @returns {Promise<string>}
 */
async function handleProdukCommand() {
  const rows = await produkService.listProduk();
  const items = rows.map(produkService.toPlainProduk);
  if (!items.length) {
    return "Katalog produk saat ini masih kosong.";
  }

  const daftar = items.slice(0, 20).map(formatProdukSummaryLine);
  if (items.length > 20) {
    daftar.push(`...dan ${items.length - 20} produk lainnya.`);
  }

  return [`DAFTAR PRODUK (${items.length} total)`, "", ...daftar].join("\n");
}

/**
 * Mengambil detail lengkap satu produk berdasarkan ID untuk command `/detail <id>`.
 *
 * @param {string} args
 * @returns {Promise<string>}
 */
async function handleDetailCommand(args) {
  if (!args) {
    return "Format salah. Gunakan: /detail <id>";
  }

  const result = await produkService.getProdukById(args);
  if (result.status === "invalid_id") {
    return "ID produk harus berupa angka positif.";
  }
  if (result.status === "not_found") {
    return `Produk dengan ID ${result.id} tidak ditemukan.`;
  }

  const item = produkService.toPlainProduk(result.data);
  return [
    `DETAIL PRODUK #${item.id}`,
    "",
    `Nama: ${item.nama}`,
    `Kategori: ${item.kategori}`,
    `Harga: ${produkService.formatRupiah(item.harga)}`,
    `Deskripsi: ${item.deskripsi}`
  ].join("\n");
}

/**
 * Mencari produk berdasarkan kata kunci untuk command `/cari <kata_kunci>`.
 *
 * @param {string} args
 * @returns {Promise<string>}
 */
async function handleCariCommand(args) {
  if (!args) {
    return "Format salah. Gunakan: /cari <kata_kunci>";
  }

  const matches = await produkService.searchProduk(args, { limit: 10 });
  if (!matches.length) {
    return `Tidak ada produk yang cocok dengan "${truncateText(args, 40)}".`;
  }

  const lines = matches.map(formatProdukSummaryLine);
  return [`HASIL PENCARIAN "${truncateText(args, 40)}"`, "", ...lines].join("\n");
}

/**
 * Menyusun ringkasan status server, katalog produk, dan konfigurasi Gemini AI (`/status`).
 *
 * @returns {Promise<string>}
 */
async function handleStatusCommand() {
  const summary = await produkService.getProdukSummary();
  const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || "").trim());
  return [
    `STATUS ${config.appName.toUpperCase()}`,
    "",
    `Server: Aktif (uptime ${Math.round(process.uptime())} detik)`,
    `Total Produk: ${summary.totalProduk}`,
    `Kategori: ${summary.daftarKategori.length ? summary.daftarKategori.join(", ") : "-"}`,
    `Gemini AI: ${geminiConfigured ? `Terkonfigurasi (${GEMINI_MODEL})` : "Belum diisi"}`,
    `Waktu Server: ${format.timestamp()}`
  ].join("\n");
}

/**
 * Menghapus produk dari PostgreSQL berdasarkan ID melalui Telegram (`/hapus <id>`).
 *
 * @param {string} args
 * @returns {Promise<string>}
 */
async function handleHapusCommand(args) {
  if (!args) {
    return "Format salah. Gunakan: /hapus <id>";
  }

  const result = await produkService.deleteProduk(args);
  if (result.status === "invalid_id") {
    return "ID produk harus berupa angka positif.";
  }
  if (result.status === "not_found") {
    return `Produk dengan ID ${result.id} tidak ditemukan.`;
  }

  return [
    "PRODUK BERHASIL DIHAPUS VIA TELEGRAM",
    "",
    `ID: ${result.data.id}`,
    `Nama: ${result.data.nama}`,
    `Kategori: ${result.data.kategori}`
  ].join("\n");
}

const ADMIN_COMMAND_HANDLERS = {
  "/produk": () => handleProdukCommand(),
  "/detail": (args) => handleDetailCommand(args),
  "/cari": (args) => handleCariCommand(args),
  "/status": () => handleStatusCommand(),
  "/hapus": (args) => handleHapusCommand(args)
};

/**
 * Memproses perintah bot Telegram dengan kontrol akses berbasis `TELEGRAM_CHAT_ID`.
 *
 * @param {string} rawText
 * @param {{ chatId?: string|number, userId?: string|number }} [context]
 * @returns {Promise<string|null>}
 */
async function processCommand(rawText, { chatId, userId } = {}) {
  const parsed = parseCommand(rawText);
  if (!parsed) return null;

  const tg = getTelegramConfig();
  const admin = isAuthorizedAdmin(chatId, userId, tg);
  const { command, args } = parsed;

  if (command === "/start" || command === "/help") {
    return buildHelpMessage(admin);
  }

  const handler = ADMIN_COMMAND_HANDLERS[command];
  if (!handler) {
    return "Perintah tidak dikenali. Kirim /help untuk melihat daftar perintah.";
  }

  if (!admin) {
    appLogger.warn("TELEGRAM", `Percobaan akses command admin ditolak: ${command}`);
    return "Akses ditolak. Perintah ini hanya tersedia untuk admin terdaftar.";
  }

  appLogger.info("TELEGRAM", `Memproses command ${command} (admin=${admin})`);
  return handler(args);
}

async function handleUpdate(update) {
  const msg = update?.message;
  if (!msg || typeof msg.text !== "string" || !msg.chat?.id) {
    return false;
  }

  const chatId = msg.chat.id;
  const userId = msg.from?.id;

  try {
    const replyText = await processCommand(msg.text, { chatId, userId });
    if (!replyText) return false;

    await sendMessage(chatId, replyText);
    return true;
  } catch (error) {
    console.error(
      "[TELEGRAM] Gagal memproses perintah:",
      sanitizeTelegramLog(error.message)
    );
    try {
      await sendMessage(chatId, "Terjadi kesalahan saat memproses perintah. Silakan coba lagi.");
    } catch {
      // Abaikan agar loop polling tetap berjalan.
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// Long Polling (hanya satu proses aktif per token di dalam proses server)
// ---------------------------------------------------------------------------

let pollingActive = false;
let pollingAbortController = null;
let pollingOffset = 0;

async function pollOnce({ offset = pollingOffset, timeoutSeconds, signal } = {}) {
  const tg = getTelegramConfig();
  const pollTimeout = timeoutSeconds ?? tg.pollTimeoutSeconds;

  const updates = await callTelegramApi(
    "getUpdates",
    {
      offset,
      timeout: pollTimeout,
      allowed_updates: ["message"]
    },
    {
      timeoutMs: (pollTimeout + 10) * 1000,
      signal
    }
  );

  let nextOffset = offset;
  if (Array.isArray(updates)) {
    for (const update of updates) {
      if (typeof update?.update_id === "number" && update.update_id >= nextOffset) {
        nextOffset = update.update_id + 1;
      }
      await handleUpdate(update);
    }
  }

  pollingOffset = nextOffset;
  return { count: Array.isArray(updates) ? updates.length : 0, nextOffset };
}

async function runPollingLoop() {
  const tg = getTelegramConfig();

  // Pastikan tidak ada webhook lama yang menghalangi getUpdates.
  try {
    await callTelegramApi("deleteWebhook", { drop_pending_updates: false });
  } catch (error) {
    console.warn("[TELEGRAM] Peringatan deleteWebhook:", sanitizeTelegramLog(error.message, tg.botToken));
  }

  while (pollingActive) {
    pollingAbortController = new AbortController();
    try {
      await pollOnce({
        offset: pollingOffset,
        timeoutSeconds: tg.pollTimeoutSeconds,
        signal: pollingAbortController.signal
      });
    } catch (error) {
      if (!pollingActive || error.name === "AbortError") {
        break;
      }

      if (error.statusCode === 409) {
        console.error(
          "[TELEGRAM] Polling konflik (409): token bot sedang dipakai proses polling lain. Menghentikan polling lokal."
        );
        pollingActive = false;
        break;
      }

      console.warn(
        "[TELEGRAM] Error polling, mengulang dalam 3 detik:",
        sanitizeTelegramLog(error.message, tg.botToken)
      );
      await new Promise((resolve) => setTimeout(resolve, 3000));
    } finally {
      pollingAbortController = null;
    }
  }
}

function startPolling() {
  const tg = getTelegramConfig();
  if (!tg.enabled) {
    appLogger.info("TELEGRAM", "TELEGRAM_BOT_TOKEN belum diisi; polling dinonaktifkan.");
    return false;
  }

  if (pollingActive) {
    return false;
  }

  pollingActive = true;
  appLogger.info("TELEGRAM", "Long polling aktif.");
  void runPollingLoop();
  return true;
}

function stopPolling() {
  if (!pollingActive) return false;
  pollingActive = false;
  if (pollingAbortController) {
    pollingAbortController.abort();
  }
  appLogger.info("TELEGRAM", "Long polling dihentikan.");
  return true;
}

function isPollingActive() {
  return pollingActive;
}

function resetPollingStateForTest() {
  stopPolling();
  pollingOffset = 0;
}

module.exports = {
  sanitizeTelegramLog,
  isAuthorizedAdmin,
  callTelegramApi,
  sendMessage,
  formatProdukNotification,
  notifyProdukActivity,
  parseCommand,
  processCommand,
  handleUpdate,
  pollOnce,
  startPolling,
  stopPolling,
  isPollingActive,
  resetPollingStateForTest
};
