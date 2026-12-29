/**
 * Middleware pencatat HTTP request & pelacak `X-Request-Id` (`middlewares/logger.js`).
 *
 * Memberikan identitas unik `X-Request-Id` pada setiap request, mengukur durasi
 * pemrosesan, mengirim metrik ke `metricsService`, mencatat baris log ke konsol +
 * `logs/requests.log`, serta mencatat log JSON terstruktur ke `logs/requests.jsonl`.
 */

const fs = require("fs");
const path = require("path");
const { randomBytes } = require("crypto");
const config = require("../config");
const format = require("../utils/format");
const { appendLogFile } = require("../utils/logger");
const metricsService = require("../services/metricsService");

const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{4,64}$/;
const logPath = path.join(config.logDir, config.logFile);
const jsonLogPath = path.join(config.logDir, config.requestJsonLogFile || "requests.jsonl");
fs.mkdirSync(config.logDir, { recursive: true });

/**
 * Mengambil `X-Request-Id` dari header request bila valid atau membuat ID baru.
 *
 * @param {import("express").Request} req
 * @returns {string}
 */
function resolveRequestId(req) {
  const headerValue = typeof req.get === "function" ? req.get("x-request-id") : req.headers?.["x-request-id"];
  if (typeof headerValue === "string" && VALID_REQUEST_ID.test(headerValue.trim())) {
    return headerValue.trim();
  }
  return `req-${randomBytes(6).toString("hex")}`;
}

/**
 * Middleware Express untuk tracking `X-Request-Id`, request logging, dan metrics recording.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
module.exports = (req, res, next) => {
  const started = process.hrtime.bigint();
  const timestamp = format.timestamp();
  const requestId = resolveRequestId(req);

  req.requestId = requestId;
  if (typeof res.setHeader === "function") {
    res.setHeader("X-Request-Id", requestId);
  }

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    const duration = durationMs.toFixed(1);
    const row = `${timestamp} | ${requestId} | ${req.method} | ${req.originalUrl} | ${res.statusCode} | ${duration} ms`;

    metricsService.recordRequest({
      statusCode: res.statusCode,
      durationMs
    });

    console.log(`[LOGGER] ${row}`);
    appendLogFile(logPath, row, "[LOGGER] Gagal menulis log:");

    const structuredEntry = JSON.stringify({
      timestamp,
      request_id: requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      response_time_ms: Number(durationMs.toFixed(2))
    });
    appendLogFile(jsonLogPath, structuredEntry, "[LOGGER-JSON] Gagal menulis log:");
  });

  next();
};
