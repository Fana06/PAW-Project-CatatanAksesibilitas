/**
 * Controller REST API aplikasi (`controllers/apiController.js`).
 *
 * Menyediakan endpoint status layanan (`/api/status`) dan operasi CRUD katalog produk
 * (`/api/produk*`) dengan validasi ID/payload via `produkService`, logging aktivitas via
 * `utils/logger`, dan notifikasi otomatis *fail-safe* ke Telegram admin.
 */

const config = require("../config");
const { GEMINI_MODEL } = require("../config/gemini");
const produkService = require("../services/produkService");
const telegramService = require("../services/telegramService");
const appLogger = require("../utils/logger");

/**
 * Menangani status kegagalan lookup produk (`invalid_id` -> 400, `not_found` -> 404).
 * Mengembalikan `true` jika respons error sudah dikirim ke klien.
 *
 * @param {import("express").Response} res
 * @param {{ status: string }} result
 * @returns {boolean}
 */
function sendLookupErrorIfAny(res, result) {
  if (result.status === "invalid_id") {
    res.status(400).json({ sukses: false, pesan: "ID harus berupa angka positif." });
    return true;
  }
  if (result.status === "not_found") {
    res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });
    return true;
  }
  return false;
}

/**
 * Mengirim respons HTTP 400 beserta daftar kesalahan validasi field produk.
 *
 * @param {import("express").Response} res
 * @param {string} endpointLabel
 * @param {{ errors: Record<string, string> }} result
 * @returns {import("express").Response}
 */
function sendValidationError(res, endpointLabel, result) {
  appLogger.warn(
    "API",
    `${endpointLabel} ditolak validasi: ${Object.keys(result.errors).join(", ")}`
  );
  return res.status(400).json({
    sukses: false,
    pesan: "Data produk belum lengkap atau tidak valid.",
    errors: result.errors
  });
}

/**
 * Mengembalikan status integrasi server, Gemini AI, Telegram Bot, dan uptime proses.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {import("express").Response}
 */
exports.status = (req, res) => {
  return res.status(200).json({
    status: "ok",
    aplikasi: config.appName,
    apiTerpasang: true,
    geminiTerpasang: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    modelAi: GEMINI_MODEL,
    telegramTerpasang: Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim()),
    uptimeDetik: Math.round(process.uptime()),
    waktuServer: new Date().toISOString()
  });
};

/**
 * Mengambil seluruh daftar produk dari PostgreSQL.
 * Format array langsung tetap dipertahankan agar kompatibel dengan frontend Fetch API.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.produk = async (req, res) => {
  try {
    const data = await produkService.listProduk();
    return res.status(200).json(data);
  } catch (error) {
    appLogger.error("API", `GET /api/produk gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Gagal mengambil data produk." });
  }
};

/**
 * Mengambil detail satu produk berdasarkan parameter `:id`.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.detailProduk = async (req, res) => {
  try {
    const result = await produkService.getProdukById(req.params.id);
    if (sendLookupErrorIfAny(res, result)) return res;

    return res.status(200).json({ sukses: true, data: result.data });
  } catch (error) {
    appLogger.error("API", `GET /api/produk/${req.params.id} gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Gagal mengambil detail produk." });
  }
};

/**
 * Menambahkan produk baru setelah lolos validasi, lalu mengirim notifikasi Telegram.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.tambahProduk = async (req, res) => {
  try {
    const result = await produkService.createProduk(req.body);
    if (result.status === "validation_error") {
      return sendValidationError(res, "POST /api/produk", result);
    }

    appLogger.info("API", `Produk baru dibuat (ID ${result.data?.id ?? "-"})`);
    await telegramService.notifyProdukActivity("tambah", result.data);

    return res.status(201).json({
      sukses: true,
      pesan: "Produk berhasil ditambahkan.",
      data: result.data
    });
  } catch (error) {
    appLogger.error("API", `POST /api/produk gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Produk gagal ditambahkan." });
  }
};

/**
 * Memperbarui data produk berdasarkan parameter `:id`, lalu mengirim notifikasi Telegram.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.ubahProduk = async (req, res) => {
  try {
    const result = await produkService.updateProduk(req.params.id, req.body);
    if (sendLookupErrorIfAny(res, result)) return res;
    if (result.status === "validation_error") {
      return sendValidationError(res, `PUT /api/produk/${result.id}`, result);
    }

    appLogger.info("API", `Produk diperbarui (ID ${result.id})`);
    await telegramService.notifyProdukActivity("ubah", result.data);

    return res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil diperbarui.",
      data: result.data
    });
  } catch (error) {
    appLogger.error("API", `PUT /api/produk/${req.params.id} gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Produk gagal diperbarui." });
  }
};

/**
 * Menghapus produk berdasarkan parameter `:id`, lalu mengirim notifikasi Telegram.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.hapusProduk = async (req, res) => {
  try {
    const result = await produkService.deleteProduk(req.params.id);
    if (sendLookupErrorIfAny(res, result)) return res;

    appLogger.info("API", `Produk dihapus (ID ${result.id})`);
    await telegramService.notifyProdukActivity("hapus", result.data);

    return res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil dihapus.",
      data: { id: result.id }
    });
  } catch (error) {
    appLogger.error("API", `DELETE /api/produk/${req.params.id} gagal: ${error.message}`);
    return res.status(500).json({ sukses: false, pesan: "Produk gagal dihapus." });
  }
};
