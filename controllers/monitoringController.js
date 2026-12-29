/**
 * Controller endpoint pemantauan kesehatan dan performa server (`controllers/monitoringController.js`).
 *
 * Menyediakan:
 * - `GET /health`      -> Liveness check ringan untuk memastikan proses Express merespons.
 * - `GET /ready`       -> Readiness check yang memverifikasi koneksi PostgreSQL (`sequelize.authenticate()`).
 * - `GET /api/metrics` -> Ringkasan metrik performa (`totalRequests`, `p50`/`p95`/`p99`, `error5xx`, memori).
 */

const config = require("../config");
const { sequelize } = require("../models");
const metricsService = require("../services/metricsService");
const appLogger = require("../utils/logger");

/**
 * Pemeriksaan hidup (*liveness*) aplikasi Express.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {import("express").Response}
 */
exports.health = (req, res) => {
  return res.status(200).json({
    status: "ok",
    aplikasi: config.appName,
    requestId: req.requestId || null,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
};

/**
 * Pemeriksaan kesiapan (*readiness*) aplikasi beserta koneksi database PostgreSQL.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<import("express").Response>}
 */
exports.ready = async (req, res) => {
  const geminiConfigured = Boolean((process.env.GEMINI_API_KEY || "").trim());
  const telegramConfigured = Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim());

  try {
    await sequelize.authenticate();
    return res.status(200).json({
      status: "ready",
      database: "connected",
      geminiConfigured,
      telegramConfigured,
      requestId: req.requestId || null,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    appLogger.error("MONITORING", `Readiness check database gagal: ${error.message}`);
    return res.status(503).json({
      status: "not_ready",
      database: "disconnected",
      geminiConfigured,
      telegramConfigured,
      requestId: req.requestId || null,
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Mengembalikan ringkasan metrik performa HTTP dan penggunaan memori backend.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {import("express").Response}
 */
exports.metrics = (req, res) => {
  return res.status(200).json({
    sukses: true,
    requestId: req.requestId || null,
    ...metricsService.getMetricsSnapshot()
  });
};
