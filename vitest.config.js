const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globals: true,
    setupFiles: ["./tests/setup/test-setup.js"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: [
        "controllers/apiController.js",
        "controllers/chatController.js",
        "middlewares/logger.js",
        "middlewares/validatechat.js",
        "services/chatContextService.js",
        "services/chatGuardrail.js",
        "services/geminiService.js",
        "utils/dataTim.js",
        "utils/format.js",
        "utils/validateProduk.js",
        "routes/api.js",
        "routes/index.js"
      ],
      reporter: ["text", "html", "lcov"]
    }
  }
});
