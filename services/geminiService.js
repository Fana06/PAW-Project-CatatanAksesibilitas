const {
  getGeminiClient,
  GEMINI_MODEL,
  GEMINI_FALLBACK_MODELS = []
} = require("../config/gemini");
const { redactSecrets } = require("../utils/redactSecrets");
const appLogger = require("../utils/logger");

class GeminiServiceError extends Error {
  constructor(statusCode, publicMessage) {
    super(publicMessage);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
  }
}

// Mengambil HTTP status dari error SDK.
function getStatusCode(error) {
  const candidates = [
    error?.status,
    error?.statusCode,
    error?.response?.status,
    error?.error?.code
  ];

  for (const candidate of candidates) {
    const status = Number(candidate);

    if (Number.isInteger(status) && status >= 400 && status <= 599) {
      return status;
    }
  }

  const match = String(error?.message || "").match(/\b([45]\d{2})\b/);
  return match ? Number(match[1]) : 0;
}

// Mendeteksi timeout dari Fetch, Node network, maupun wrapper error SDK @google/genai.
function isTimeoutError(error) {
  const causes = [error, error?.cause].filter(Boolean);

  return causes.some((cause) =>
    [
      "RequestTimeoutError",
      "TimeoutError",
      "AbortError",
      "APIConnectionTimeoutError",
      "ContinuationTimeoutError"
    ].includes(cause.name) ||
    [
      "ETIMEDOUT",
      "ESOCKETTIMEDOUT",
      "ECONNABORTED",
      "UND_ERR_CONNECT_TIMEOUT",
      "UND_ERR_HEADERS_TIMEOUT",
      "UND_ERR_BODY_TIMEOUT"
    ].includes(cause.code) ||
    /\btimed?\s*out\b/i.test(String(cause.message || ""))
  );
}

// Pesan aman yang dikembalikan kepada frontend.
function getPublicErrorMessage(status) {
  if (status === 400) {
    return "Gemini menolak format request. Periksa model dan konfigurasi request.";
  }

  if (status === 401 || status === 403) {
    return "API Key Gemini tidak valid atau tidak memiliki akses.";
  }

  if (status === 404) {
    return "Model Gemini tidak ditemukan. Periksa GEMINI_MODEL.";
  }

  if (status === 429) {
    return "Batas permintaan Gemini tercapai. Silakan coba beberapa saat lagi.";
  }

  if (status >= 500) {
    return "Layanan Gemini sedang bermasalah. Silakan coba lagi nanti.";
  }

  return "Gagal menghubungi Gemini. Periksa konfigurasi dan koneksi internet.";
}

/**
 * Memvalidasi parameter pesan dan system instruction sebelum memanggil SDK Gemini.
 *
 * @param {string} message
 * @param {string} systemInstruction
 * @throws {GeminiServiceError}
 */
function validateGenerateParams(message, systemInstruction) {
  if (typeof message !== "string" || !message.trim()) {
    throw new GeminiServiceError(400, "Pertanyaan tidak boleh kosong.");
  }

  if (typeof systemInstruction !== "string" || !systemInstruction.trim()) {
    throw new GeminiServiceError(400, "System Instruction tidak tersedia.");
  }
}

/**
 * Mengambil client Gemini dan memetakan ketiadaan `GEMINI_API_KEY` ke HTTP 503.
 *
 * @returns {import("@google/genai").GoogleGenAI}
 * @throws {GeminiServiceError}
 */
function loadGeminiClientOrThrow() {
  try {
    return getGeminiClient();
  } catch (error) {
    if (error.code === "GEMINI_API_KEY_MISSING") {
      throw new GeminiServiceError(503, "API Key Gemini belum dikonfigurasi di server.");
    }
    throw error;
  }
}

/**
 * Menyusun daftar model utama dan model cadangan tanpa duplikasi.
 *
 * @returns {string[]}
 */
function getModelCandidates() {
  return [
    GEMINI_MODEL,
    ...GEMINI_FALLBACK_MODELS.filter((model) => model && model !== GEMINI_MODEL)
  ];
}

/**
 * Menjalankan simulasi error kuota 429 bila `GEMINI_SIMULATE_429=true` (pengujian Week 13).
 *
 * @param {number} startedAt
 * @throws {GeminiServiceError}
 */
function simulateQuotaErrorIfEnabled(startedAt) {
  if (process.env.GEMINI_SIMULATE_429 !== "true") return;

  console.log("[GEMINI] Mengirim request...");
  console.log("[GEMINI] Model:", GEMINI_MODEL);
  const quotaError = new Error("Resource has been exhausted (429 simulated).");
  quotaError.status = 429;
  console.error(`[GEMINI] Request gagal dalam ${Date.now() - startedAt} ms. HTTP status:`, 429);
  console.error("[GEMINI] Detail error:", redactSecrets(quotaError.message));
  throw new GeminiServiceError(429, getPublicErrorMessage(429));
}

