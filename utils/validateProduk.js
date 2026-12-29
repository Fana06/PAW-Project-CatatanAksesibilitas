/**
 * Validator dan normalisasi input produk (`utils/validateProduk.js`).
 *
 * Memastikan field wajib (`nama`, `kategori`, `harga`, `deskripsi`) bersih dari karakter
 * kontrol berbahaya dan sesuai dengan batasan kolom database (`DECIMAL(12,2)`).
 */

const MAX_HARGA = 9999999999.99;
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function normalizeText(value, field, errors) {
  if (value === undefined) return "";
  if (typeof value !== "string") {
    errors[field] = "Data harus berupa teks.";
    return "";
  }

  const normalized = value.normalize("NFC").trim();
  if (CONTROL_CHARACTERS.test(normalized)) {
    errors[field] = "Data mengandung karakter kontrol yang tidak valid.";
  }
  return normalized;
}

function parsePrice(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const normalized = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const price = Number(normalized);
  return Number.isFinite(price) && price <= MAX_HARGA ? price : null;
}

function validateProduk(body = {}) {
  const errors = {};
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};

  if (input !== body) errors.body = "Data produk harus berupa objek.";

  const data = {
    nama: normalizeText(input.nama, "nama", errors),
    kategori: normalizeText(input.kategori, "kategori", errors),
    harga: parsePrice(input.harga),
    deskripsi: normalizeText(input.deskripsi, "deskripsi", errors)
  };

  if (!data.nama && !errors.nama) errors.nama = "Nama produk wajib diisi.";
  else if (data.nama.length > 120) errors.nama = "Nama maksimal 120 karakter.";

  if (!data.kategori && !errors.kategori) errors.kategori = "Kategori wajib diisi.";
  else if (data.kategori.length > 80) errors.kategori = "Kategori maksimal 80 karakter.";

  if (data.harga === null) {
    errors.harga = `Harga harus berupa angka nol hingga ${MAX_HARGA} dengan maksimal 2 angka desimal.`;
  }

  if (!data.deskripsi && !errors.deskripsi) errors.deskripsi = "Deskripsi wajib diisi.";

  return { data, errors };
}

module.exports = { MAX_HARGA, validateProduk };
