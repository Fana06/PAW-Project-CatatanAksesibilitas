/**
 * Router utama aplikasi yang menggabungkan seluruh grup endpoint.
 *
 * Pemetaan prefix:
 * - `/`          -> Halaman web EJS (`routes/web.js`)
 * - `/admin`     -> Halaman & aksi autentikasi admin (`routes/admin.js`)
 * - `/api`       -> REST API status dan CRUD produk (`routes/api.js`)
 * - `/api/chat`  -> Endpoint AI Accessibility Assistant (`routes/chat.js`)
 */

const express = require("express");
const web = require("./web");
const api = require("./api");
const admin = require("./admin");
const chat = require("./chat");

const router = express.Router();

router.use("/", web);
router.use("/admin", admin);
router.use("/api", api);
router.use("/api/chat", chat);

module.exports = router;
