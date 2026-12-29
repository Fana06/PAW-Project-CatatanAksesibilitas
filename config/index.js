/**
 * Konfigurasi umum aplikasi (`config/index.js`).
 *
 * Memuat identitas aplikasi, port HTTP server, direktori penyimpanan log, serta
 * nama berkas log request HTTP (`requests.log`) dan log aktivitas aplikasi (`app.log`).
 */

const path = require("path");

module.exports = {
  appName: "Catatan Aksesibilitas Web",
  port: Number(process.env.PORT) || 3000,
  logDir: path.join(__dirname, "..", "logs"),
  logFile: "requests.log",
  requestJsonLogFile: "requests.jsonl",
  appLogFile: "app.log"
};

