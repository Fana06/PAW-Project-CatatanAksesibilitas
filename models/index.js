/**
 * Titik masuk seluruh model aplikasi (`models/index.js`).
 *
 * Menyatukan koneksi Sequelize beserta definisi model database (`Produk`) dan
 * model referensi statis (`PrinsipModel`, `JurnalModel`) agar modul lain cukup
 * mengimpor dari direktori `models`.
 */

const sequelize = require("../config/database");
const Produk = require("./produkModel");
const PrinsipModel = require("./prinsipModel");
const JurnalModel = require("./jurnalModel");

module.exports = { sequelize, Produk, PrinsipModel, JurnalModel };

