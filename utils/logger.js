/**
 * Utilitas logger aplikasi terpusat (`utils/logger.js`).
 *
 * Menulis log ber-timestamp (dengan penyensoran kredensial otomatis) ke konsol dan
 * file `logs/app.log`, serta menyediakan helper `appendLogFile()` yang digunakan
 * bersama oleh middleware pencatat request HTTP (`middlewares/logger.js`).
 */

const fs = require("fs");
const path = require("path");
const config = require("../config");
const format = require("./format");
const { redactSecrets } = require("./redactSecrets");

const appLogPath = path.join(config.logDir, config.appLogFile || "app.log");
fs.mkdirSync(config.logDir, { recursive: true });

/**
 * Menulis satu baris log ke file secara asinkron tanpa melempar error ke alur aplikasi.
 *
 * @param {string} filePath
 * @param {string} row
 * @param {string} [errorPrefix="[LOGGER] Gagal menulis log:"]
 */
function appendLogFile(filePath, row, errorPrefix = "[LOGGER] Gagal menulis log:") {
  fs.appendFile(filePath, `${row}\n`, (error) => {
    if (error) {
      console.error(errorPrefix, redactSecrets(error.message));
    }
  });
}

function formatAppRow(level, scope, message) {
  const safeScope = String(scope || "APP").trim().toUpperCase();
  const safeMessage = redactSecrets(message);
  return `${format.timestamp()} | ${level} | [${safeScope}] ${safeMessage}`;
}

/**
 * Mencatat aktivitas ke `logs/app.log` dan (opsional) ke konsol.
 *
 * @param {"INFO"|"WARN"|"ERROR"} level
 * @param {string} scope
 * @param {string} message
 * @param {{ consoleOutput?: boolean }} [options]
 * @returns {string}
 */
function writeLog(level, scope, message, { consoleOutput = true } = {}) {
  const row = formatAppRow(level, scope, message);
  const safeScope = String(scope || "APP").trim().toUpperCase();
  const safeMessage = redactSecrets(message);

  if (consoleOutput) {
    if (level === "ERROR") console.error(`[${safeScope}] ${safeMessage}`);
    else if (level === "WARN") console.warn(`[${safeScope}] ${safeMessage}`);
    else console.log(`[${safeScope}] ${safeMessage}`);
  }

  appendLogFile(appLogPath, row);
  return row;
}

module.exports = {
  appLogPath,
  appendLogFile,
  writeLog,
  info: (scope, message, options) => writeLog("INFO", scope, message, options),
  warn: (scope, message, options) => writeLog("WARN", scope, message, options),
  error: (scope, message, options) => writeLog("ERROR", scope, message, options),
  recordOnly: (level, scope, message) => writeLog(level, scope, message, { consoleOutput: false })
};
