/**
 * Controller halaman publik utama (`/` dan `/ulasan`).
 */

const produkService = require("../services/produkService");
const PrinsipModel = require("../models/prinsipModel");
const JurnalModel = require("../models/jurnalModel");
const config = require("../config");
const anggota = require("../utils/dataTim");

/**
 * Merender halaman beranda `/` beserta daftar prinsip POUR dan maksimal 3 produk awal.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 */
exports.index = async (req, res, next) => {
  try {
    const produk = await produkService.listProduk({ limit: 3 });

    res.render("index", {
      judul: `${config.appName} | Beranda`,
      activePage: "home",
      prinsip: PrinsipModel.getAll(),
      produk,
      anggota
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Merender halaman ulasan jurnal ilmiah `/ulasan` dari `models/jurnalModel.js`.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {void}
 */
exports.ulasan = (req, res) => {
  res.render("ulasan", {
    judul: `${config.appName} | Ulasan Jurnal`,
    activePage: "review",
    prinsip: PrinsipModel.getAll(),
    jurnal: JurnalModel.getRingkasan(),
    anggota
  });
};
