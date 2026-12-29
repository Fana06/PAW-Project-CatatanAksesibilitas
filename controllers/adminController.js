/**
 * Controller autentikasi administrator (`controllers/adminController.js`).
 * Mengelola halaman login admin, verifikasi password bcrypt dengan regenerasi sesi,
 * serta logout admin yang dilindungi CSRF.
 */

const bcrypt = require("bcryptjs");
const { createCsrfToken } = require("../middlewares/csrf");
const { SESSION_COOKIE_NAME } = require("../middlewares/session");
const config = require("../config");
const anggota = require("../utils/dataTim");
const appLogger = require("../utils/logger");

function renderLogin(res, status, error = null, loggedOut = false) {
  return res.status(status).render("admin/login", {
    judul: `${config.appName} | Admin Login`,
    activePage: "login",
    error,
    loggedOut,
    anggota
  });
}

/**
 * Menampilkan halaman form login admin atau mengarahkan ke `/produk` jika sudah login.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {void}
 */
exports.loginPage = (req, res) => {
  if (req.session.isAdmin === true) return res.redirect("/produk");
  return renderLogin(res, 200, null, req.query.loggedOut === "1");
};

/**
 * Memverifikasi kredensial admin dan merotasi session ID saat login berhasil.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 * @returns {Promise<void>}
 */
exports.login = async (req, res, next) => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD_HASH } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD_HASH) {
    appLogger.warn("ADMIN", "Login ditolak: konfigurasi ADMIN_USERNAME atau ADMIN_PASSWORD_HASH belum lengkap.");
    return renderLogin(res, 503, "Login admin belum dikonfigurasi di server.");
  }

  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string") {
    appLogger.warn("ADMIN", "Login ditolak: username atau password tidak berupa teks.");
    return renderLogin(res, 400, "Username dan password wajib diisi.");
  }

  let validPassword;
  try {
    validPassword =
      username === ADMIN_USERNAME &&
      await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
  } catch (error) {
    appLogger.error("ADMIN", `Gagal memverifikasi hash password admin: ${error.message}`);
    return renderLogin(res, 503, "Login admin belum dapat digunakan.");
  }

  if (!validPassword) {
    appLogger.warn("ADMIN", "Login admin gagal: username atau password tidak valid.");
    return renderLogin(res, 401, "Username atau password tidak valid.");
  }

  req.session.regenerate((error) => {
    if (error) return next(error);

    req.session.isAdmin = true;
    req.session.csrfToken = createCsrfToken();
    req.session.save((saveError) => {
      if (saveError) return next(saveError);
      appLogger.info("ADMIN", "Admin berhasil login dan sesi baru dibuat.");
      return res.redirect("/produk");
    });
  });
};

exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    appLogger.info("ADMIN", "Admin logout dan sesi dihapus.");
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return res.redirect("/admin/login?loggedOut=1");
  });
};
