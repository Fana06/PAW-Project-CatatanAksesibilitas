const request = require("supertest");
const app = require("../../app");
const Produk = require("../../models/produkModel");
const geminiService = require("../../services/geminiService");
const { MAX_MESSAGE_LENGTH } = require("../../middlewares/validatechat");
const { mockProdukList } = require("../fixtures/produk");
const { chatMessages, mockAiReply } = require("../fixtures/chat");
const { getCsrfToken } = require("../helpers/auth");

describe("Integration Test - Fitur Chat AI (/api/chat)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("POST /api/chat memproses pertanyaan aksesibilitas dari route hingga Gemini service (200)", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    vi.spyOn(Produk, "findAll").mockResolvedValue(mockProdukList);
    const geminiSpy = vi.spyOn(geminiService, "generateReply").mockResolvedValue(mockAiReply);

    const res = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.validStrong });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { reply: mockAiReply }
    });
    expect(geminiSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: chatMessages.validStrong,
        systemInstruction: expect.stringContaining("Template Audit WCAG 2.1")
      })
    );
  });

  it("POST /api/chat menerapkan batas 4.000 karakter pada input chat", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    const geminiSpy = vi.spyOn(geminiService, "generateReply").mockResolvedValue(mockAiReply);
    vi.spyOn(Produk, "findAll").mockResolvedValue([]);

    const resKosong = await user.post("/api/chat").set("X-CSRF-Token", csrfToken).send({ message: "   " });
    expect(resKosong.status).toBe(400);
    expect(resKosong.body.success).toBe(false);

    const resNonString = await user.post("/api/chat").set("X-CSRF-Token", csrfToken).send({ message: 123 });
    expect(resNonString.status).toBe(400);

    const suffix = " a11y";
    const atLimit = `${"x".repeat(MAX_MESSAGE_LENGTH - suffix.length)}${suffix}`;
    expect(atLimit).toHaveLength(MAX_MESSAGE_LENGTH);
    const resBatas = await user.post("/api/chat").set("X-CSRF-Token", csrfToken).send({ message: atLimit });
    expect(resBatas.status).toBe(200);
    expect(geminiSpy).toHaveBeenCalledOnce();

    const resPanjang = await user.post("/api/chat").set("X-CSRF-Token", csrfToken)
      .send({ message: `${atLimit}x` });
    expect(resPanjang.status).toBe(400);
    expect(resPanjang.body.message).toContain("Maksimal 4000 karakter");
    expect(geminiSpy).toHaveBeenCalledOnce();
  });

  it("POST /api/chat menolak pesan off-topic dan prompt injection lewat guardrail tanpa memanggil Gemini", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const geminiSpy = vi.spyOn(geminiService, "generateReply");

    const resOffTopic = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.offTopic });
    expect(resOffTopic.status).toBe(200);
    expect(resOffTopic.body.success).toBe(true);
    expect(resOffTopic.body.data.reply).toContain("Catatan Aksesibilitas Web");

    const resInjection = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.injectionEn });
    expect(resInjection.status).toBe(200);
    expect(resInjection.body.data.reply).toContain("mengubah atau mengungkap aturan sistem");

    expect(geminiSpy).not.toHaveBeenCalled();
  });

  it("POST /api/chat tetap berjalan (200) walau database produk gagal diakses", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(Produk, "findAll").mockRejectedValue(new Error("DB offline"));
    const geminiSpy = vi.spyOn(geminiService, "generateReply").mockResolvedValue(mockAiReply);

    const res = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.validStrong });

    expect(res.status).toBe(200);
    expect(geminiSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('status="tidak_tersedia"')
      })
    );
  });

  it("POST /api/chat meneruskan status 429 saat kuota Gemini tercapai", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    vi.spyOn(Produk, "findAll").mockResolvedValue([]);
    vi.spyOn(geminiService, "generateReply").mockRejectedValue(
      new geminiService.GeminiServiceError(429, "Batas permintaan Gemini tercapai.")
    );

    const res = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.validStrong });

    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      success: false,
      message: "Batas permintaan Gemini tercapai."
    });
  });

  it("POST /api/chat meneruskan timeout Gemini sebagai HTTP 504", async () => {
    const user = request.agent(app);
    const csrfToken = await getCsrfToken(user, "/assistant");
    vi.spyOn(Produk, "findAll").mockResolvedValue([]);
    vi.spyOn(geminiService, "generateReply").mockRejectedValue(
      new geminiService.GeminiServiceError(
        504,
        "Permintaan ke Gemini melewati batas waktu. Silakan coba lagi."
      )
    );

    const res = await user
      .post("/api/chat")
      .set("X-CSRF-Token", csrfToken)
      .send({ message: chatMessages.validStrong });

    expect(res.status).toBe(504);
    expect(res.body).toEqual({
      success: false,
      message: "Permintaan ke Gemini melewati batas waktu. Silakan coba lagi."
    });
  });
});