/**
 * Controller halaman katalog dan form CRUD produk (`/produk*`).
 */

const config = require("../config");
const anggota = require("../utils/dataTim");

/**
 * Menampilkan halaman katalog produk (`/produk`).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
exports.index = (req, res) => {
  res.render("produk/index", {
    judul: `${config.appName} | Kelola Produk`,
    activePage: "products",
    pesan: req.query.pesan || null,
    anggota
  });
};

/**
 * Menampilkan form tambah produk untuk admin (`/produk/tambah`).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
exports.tambah = (req, res) => {
  res.render("produk/form", {
    judul: `${config.appName} | Tambah Produk`,
    activePage: "products",
    mode: "tambah",
    id: "",
    anggota
  });
};

/**
 * Menampilkan form ubah produk berdasarkan ID untuk admin (`/produk/:id/edit`).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
exports.edit = (req, res) => {
  res.render("produk/form", {
    judul: `${config.appName} | Edit Produk`,
    activePage: "products",
    mode: "edit",
    id: req.params.id,
    anggota
  });
};
