import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const geminiConfig = require("../../config/gemini.js");
const originalGetGeminiClient = geminiConfig.getGeminiClient;
const getGeminiClient = vi.fn();
geminiConfig.getGeminiClient = getGeminiClient;
const { generateReply, GeminiServiceError } = require("../../services/geminiService.js");
const { GEMINI_MODEL } = geminiConfig;

describe("geminiService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.GEMINI_SIMULATE_429;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GEMINI_SIMULATE_429;
    geminiConfig.getGeminiClient = originalGetGeminiClient;
  });

  it("sends the supplied prompt to a mocked client and returns actual output text", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const generateContent = vi.fn().mockResolvedValue({
      text: "  Jawaban aksesibilitas  ",
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 }
    });
    getGeminiClient.mockReturnValue({ models: { generateContent } });

    await expect(generateReply({
      message: "Apa itu a11y?",
      systemInstruction: "Jelaskan aksesibilitas."
    })).resolves.toBe("Jawaban aksesibilitas");

    expect(generateContent).toHaveBeenCalledWith({
      model: GEMINI_MODEL,
      contents: "Apa itu a11y?",
      config: {
        systemInstruction: "Jelaskan aksesibilitas.",
        maxOutputTokens: 800,
        temperature: 0.3
      }
    });
  });

  it.each([
    [{ message: " ", systemInstruction: "aturan" }, "Pertanyaan tidak boleh kosong."],
    [{ message: "a11y", systemInstruction: "" }, "System Instruction tidak tersedia."]
  ])("rejects invalid input before obtaining an API client", async (input, message) => {
    await expect(generateReply(input)).rejects.toMatchObject({
      name: "GeminiServiceError",
      statusCode: 400,
      publicMessage: message
    });
    expect(getGeminiClient).not.toHaveBeenCalled();
  });

  it("returns a safe service error when no API key is configured", async () => {
    const missingKey = Object.assign(new Error("missing"), { code: "GEMINI_API_KEY_MISSING" });
    getGeminiClient.mockImplementation(() => { throw missingKey; });

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toBeInstanceOf(GeminiServiceError);
    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({ statusCode: 503, publicMessage: "API Key Gemini belum dikonfigurasi di server." });
  });

  it("rejects empty model output with a 502 service error", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    getGeminiClient.mockReturnValue({
      models: { generateContent: vi.fn().mockResolvedValue({ text: "  " }) }
    });

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({ statusCode: 502, publicMessage: "Gemini tidak menghasilkan jawaban. Silakan coba lagi." });
  });

  it("maps provider errors to safe statuses and redacts credentials from logs", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const secret = "abcdefghijklmnopqrstuvwxyz";
    const error = Object.assign(new Error(`provider rejected Bearer ${secret}`), { status: 429 });
    const generateContent = vi.fn().mockRejectedValue(error);
    getGeminiClient.mockReturnValue({ models: { generateContent } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({
        statusCode: 429,
        publicMessage: "Batas permintaan Gemini tercapai. Silakan coba beberapa saat lagi."
      });
    expect(log.mock.calls.flat().join(" ")).not.toContain(secret);
    expect(log.mock.calls.flat().join(" ")).toContain("Bearer [REDACTED]");
  });

  it("maps SDK request timeouts (including APIConnectionTimeoutError) to HTTP 504", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const timeout = Object.assign(new Error("request timed out"), {
      name: "APIConnectionTimeoutError"
    });
    getGeminiClient.mockReturnValue({
      models: { generateContent: vi.fn().mockRejectedValue(timeout) }
    });

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({
        statusCode: 504,
        publicMessage: expect.stringContaining("melewati batas waktu")
      });
  });
});
