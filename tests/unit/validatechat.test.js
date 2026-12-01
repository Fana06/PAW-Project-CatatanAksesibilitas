import { describe, expect, it, vi } from "vitest";
import validateChat from "../../middlewares/validatechat.js";
import chatConstants from "../../utils/chatConstants.js";

const { MAX_MESSAGE_LENGTH } = chatConstants;

function runMiddleware(message) {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis()
  };
  const next = vi.fn();

  validateChat({ body: { message } }, res, next);
  return { res, next };
}

describe("validateChat", () => {
  it("accepts non-empty text at the shared 4,000-character limit", () => {
    const { res, next } = runMiddleware("x".repeat(MAX_MESSAGE_LENGTH));

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("rejects text above 4,000 characters with a 400 JSON response", () => {
    const { res, next } = runMiddleware("x".repeat(MAX_MESSAGE_LENGTH + 1));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Pertanyaan terlalu panjang. Maksimal 4000 karakter."
    });
    expect(next).not.toHaveBeenCalled();
  });

  it.each(["", " \n\t "])("rejects empty message %j", (message) => {
    const { res, next } = runMiddleware(message);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Pertanyaan tidak boleh kosong."
    });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([undefined, null, 123, {}, ["teks"]])("rejects non-string input %j", (message) => {
    const { res, next } = runMiddleware(message);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Pertanyaan harus berupa teks."
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("counts Unicode code points as characters", () => {
    const { res, next } = runMiddleware("😀".repeat(MAX_MESSAGE_LENGTH));
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
});
