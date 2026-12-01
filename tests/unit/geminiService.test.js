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
  });

  afterEach(() => {
    vi.restoreAllMocks();
    geminiConfig.getGeminiClient = originalGetGeminiClient;
  });

  it("sends the supplied prompt to a mocked client and returns actual output text", async () => {
    const create = vi.fn().mockResolvedValue({ output_text: "  Jawaban aksesibilitas  " });
    getGeminiClient.mockReturnValue({ interactions: { create } });

    await expect(generateReply({
      message: "Apa itu a11y?",
      systemInstruction: "Jelaskan aksesibilitas."
    })).resolves.toBe("Jawaban aksesibilitas");

    expect(create).toHaveBeenCalledWith({
      model: GEMINI_MODEL,
      input: "Apa itu a11y?",
      system_instruction: "Jelaskan aksesibilitas."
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
    getGeminiClient.mockReturnValue({
      interactions: { create: vi.fn().mockResolvedValue({ output_text: "  " }) }
    });

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({ statusCode: 502, publicMessage: "Gemini tidak menghasilkan jawaban. Silakan coba lagi." });
  });

  it("maps provider errors to safe statuses and redacts credentials from logs", async () => {
    const secret = "abcdefghijklmnopqrstuvwxyz";
    const error = Object.assign(new Error(`provider rejected Bearer ${secret}`), { status: 429 });
    const create = vi.fn().mockRejectedValue(error);
    getGeminiClient.mockReturnValue({ interactions: { create } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(generateReply({ message: "a11y", systemInstruction: "aturan" }))
      .rejects.toMatchObject({
        statusCode: 429,
        publicMessage: "Batas permintaan Gemini tercapai. Silakan coba beberapa saat lagi."
      });
    expect(log.mock.calls.flat().join(" ")).not.toContain(secret);
    expect(log.mock.calls.flat().join(" ")).toContain("Bearer [REDACTED]");
  });
});
