const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    environment: "node",
    pool: "threads",
    include: ["tests/**/*.test.js"],
    globals: true,
    setupFiles: ["./tests/setup/test-setup.js"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: [
        "config/telegram.js",
        "controllers/adminController.js",
        "controllers/apiController.js",
        "controllers/chatController.js",
        "controllers/monitoringController.js",
        "middlewares/csrf.js",
        "middlewares/logger.js",
        "middlewares/requireAdmin.js",
        "middlewares/session.js",
        "middlewares/validatechat.js",
        "models/index.js",
        "models/jurnalModel.js",
        "models/prinsipModel.js",
        "routes/admin.js",
        "routes/chat.js",
        "services/chatContextService.js",
        "services/chatGuardrail.js",
        "services/geminiService.js",
        "services/metricsService.js",
        "services/produkService.js",
        "services/telegramService.js",
        "utils/chatConstants.js",
        "utils/dataTim.js",
        "utils/format.js",
        "utils/logger.js",
        "utils/redactSecrets.js",
        "utils/validateProduk.js",
        "routes/api.js",
        "routes/index.js",
        "routes/web.js"
      ],
      reporter: ["text", "html", "lcov"]
    }
  }
});
