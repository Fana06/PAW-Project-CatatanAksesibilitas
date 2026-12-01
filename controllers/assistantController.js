const config = require("../config");
const anggota = require("../utils/dataTim");
const { MAX_MESSAGE_LENGTH } = require("../utils/chatConstants");

exports.index = (req, res) => {
  res.render("assistant", {
    judul: `${config.appName} | AI Assistant`,
    activePage: "assistant",
    maxMessageLength: MAX_MESSAGE_LENGTH,
    anggota
  });
};