const session = require("express-session");

const SESSION_COOKIE_NAME = "a11ylab.sid";
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function createSessionMiddleware(secret = process.env.SESSION_SECRET) {
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("SESSION_SECRET must be configured with at least 32 characters.");
  }

  return session({
    name: SESSION_COOKIE_NAME,
    secret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_MAX_AGE_MS
    }
  });
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  createSessionMiddleware
};
