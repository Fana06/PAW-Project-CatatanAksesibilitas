/**
 * Controller halaman antarmuka AI Accessibility Assistant (`/assistant`).
 */

const config = require("../config");
const anggota = require("../utils/dataTim");
const { MAX_MESSAGE_LENGTH } = require("../utils/chatConstants");

/**
 * Merender halaman percakapan AI Accessibility Assistant.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
exports.index = (req, res) => {
  res.render("assistant", {
    judul: `${config.appName} | AI Assistant`,
    activePage: "assistant",
    maxMessageLength: MAX_MESSAGE_LENGTH,
    anggota
  });
};