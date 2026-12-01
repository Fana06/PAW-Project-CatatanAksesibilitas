const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: [
        "controllers/apiController.js",
        "controllers/chatController.js",
        "middlewares/validatechat.js",
        "services/chatContextService.js",
        "services/chatGuardrail.js",
        "services/geminiService.js",
        "utils/validateProduk.js"
      ],
      reporter: ["text", "html", "lcov"]
    }
  }
});
