/**
 * Shared service katalog produk (`services/produkService.js`).
 *
 * Memusatkan seluruh operasi query, validasi, pencarian, dan ringkasan produk
 * (prinsip DRY) untuk dipakai bersama oleh `homeController`, `apiController`,
 * `chatContextService`, dan `telegramService`.
 */

const Produk = require("../models/produkModel");
const { validateProduk } = require("../utils/validateProduk");
const { formatRupiah } = require("../utils/format");

/**
 * Mengonversi nilai mentah menjadi ID bilangan bulat positif atau `null` bila invalid.
 *
 * @param {unknown} value
 * @returns {number|null}
 */
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Mengonversi instance Sequelize menjadi objek JavaScript biasa secara aman.
 *
 * @param {object|null} row
 * @returns {object|null}
 */
function toPlainProduk(row) {
  if (!row) return null;
  return typeof row.get === "function" ? row.get({ plain: true }) : row;
}

/**
 * Mengambil daftar produk dari database dengan opsi batas dan urutan.
 *
 * @param {{ limit?: number, order?: Array }} [options]
 * @returns {Promise<object[]>}
 */
async function listProduk({ limit, order = [["id", "ASC"]] } = {}) {
  const options = { order };
  if (Number.isInteger(limit) && limit > 0) {
    options.limit = limit;
  }
  return Produk.findAll(options);
}

/**
 * Mengambil satu produk berdasarkan ID dengan validasi format dan keberadaan data.
 *
 * @param {unknown} rawId
 * @returns {Promise<{ status: "ok"|"invalid_id"|"not_found", id: number|null, data: object|null }>}
 */
async function getProdukById(rawId) {
  const id = parseId(rawId);
  if (!id) {
    return { status: "invalid_id", id: null, data: null };
  }

  const data = await Produk.findByPk(id);
  if (!data) {
    return { status: "not_found", id, data: null };
  }

  return { status: "ok", id, data };
}

/**
 * Mencari produk berdasarkan kata kunci pada nama, kategori, atau deskripsi.
 *
 * @param {string} keyword
 * @param {{ limit?: number }} [options]
 * @returns {Promise<object[]>}
 */
async function searchProduk(keyword, { limit = 10 } = {}) {
  const query = String(keyword || "").trim().toLowerCase();
  if (!query) return [];

  const all = await listProduk();
  return all
    .map(toPlainProduk)
    .filter((item) => {
      const nama = String(item?.nama || "").toLowerCase();
      const kategori = String(item?.kategori || "").toLowerCase();
      const deskripsi = String(item?.deskripsi || "").toLowerCase();
      return nama.includes(query) || kategori.includes(query) || deskripsi.includes(query);
    })
    .slice(0, limit);
}

/**
 * Memvalidasi payload lalu menyimpan produk baru ke database.
 *
 * @param {object} payload
 * @returns {Promise<{ status: "ok"|"validation_error", errors: object, data: object|null }>}
 */
async function createProduk(payload) {
  const { data, errors } = validateProduk(payload);
  if (Object.keys(errors).length) {
    return { status: "validation_error", errors, data: null };
  }

  const created = await Produk.create(data);
  return { status: "ok", errors: {}, data: created };
}

/**
 * Memperbarui produk berdasarkan ID setelah memvalidasi ID, keberadaan data, dan payload.
 *
 * @param {unknown} rawId
 * @param {object} payload
 * @returns {Promise<{ status: string, id: number|null, errors?: object, data: object|null }>}
 */
async function updateProduk(rawId, payload) {
  const existing = await getProdukById(rawId);
  if (existing.status !== "ok") {
    return existing;
  }

  const { data, errors } = validateProduk(payload);
  if (Object.keys(errors).length) {
    return { status: "validation_error", id: existing.id, errors, data: null };
  }

  await existing.data.update(data);
  return { status: "ok", id: existing.id, errors: {}, data: existing.data };
}

/**
 * Menghapus produk berdasarkan ID dan mengembalikan snapshot datanya untuk notifikasi.
 *
 * @param {unknown} rawId
 * @returns {Promise<{ status: string, id: number|null, data: object|null }>}
 */
async function deleteProduk(rawId) {
  const existing = await getProdukById(rawId);
  if (existing.status !== "ok") {
    return existing;
  }

  const plain = toPlainProduk(existing.data);
  const snapshot = {
    id: plain?.id ?? existing.id,
    nama: plain?.nama ?? "",
    kategori: plain?.kategori ?? "",
    harga: plain?.harga ?? 0,
    deskripsi: plain?.deskripsi ?? ""
  };

  await existing.data.destroy();
  return { status: "ok", id: existing.id, data: snapshot };
}

/**
 * Mengambil ringkasan jumlah produk dan daftar kategori unik dari database.
 *
 * @returns {Promise<{ totalProduk: number, daftarKategori: string[], items: object[] }>}
 */
async function getProdukSummary() {
  const rows = await listProduk();
  const items = rows.map(toPlainProduk);
  const kategoriSet = new Set(items.map((item) => item?.kategori).filter(Boolean));

  return {
    totalProduk: items.length,
    daftarKategori: [...kategoriSet],
    items
  };
}

module.exports = {
  parseId,
  toPlainProduk,
  formatRupiah,
  listProduk,
  getProdukById,
  searchProduk,
  createProduk,
  updateProduk,
  deleteProduk,
  getProdukSummary
};
