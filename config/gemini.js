require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_MODEL = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
const GEMINI_FALLBACK_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash"];
const DEFAULT_GEMINI_TIMEOUT_MS = 45000;
const MAX_GEMINI_TIMEOUT_MS = 90000;

function getGeminiTimeoutMs() {
  const configuredTimeout = Number(process.env.GEMINI_TIMEOUT_MS);
  return Number.isFinite(configuredTimeout) && configuredTimeout > 0
    ? Math.min(Math.floor(configuredTimeout), MAX_GEMINI_TIMEOUT_MS)
    : DEFAULT_GEMINI_TIMEOUT_MS;
}

const GEMINI_TIMEOUT_MS = getGeminiTimeoutMs();

let cachedClient = null;
let cachedConfigKey = null;

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    const error = new Error("GEMINI_API_KEY belum dikonfigurasi.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }

  const timeoutMs = getGeminiTimeoutMs();
  const configKey = `${apiKey}|${timeoutMs}`;

  // Buat ulang client hanya jika belum ada, API key berubah, atau timeout berubah.
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: timeoutMs,
        retryOptions: { attempts: 1 }
      }
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

module.exports = {
  getGeminiClient,
  GEMINI_MODEL,
  GEMINI_FALLBACK_MODELS,
  GEMINI_TIMEOUT_MS
};
