const Produk = require("../models/produkModel");
const { validateProduk } = require("../utils/validateProduk");

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toPlainProduk(row) {
  if (!row) return null;
  return typeof row.get === "function" ? row.get({ plain: true }) : row;
}

function formatRupiah(value) {
  const angka = Number(value);
  if (!Number.isFinite(angka)) return "Rp0";
  return `Rp${angka.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
}

async function listProduk({ limit, order = [["id", "ASC"]] } = {}) {
  const options = { order };
  if (Number.isInteger(limit) && limit > 0) {
    options.limit = limit;
  }
  return Produk.findAll(options);
}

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

async function createProduk(payload) {
  const { data, errors } = validateProduk(payload);
  if (Object.keys(errors).length) {
    return { status: "validation_error", errors, data: null };
  }

  const created = await Produk.create(data);
  return { status: "ok", errors: {}, data: created };
}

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
