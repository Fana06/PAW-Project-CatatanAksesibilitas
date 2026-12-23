const config = require("../config");
const { GEMINI_MODEL } = require("../config/gemini");
const produkService = require("../services/produkService");
const telegramService = require("../services/telegramService");
const appLogger = require("../utils/logger");

exports.status = (req, res) => {
  res.status(200).json({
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

// Format array tetap dipakai agar integrasi Fetch API sebelumnya tetap kompatibel.
exports.produk = async (req, res) => {
  try {
    const data = await produkService.listProduk();
    res.status(200).json(data);
  } catch (error) {
    appLogger.error("API", `GET /api/produk gagal: ${error.message}`);
    res.status(500).json({ sukses: false, pesan: "Gagal mengambil data produk." });
  }
};

exports.detailProduk = async (req, res) => {
  try {
    const result = await produkService.getProdukById(req.params.id);
    if (result.status === "invalid_id") {
      return res.status(400).json({ sukses: false, pesan: "ID harus berupa angka positif." });
    }
    if (result.status === "not_found") {
      return res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });
    }

    res.status(200).json({ sukses: true, data: result.data });
  } catch (error) {
    appLogger.error("API", `GET /api/produk/${req.params.id} gagal: ${error.message}`);
    res.status(500).json({ sukses: false, pesan: "Gagal mengambil detail produk." });
  }
};

exports.tambahProduk = async (req, res) => {
  try {
    const result = await produkService.createProduk(req.body);
    if (result.status === "validation_error") {
      appLogger.warn("API", `POST /api/produk ditolak validasi: ${Object.keys(result.errors).join(", ")}`);
      return res.status(400).json({
        sukses: false,
        pesan: "Data produk belum lengkap atau tidak valid.",
        errors: result.errors
      });
    }

    appLogger.info("API", `Produk baru dibuat (ID ${result.data?.id ?? "-"})`);
    await telegramService.notifyProdukActivity("tambah", result.data);

    res.status(201).json({
      sukses: true,
      pesan: "Produk berhasil ditambahkan.",
      data: result.data
    });
  } catch (error) {
    appLogger.error("API", `POST /api/produk gagal: ${error.message}`);
    res.status(500).json({ sukses: false, pesan: "Produk gagal ditambahkan." });
  }
};

exports.ubahProduk = async (req, res) => {
  try {
    const result = await produkService.updateProduk(req.params.id, req.body);
    if (result.status === "invalid_id") {
      return res.status(400).json({ sukses: false, pesan: "ID harus berupa angka positif." });
    }
    if (result.status === "not_found") {
      return res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });
    }
    if (result.status === "validation_error") {
      appLogger.warn("API", `PUT /api/produk/${result.id} ditolak validasi: ${Object.keys(result.errors).join(", ")}`);
      return res.status(400).json({
        sukses: false,
        pesan: "Data produk belum lengkap atau tidak valid.",
        errors: result.errors
      });
    }

    appLogger.info("API", `Produk diperbarui (ID ${result.id})`);
    await telegramService.notifyProdukActivity("ubah", result.data);

    res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil diperbarui.",
      data: result.data
    });
  } catch (error) {
    appLogger.error("API", `PUT /api/produk/${req.params.id} gagal: ${error.message}`);
    res.status(500).json({ sukses: false, pesan: "Produk gagal diperbarui." });
  }
};

exports.hapusProduk = async (req, res) => {
  try {
    const result = await produkService.deleteProduk(req.params.id);
    if (result.status === "invalid_id") {
      return res.status(400).json({ sukses: false, pesan: "ID harus berupa angka positif." });
    }
    if (result.status === "not_found") {
      return res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });
    }

    appLogger.info("API", `Produk dihapus (ID ${result.id})`);
    await telegramService.notifyProdukActivity("hapus", result.data);

    res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil dihapus.",
      data: { id: result.id }
    });
  } catch (error) {
    appLogger.error("API", `DELETE /api/produk/${req.params.id} gagal: ${error.message}`);
    res.status(500).json({ sukses: false, pesan: "Produk gagal dihapus." });
  }
};
