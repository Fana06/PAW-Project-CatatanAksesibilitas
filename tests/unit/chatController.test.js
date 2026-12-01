import { afterEach, describe, expect, it, vi } from "vitest";
import chatController from "../../controllers/chatController.js";
import guardrail from "../../services/chatGuardrail.js";

const { createChatHandler } = chatController;

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

describe("chatController", () => {
  afterEach(() => vi.restoreAllMocks());

  it("builds context, calls the model with the accepted message, and returns a redacted reply", async () => {
    const buildChatContext = vi.fn().mockResolvedValue({ systemInstruction: "aturan sistem" });
    const generateReply = vi.fn().mockResolvedValue(`Kredensial: AIza${"A".repeat(35)}`);
    const handler = createChatHandler({
      guardrail,
      contextService: { buildChatContext },
      loadGeminiService: () => ({ generateReply })
    });
    const res = response();

    await handler({ body: { message: "Apa itu aksesibilitas?" } }, res);

    expect(buildChatContext).toHaveBeenCalledOnce();
    expect(generateReply).toHaveBeenCalledWith({
      message: "Apa itu aksesibilitas?",
      systemInstruction: "aturan sistem"
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { reply: "Kredensial: [disembunyikan]" }
    });
  });

  it("returns 400 for invalid input without loading context or Gemini", async () => {
    const buildChatContext = vi.fn();
    const loadGeminiService = vi.fn();
    const handler = createChatHandler({
      contextService: { buildChatContext },
      loadGeminiService
    });
    const res = response();

    await handler({ body: { message: " " } }, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ success: false, message: "Pertanyaan tidak boleh kosong." });
    expect(buildChatContext).not.toHaveBeenCalled();
    expect(loadGeminiService).not.toHaveBeenCalled();
  });

  it("returns a polite successful reply for guardrail rejections without requesting Gemini", async () => {
    const loadGeminiService = vi.fn();
    const handler = createChatHandler({ loadGeminiService });
    const res = response();

    await handler({ body: { message: "Bagaimana cuaca hari ini?" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reply).toContain("hanya dapat membantu topik Catatan Aksesibilitas Web");
    expect(loadGeminiService).not.toHaveBeenCalled();
  });

  it("maps service errors and empty responses to their intended HTTP contracts", async () => {
    const serviceError = Object.assign(new Error("internal"), {
      statusCode: 429,
      publicMessage: "Terlalu banyak permintaan."
    });
    const serviceHandler = createChatHandler({
      contextService: { buildChatContext: vi.fn().mockResolvedValue({ systemInstruction: "aturan" }) },
      loadGeminiService: () => ({ generateReply: vi.fn().mockRejectedValue(serviceError) })
    });
    const errorResponse = response();
    await serviceHandler({ body: { message: "Apa itu WCAG?" } }, errorResponse);
    expect(errorResponse.statusCode).toBe(429);
    expect(errorResponse.body).toEqual({ success: false, message: "Terlalu banyak permintaan." });

    const emptyHandler = createChatHandler({
      contextService: { buildChatContext: vi.fn().mockResolvedValue({ systemInstruction: "aturan" }) },
      loadGeminiService: () => ({ generateReply: vi.fn().mockResolvedValue("  ") })
    });
    const emptyResponse = response();
    await emptyHandler({ body: { message: "Apa itu WCAG?" } }, emptyResponse);
    expect(emptyResponse.statusCode).toBe(502);
    expect(emptyResponse.body.success).toBe(false);
  });

  it("returns 500 for unexpected failures and 503 for unavailable Gemini module", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failedContext = createChatHandler({
      contextService: { buildChatContext: vi.fn().mockRejectedValue(new Error("context failure")) }
    });
    const contextResponse = response();
    await failedContext({ body: { message: "Apa itu WCAG?" } }, contextResponse);
    expect(contextResponse.statusCode).toBe(500);
    expect(contextResponse.body).toEqual({
      success: false,
      message: "Terjadi kesalahan pada server. Silakan coba lagi nanti."
    });

    const missingModule = Object.assign(new Error("missing"), { code: "MODULE_NOT_FOUND" });
    const failedLoad = createChatHandler({
      loadGeminiService: () => { throw missingModule; }
    });
    const unavailableResponse = response();
    await failedLoad({ body: { message: "Apa itu WCAG?" } }, unavailableResponse);
    expect(unavailableResponse.statusCode).toBe(503);
    expect(unavailableResponse.body.success).toBe(false);
    expect(log).toHaveBeenCalled();
  });
});
