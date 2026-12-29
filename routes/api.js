const express = require("express");
const controller = require("../controllers/apiController");
const monitoringController = require("../controllers/monitoringController");
const requireAdmin = require("../middlewares/requireAdmin");
const { csrfProtection } = require("../middlewares/csrf");
const router = express.Router();

router.get("/status", controller.status);
router.get("/metrics", monitoringController.metrics);
router.get("/produk", controller.produk);
router.get("/produk/:id", controller.detailProduk);
router.post("/produk", requireAdmin, csrfProtection, controller.tambahProduk);
router.put("/produk/:id", requireAdmin, csrfProtection, controller.ubahProduk);
router.delete("/produk/:id", requireAdmin, csrfProtection, controller.hapusProduk);

module.exports = router;