/**
 * Menangani error satu kali percobaan pemanggilan model Gemini serta memutuskan fallback atau throw.
 *
 * @param {Error} error
 * @param {{ modelName: string, isLastCandidate: boolean, startedAt: number }} context
 * @returns {boolean} `true` bila loop boleh mencoba model fallback berikutnya.
 * @throws {GeminiServiceError}
 */
function shouldRetryWithFallback(error, { modelName, isLastCandidate, startedAt }) {
  if (error instanceof GeminiServiceError) {
    throw error;
  }

  const status = getStatusCode(error);
  const timedOut = isTimeoutError(error) || status === 408;

  if (!timedOut && (status === 503 || status === 404) && !isLastCandidate) {
    console.warn(
      `[GEMINI] Model ${modelName} mengembalikan status ${status}; mencoba model fallback...`
    );
    appLogger.recordOnly(
      "WARN",
      "GEMINI",
      `Model ${modelName} mengembalikan status ${status}; beralih ke fallback.`
    );
    return true;
  }

  const detail = redactSecrets(error?.message || error);
  const reportedStatus = timedOut ? 504 : status || "tidak diketahui";
  const elapsedMs = Date.now() - startedAt;

  console.error(`[GEMINI] Request gagal dalam ${elapsedMs} ms. HTTP status:`, reportedStatus);
  console.error("[GEMINI] Detail error:", detail.slice(0, 1500));
  appLogger.recordOnly(
    "ERROR",
    "GEMINI",
    `Request gagal model=${modelName} dalam ${elapsedMs} ms (HTTP ${reportedStatus}): ${detail.slice(0, 500)}`
  );

  if (timedOut) {
    throw new GeminiServiceError(
      504,
      "Permintaan ke Gemini melewati batas waktu. Silakan coba lagi."
    );
  }

  throw new GeminiServiceError(
    status === 429 ? 429 : status === 503 ? 503 : 502,
    getPublicErrorMessage(status)
  );
}

/**
 * Mengirim pertanyaan pengguna ke Google Gemini dengan fallback model dan pencatatan token/latency.
 *
 * @param {Object} params
 * @param {string} params.message - Pertanyaan pengguna yang sudah lolos guardrail.
 * @param {string} params.systemInstruction - Instruksi sistem dan data referensi.
 * @returns {Promise<string>} Teks balasan Gemini yang telah di-trim.
 */
async function generateReply({ message, systemInstruction }) {
  validateGenerateParams(message, systemInstruction);
  const client = loadGeminiClientOrThrow();

  const startedAt = Date.now();
  simulateQuotaErrorIfEnabled(startedAt);

  const modelCandidates = getModelCandidates();
  let lastError = null;

  for (let i = 0; i < modelCandidates.length; i += 1) {
    const modelName = modelCandidates[i];
    const isLastCandidate = i === modelCandidates.length - 1;

    try {
      console.log("[GEMINI] Mengirim request...");
      console.log("[GEMINI] Model:", modelName);

      const response = await client.models.generateContent({
        model: modelName,
        contents: message.trim(),
        config: {
          systemInstruction: systemInstruction.trim(),
          maxOutputTokens: 800,
          temperature: 0.3
        }
      });

      const latencyMs = Date.now() - startedAt;
      const usage = response?.usageMetadata || {};
      const tokenSummary = `input: ${usage.promptTokenCount ?? "N/A"}, output: ${usage.candidatesTokenCount ?? "N/A"}, total: ${usage.totalTokenCount ?? "N/A"}`;

      console.log(`[GEMINI] Latency: ${latencyMs} ms`);
      console.log(`[GEMINI] Token | ${tokenSummary}`);

      const reply = typeof response?.text === "string" ? response.text.trim() : "";
      if (!reply) {
        console.error("[GEMINI] Response tidak memiliki output teks.");
        appLogger.recordOnly("ERROR", "GEMINI", `Model ${modelName} mengembalikan output teks kosong.`);
        throw new GeminiServiceError(502, "Gemini tidak menghasilkan jawaban. Silakan coba lagi.");
      }

      console.log("[GEMINI] Request berhasil.");
      appLogger.recordOnly("INFO", "GEMINI", `Sukses model=${modelName} latency=${latencyMs} ms (${tokenSummary})`);
      return reply;
    } catch (error) {
      lastError = error;
      shouldRetryWithFallback(error, { modelName, isLastCandidate, startedAt });
    }
  }

  const fallbackStatus = getStatusCode(lastError);
  throw new GeminiServiceError(
    fallbackStatus === 503 ? 503 : 502,
    getPublicErrorMessage(fallbackStatus)
  );
}

module.exports = {
  generateReply,
  GeminiServiceError
};
