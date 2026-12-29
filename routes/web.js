const express = require("express");
const homeController = require("../controllers/homeController");
const produkController = require("../controllers/produkController");
const assistantController = require("../controllers/assistantController");
const monitoringController = require("../controllers/monitoringController");
const requireAdmin = require("../middlewares/requireAdmin");

const router = express.Router();

// Endpoint monitoring kesehatan & kesiapan server
router.get("/health", monitoringController.health);
router.get("/ready", monitoringController.ready);

// Halaman utama
router.get("/", homeController.index);

// Ulasan jurnal
router.get("/ulasan", homeController.ulasan);

// AI Assistant
router.get("/assistant", assistantController.index);

// CRUD Produk
router.get("/produk", produkController.index);
router.get("/produk/tambah", requireAdmin, produkController.tambah);
router.get("/produk/:id/edit", requireAdmin, produkController.edit);

module.exports = router;