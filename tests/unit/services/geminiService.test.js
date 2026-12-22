const geminiConfigPath = require.resolve("../../../config/gemini");
const geminiServicePath = require.resolve("../../../services/geminiService");

function loadGeminiServiceWithMock(mockGetGeminiClient, fallbackModels = []) {
  delete require.cache[geminiServicePath];
  require.cache[geminiConfigPath] = {
    id: geminiConfigPath,
    filename: geminiConfigPath,
    loaded: true,
    exports: {
      GEMINI_MODEL: "gemini-test-model",
      GEMINI_FALLBACK_MODELS: fallbackModels,
      getGeminiClient: mockGetGeminiClient
    }
  };
  return require("../../../services/geminiService");
}

describe("Unit Test - geminiService", () => {
  const originalConfigCache = require.cache[geminiConfigPath];

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GEMINI_SIMULATE_429;
    delete require.cache[geminiServicePath];
    if (originalConfigCache) {
      require.cache[geminiConfigPath] = originalConfigCache;
    } else {
      delete require.cache[geminiConfigPath];
    }
  });

  it("melempar GeminiServiceError 400 jika message atau systemInstruction kosong", async () => {
    const { generateReply, GeminiServiceError } = loadGeminiServiceWithMock(vi.fn());

    await expect(
      generateReply({ message: "  ", systemInstruction: "Instruksi" })
    ).rejects.toMatchObject({ name: GeminiServiceError.name, statusCode: 400 });

    await expect(
      generateReply({ message: "Apa itu WCAG?", systemInstruction: "" })
    ).rejects.toMatchObject({ name: GeminiServiceError.name, statusCode: 400 });
  });

  it("melempar status 503 jika GEMINI_API_KEY belum dikonfigurasi", async () => {
    const missingKeyErr = Object.assign(new Error("Missing"), { code: "GEMINI_API_KEY_MISSING" });
    const { generateReply } = loadGeminiServiceWithMock(() => {
      throw missingKeyErr;
    });

    await expect(
      generateReply({ message: "Apa itu WCAG?", systemInstruction: "Instruksi" })
    ).rejects.toMatchObject({ statusCode: 503 });
  });

  it("mengembalikan teks balasan yang sudah di-trim saat request berhasil", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const mockGenerateContent = vi.fn().mockResolvedValue({
      text: "  WCAG adalah standar aksesibilitas.  ",
      usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10, totalTokenCount: 30 }
    });
    const { generateReply } = loadGeminiServiceWithMock(() => ({
      models: { generateContent: mockGenerateContent }
    }));

    const reply = await generateReply({
      message: "Apa itu WCAG?",
      systemInstruction: "Instruksi sistem"
    });

    expect(reply).toBe("WCAG adalah standar aksesibilitas.");
    expect(mockGenerateContent).toHaveBeenCalledWith({
      model: "gemini-test-model",
      contents: "Apa itu WCAG?",
      config: {
        systemInstruction: "Instruksi sistem",
        maxOutputTokens: 800,
        temperature: 0.3
      }
    });
  });

  it("melempar status 502 jika Gemini mengembalikan output kosong", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { generateReply } = loadGeminiServiceWithMock(() => ({
      models: { generateContent: vi.fn().mockResolvedValue({ text: "   " }) }
    }));

    await expect(
      generateReply({ message: "Apa itu WCAG?", systemInstruction: "Instruksi" })
    ).rejects.toMatchObject({ statusCode: 502 });
  });

  it("memetakan timeout SDK ke status 504 tanpa mencatat pesan atau instruksi", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const timeout = Object.assign(new Error("Request timeout"), {
      name: "RequestTimeoutError"
    });
    const { generateReply } = loadGeminiServiceWithMock(() => ({
      models: { generateContent: vi.fn().mockRejectedValue(timeout) }
    }));

    await expect(
      generateReply({
        message: "PERTANYAAN-RAHASIA",
        systemInstruction: "INSTRUKSI-RAHASIA"
      })
    ).rejects.toMatchObject({
      statusCode: 504,
      publicMessage: expect.stringContaining("melewati batas waktu")
    });

    const errorLogs = JSON.stringify(console.error.mock.calls);
    expect(errorLogs).not.toContain("PERTANYAAN-RAHASIA");
    expect(errorLogs).not.toContain("INSTRUKSI-RAHASIA");
  });

  it("memetakan error 429 ke status 429 dan error 401/500 ke status 502", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    const svc429 = loadGeminiServiceWithMock(() => ({
      models: { generateContent: vi.fn().mockRejectedValue({ status: 429, message: "Quota exceeded" }) }
    }));
    await expect(
      svc429.generateReply({ message: "WCAG", systemInstruction: "Sys" })
    ).rejects.toMatchObject({
      statusCode: 429,
      publicMessage: expect.stringContaining("Batas permintaan Gemini tercapai")
    });

    const svc401 = loadGeminiServiceWithMock(() => ({
      models: { generateContent: vi.fn().mockRejectedValue({ status: 401, message: "Unauthorized" }) }
    }));
    await expect(
      svc401.generateReply({ message: "WCAG", systemInstruction: "Sys" })
    ).rejects.toMatchObject({
      statusCode: 502,
      publicMessage: expect.stringContaining("API Key Gemini tidak valid")
    });
  });

  it.each([
    [400, "Gemini menolak format request"],
    [403, "API Key Gemini tidak valid"],
    [404, "Model Gemini tidak ditemukan"]
  ])("mempertahankan pesan aman untuk error Gemini %i", async (status, message) => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { generateReply } = loadGeminiServiceWithMock(() => ({
      models: {
        generateContent: vi.fn().mockRejectedValue({ status, message: "upstream detail" })
      }
    }));

    await expect(
      generateReply({ message: "WCAG", systemInstruction: "Instruksi" })
    ).rejects.toMatchObject({
      statusCode: 502,
      publicMessage: expect.stringContaining(message)
    });
  });

  it("beralih ke model fallback saat model utama mengembalikan 503", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockGenerateContent = vi
      .fn()
      .mockRejectedValueOnce({ status: 503, message: "high demand" })
      .mockResolvedValueOnce({ text: "Jawaban dari model cadangan." });

    const { generateReply } = loadGeminiServiceWithMock(
      () => ({ models: { generateContent: mockGenerateContent } }),
      ["gemini-fallback-model"]
    );

    const reply = await generateReply({ message: "WCAG", systemInstruction: "Instruksi" });
    expect(reply).toBe("Jawaban dari model cadangan.");
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mockGenerateContent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ model: "gemini-fallback-model" })
    );
  });
});
