import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sequelize = require("../../config/database");

function loadFreshGeminiConfig() {
  const configPath = require.resolve("../../config/gemini");
  delete require.cache[configPath];
  return require("../../config/gemini");
}

describe("Gemini configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete require.cache[require.resolve("../../config/gemini")];
  });

  it("applies the 45-second default timeout and single-attempt retry option to GoogleGenAI", () => {
    vi.stubEnv("GEMINI_API_KEY", "test-api-key");
    vi.stubEnv("GEMINI_TIMEOUT_MS", "");
    const { getGeminiClient, GEMINI_TIMEOUT_MS } = loadFreshGeminiConfig();

    expect(GEMINI_TIMEOUT_MS).toBe(45000);
    expect(getGeminiClient().httpOptions.timeout).toBe(45000);
    expect(getGeminiClient().httpOptions.retryOptions).toEqual({ attempts: 1 });
    expect(getGeminiClient().apiKey).toBe("test-api-key");
  });

  it("caps a configured timeout below the frontend timeout", () => {
    vi.stubEnv("GEMINI_API_KEY", "test-api-key");
    vi.stubEnv("GEMINI_TIMEOUT_MS", "120000");
    const { getGeminiClient, GEMINI_TIMEOUT_MS } = loadFreshGeminiConfig();

    expect(GEMINI_TIMEOUT_MS).toBe(90000);
    expect(getGeminiClient().httpOptions.timeout).toBe(90000);
  });
});

describe("PostgreSQL connection limits", () => {
  it("bounds connection, statement, and pool-acquire waits", () => {
    expect(sequelize.options.dialectOptions.connectionTimeoutMillis).toBe(5000);
    expect(sequelize.options.dialectOptions.statement_timeout).toBe(9000);
    expect(sequelize.options.pool.acquire).toBe(10000);
  });
});
