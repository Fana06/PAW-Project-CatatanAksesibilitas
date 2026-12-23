/**
 * Utilitas pemformatan umum (`utils/format.js`).
 *
 * Digunakan bersama oleh middleware logger, service produk, konteks AI, dan Telegram bot
 * agar format waktu, mata uang Rupiah, dan pemotongan teks konsisten di seluruh aplikasi.
 */

/**
 * Mengubah objek Date menjadi string timestamp ISO-8601 UTC.
 *
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
function timestamp(date = new Date()) {
  return date.toISOString();
}

/**
 * Memformat nilai numerik ke format Rupiah Indonesia (contoh: `Rp50.000`).
 * Mengembalikan `"Rp0"` bila nilai bukan angka valid.
 *
 * @param {number|string} value
 * @returns {string}
 */
function formatRupiah(value) {
  const angka = Number(value);
  if (!Number.isFinite(angka)) return "Rp0";
  return `Rp${angka.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
}

/**
 * Merapikan spasi berlebih dan memotong teks panjang sesuai `maxLength`.
 *
 * @param {unknown} value
 * @param {number} [maxLength=220]
 * @returns {string}
 */
function truncateText(value, maxLength = 220) {
  const clean = String(value ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(maxLength - 1, 0)).trimEnd()}…`;
}

module.exports = {
  timestamp,
  formatRupiah,
  truncateText
};
