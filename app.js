require("dotenv").config();

const express = require("express");
const path = require("path");
const config = require("./config");
const logger = require("./middlewares/logger");
const appLogger = require("./utils/logger");
const helmet = require("helmet");
const { createSessionMiddleware } = require("./middlewares/session");
const { exposeSecurityLocals } = require("./middlewares/csrf");
const routes = require("./routes");
const { sequelize } = require("./models");
const telegramService = require("./services/telegramService");

const app = express();
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "https://cdn.jsdelivr.net", "https://fonts.googleapis.com"]
      }
    }
  })
);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(createSessionMiddleware());
app.use(exposeSecurityLocals);
app.use(express.static(path.join(__dirname, "public")));
app.use(logger);
app.use(routes);

app.use((req, res) => {
  appLogger.warn("HTTP", `[${req.requestId || "-"}] 404 Tidak ditemukan: ${req.method} ${req.originalUrl}`);
  if (req.originalUrl.startsWith("/api")) {
    return res.status(404).json({ sukses: false, pesan: "Endpoint tidak ditemukan." });
  }
  return res.status(404).send("Halaman tidak ditemukan.");
});

app.use((error, req, res, next) => {
  const detail = error && error.message ? error.message : String(error ?? "Unknown error");
  appLogger.error("ERROR", `[${req.requestId || "-"}] 500 pada ${req.method} ${req.originalUrl}: ${detail}`);
  if (req.originalUrl.startsWith("/api")) {
    return res.status(500).json({ sukses: false, pesan: "Terjadi kesalahan pada server." });
  }
  return res.status(500).send("Terjadi kesalahan pada server.");
});

async function startServer() {
  try {
    await sequelize.authenticate();
    appLogger.info("DATABASE", "Koneksi PostgreSQL berhasil.");

    await sequelize.sync();
    appLogger.info("DATABASE", "Tabel berhasil diperiksa.");

    const server = app.listen(config.port, () => {
      appLogger.info("SERVER", `${config.appName} berjalan di http://localhost:${config.port}`);
      appLogger.info("SERVER", "Endpoint: /api/status, /api/produk, dan /api/chat");
      telegramService.startPolling();
    });

    const shutdown = () => {
      appLogger.info("SERVER", "Mematikan server dan Telegram polling...");
      telegramService.stopPolling();
      server.close();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    appLogger.error("DATABASE", `Koneksi gagal: ${error.message}`);
    process.exitCode = 1;
  }
}

if (require.main === module) startServer();

module.exports = app;
module.exports.startServer = startServer;
