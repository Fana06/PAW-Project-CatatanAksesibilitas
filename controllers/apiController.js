const config = require("../config");
const { GEMINI_MODEL } = require("../config/gemini");
const produkService = require("../services/produkService");
const telegramService = require("../services/telegramService");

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
    console.error("GET /api/produk:", error.message);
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
    console.error("GET detail produk:", error.message);
    res.status(500).json({ sukses: false, pesan: "Gagal mengambil detail produk." });
  }
};

exports.tambahProduk = async (req, res) => {
  try {
    const result = await produkService.createProduk(req.body);
    if (result.status === "validation_error") {
      return res.status(400).json({
        sukses: false,
        pesan: "Data produk belum lengkap atau tidak valid.",
        errors: result.errors
      });
    }

    await telegramService.notifyProdukActivity("tambah", result.data);

    res.status(201).json({
      sukses: true,
      pesan: "Produk berhasil ditambahkan.",
      data: result.data
    });
  } catch (error) {
    console.error("POST /api/produk:", error.message);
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
      return res.status(400).json({
        sukses: false,
        pesan: "Data produk belum lengkap atau tidak valid.",
        errors: result.errors
      });
    }

    await telegramService.notifyProdukActivity("ubah", result.data);

    res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil diperbarui.",
      data: result.data
    });
  } catch (error) {
    console.error("PUT /api/produk:", error.message);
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

    await telegramService.notifyProdukActivity("hapus", result.data);

    res.status(200).json({
      sukses: true,
      pesan: "Produk berhasil dihapus.",
      data: { id: result.id }
    });
  } catch (error) {
    console.error("DELETE /api/produk:", error.message);
    res.status(500).json({ sukses: false, pesan: "Produk gagal dihapus." });
  }
};
