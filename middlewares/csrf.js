const { randomBytes, timingSafeEqual } = require("crypto");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function createCsrfToken() {
  return randomBytes(32).toString("hex");
}

function getCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = createCsrfToken();
  }
  return req.session.csrfToken;
}

function exposeSecurityLocals(req, res, next) {
  res.locals.csrfToken = getCsrfToken(req);
  res.locals.isAdmin = req.session.isAdmin === true;
  next();
}

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const expected = req.session && req.session.csrfToken;
  const submitted =
    req.get("x-csrf-token") ||
    (req.body && typeof req.body._csrf === "string" ? req.body._csrf : "");

  if (
    typeof expected !== "string" ||
    !TOKEN_PATTERN.test(expected) ||
    typeof submitted !== "string" ||
    !TOKEN_PATTERN.test(submitted)
  ) {
    return rejectRequest(req, res);
  }

  const valid = timingSafeEqual(Buffer.from(expected), Buffer.from(submitted));
  if (!valid) return rejectRequest(req, res);

  return next();
}

function rejectRequest(req, res) {
  if (req.originalUrl.startsWith("/api")) {
    return res.status(403).json({ success: false, message: "Token CSRF tidak valid." });
  }
  return res.status(403).send("Permintaan tidak valid. Muat ulang halaman dan coba lagi.");
}

module.exports = {
  createCsrfToken,
  getCsrfToken,
  exposeSecurityLocals,
  csrfProtection
};
