/**
 * Utilitas penyensoran kredensial dan data sensitif (`utils/redactSecrets.js`).
 *
 * Dipakai bersama oleh logger, guardrail chat, layanan Gemini, dan layanan Telegram
 * agar API key, token bot, secret session, password database, dan token autentikasi
 * tidak pernah tercetak di log, respons API, maupun pesan error publik.
 */

const ENV_SECRET_KEYS = [
  "GEMINI_API_KEY",
  "TELEGRAM_BOT_TOKEN",
  "DB_PASS",
  "DATABASE_URL",
  "SESSION_SECRET",
  "ADMIN_PASSWORD_HASH"
];

/**
 * Menyensor rahasia environment maupun pola token umum di dalam string.
 *
 * @param {unknown} value Teks sumber yang akan dibersihkan.
 * @param {{ placeholder?: string, extraSecrets?: string[] }} [options]
 * @returns {string}
 */
function redactSecrets(value, { placeholder = "[REDACTED]", extraSecrets = [] } = {}) {
  let hasil = String(value ?? "");

  const runtimeSecrets = [
    ...extraSecrets,
    ...ENV_SECRET_KEYS.map((key) => process.env[key])
  ].filter((secret) => typeof secret === "string" && secret.trim().length >= 8);

  for (const secret of runtimeSecrets) {
    hasil = hasil.split(secret.trim()).join(placeholder);
  }

  return hasil
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, placeholder)
    .replace(/bot\d+:[0-9A-Za-z_-]{20,}/gi, `bot${placeholder}`)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/gi, `Bearer ${placeholder}`)
    .replace(/postgres(?:ql)?:\/\/\S+/gi, placeholder)
    .replace(
      /\b((?:api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*)(["']?)[^\s"']+\2/gi,
      `$1${placeholder}`
    );
}

module.exports = {
  ENV_SECRET_KEYS,
  redactSecrets
};
