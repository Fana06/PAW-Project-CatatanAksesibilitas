const { GoogleGenAI } = require("@google/genai");

const GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

let cachedClient = null;
let cachedApiKey = null;

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    const error = new Error("GEMINI_API_KEY belum diisi.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }

  // Buat ulang client hanya jika belum ada atau API key berubah
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

module.exports = {
  getGeminiClient,
  GEMINI_MODEL
};