const bcrypt = require("bcryptjs");
const { createCsrfToken } = require("../middlewares/csrf");
const { SESSION_COOKIE_NAME } = require("../middlewares/session");
const config = require("../config");
const anggota = require("../utils/dataTim");

function renderLogin(res, status, error = null, loggedOut = false) {
  return res.status(status).render("admin/login", {
    judul: `${config.appName} | Admin Login`,
    activePage: "login",
    error,
    loggedOut,
    anggota
  });
}

exports.loginPage = (req, res) => {
  if (req.session.isAdmin === true) return res.redirect("/produk");
  return renderLogin(res, 200, null, req.query.loggedOut === "1");
};

exports.login = async (req, res, next) => {
  const { ADMIN_USERNAME, ADMIN_PASSWORD_HASH } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD_HASH) {
    return renderLogin(res, 503, "Login admin belum dikonfigurasi di server.");
  }

  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string") {
    return renderLogin(res, 400, "Username dan password wajib diisi.");
  }

  let validPassword;
  try {
    validPassword =
      username === ADMIN_USERNAME &&
      await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
  } catch {
    return renderLogin(res, 503, "Login admin belum dapat digunakan.");
  }

  if (!validPassword) {
    return renderLogin(res, 401, "Username atau password tidak valid.");
  }

  req.session.regenerate((error) => {
    if (error) return next(error);

    req.session.isAdmin = true;
    req.session.csrfToken = createCsrfToken();
    req.session.save((saveError) => {
      if (saveError) return next(saveError);
      return res.redirect("/produk");
    });
  });
};

exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return res.redirect("/admin/login?loggedOut=1");
  });
};
