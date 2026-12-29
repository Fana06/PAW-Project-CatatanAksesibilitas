/**
 * Middleware pencatat HTTP request (`middlewares/logger.js`).
 * Mencatat metode HTTP, URL, status code, dan durasi proses ke konsol serta `logs/requests.log`.
 */

const fs = require("fs");
const path = require("path");
const config = require("../config");
const format = require("../utils/format");
const { appendLogFile } = require("../utils/logger");

const logPath = path.join(config.logDir, config.logFile);
fs.mkdirSync(config.logDir, { recursive: true });

module.exports = (req, res, next) => {
  const started = process.hrtime.bigint();
  const timestamp = format.timestamp();

  res.on("finish", () => {
    const duration = (Number(process.hrtime.bigint() - started) / 1e6).toFixed(1);
    const row = `${timestamp} | ${req.method} | ${req.originalUrl} | ${res.statusCode} | ${duration} ms`;

    console.log(`[LOGGER] ${row}`);
    appendLogFile(logPath, row, "[LOGGER] Gagal menulis log:");
  });

  next();
};
