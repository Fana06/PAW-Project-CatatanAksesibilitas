module.exports = function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin === true) return next();

  if (req.originalUrl.startsWith("/api")) {
    return res.status(401).json({
      success: false,
      message: "Autentikasi admin diperlukan."
    });
  }

  return res.redirect("/admin/login");
};
