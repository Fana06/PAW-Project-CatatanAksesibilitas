import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Produk = require("../../models/produkModel.js");
const chatContextService = require("../../services/chatContextService.js");
const geminiService = require("../../services/geminiService.js");
const app = require("../../app.js");
let mocks;

const validProduct = {
  nama: "Keyboard aksesibel",
  kategori: "Perangkat",
  harga: 125000,
  deskripsi: "Untuk pengujian aksesibilitas"
};

function storedProduct(id = 1) {
  return { id, ...validProduct };
}

describe("HTTP API integration via Express app", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    mocks = {
      findAll: vi.spyOn(Produk, "findAll").mockResolvedValue([]),
      findByPk: vi.spyOn(Produk, "findByPk").mockResolvedValue(null),
      create: vi.spyOn(Produk, "create"),
      buildChatContext: vi.spyOn(chatContextService, "buildChatContext").mockResolvedValue({
        systemInstruction: "Aturan sistem pengujian."
      }),
      generateReply: vi.spyOn(geminiService, "generateReply").mockResolvedValue("Jawaban aksesibilitas.")
    };
  });

  it("keeps the home, journal, product, assistant, and logger routes operational", async () => {
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
    for (const path of ["/", "/ulasan", "/produk", "/produk/tambah", "/produk/1/edit", "/assistant"]) {
      await request(app).get(path).expect(200).expect("Content-Type", /html/);
    }

    expect(mocks.findAll).toHaveBeenCalledWith({ order: [["id", "ASC"]], limit: 3 });
    expect(consoleLog.mock.calls.some(([line]) => line.startsWith("[LOGGER]"))).toBe(true);

    const assistant = await request(app).get("/assistant").expect(200);
    expect(assistant.text).toContain('maxlength="4000"');
  });

  it("GET /api/status returns status metadata as JSON", async () => {
    const response = await request(app).get("/api/status").expect(200)
      .expect("Content-Type", /json/);

    expect(response.body).toMatchObject({
      status: "ok",
      aplikasi: expect.any(String),
      uptimeDetik: expect.any(Number),
      waktuServer: expect.any(String)
    });
    expect(Number.isNaN(Date.parse(response.body.waktuServer))).toBe(false);
  });

  it("GET /api/produk returns the product array and reports database errors", async () => {
    const rows = [storedProduct(1), storedProduct(2)];
    mocks.findAll.mockResolvedValueOnce(rows);
    const success = await request(app).get("/api/produk").expect(200);
    expect(success.body).toEqual(rows);

    mocks.findAll.mockRejectedValueOnce(new Error("test database failure"));
    const failure = await request(app).get("/api/produk").expect(500);
    expect(failure.body).toEqual({
      sukses: false,
      pesan: "Gagal mengambil data produk."
    });
  });

  it("GET /api/produk/:id returns found product or the appropriate client error", async () => {
    mocks.findByPk.mockResolvedValueOnce(storedProduct(6));
    const success = await request(app).get("/api/produk/6").expect(200);
    expect(success.body).toEqual({ sukses: true, data: storedProduct(6) });

    const invalid = await request(app).get("/api/produk/abc").expect(400);
    expect(invalid.body).toEqual({
      sukses: false,
      pesan: "ID harus berupa angka positif."
    });

    mocks.findByPk.mockResolvedValueOnce(null);
    const missing = await request(app).get("/api/produk/999").expect(404);
    expect(missing.body).toEqual({ sukses: false, pesan: "Produk tidak ditemukan." });
  });

  it("POST /api/produk creates valid data and rejects invalid data", async () => {
    mocks.create.mockResolvedValueOnce(storedProduct(11));
    const success = await request(app).post("/api/produk").send(validProduct).expect(201);
    expect(success.body).toEqual({
      sukses: true,
      pesan: "Produk berhasil ditambahkan.",
      data: storedProduct(11)
    });
    expect(mocks.create).toHaveBeenCalledWith(validProduct);

    const invalid = await request(app).post("/api/produk").send({ nama: "" }).expect(400);
    expect(invalid.body).toMatchObject({
      sukses: false,
      pesan: "Data produk belum lengkap atau tidak valid.",
      errors: {
        nama: expect.any(String),
        kategori: expect.any(String),
        harga: expect.any(String),
        deskripsi: expect.any(String)
      }
    });
    expect(mocks.create).toHaveBeenCalledOnce();
  });

  it("PUT /api/produk/:id updates a product and reports invalid or missing resources", async () => {
    const product = {
      ...storedProduct(12),
      update: vi.fn().mockImplementation(async (data) => Object.assign(product, data))
    };
    mocks.findByPk.mockResolvedValueOnce(product);
    const success = await request(app).put("/api/produk/12").send(validProduct).expect(200);
    expect(success.body).toMatchObject({
      sukses: true,
      pesan: "Produk berhasil diperbarui.",
      data: { id: 12, nama: validProduct.nama }
    });
    expect(product.update).toHaveBeenCalledWith(validProduct);

    const invalidId = await request(app).put("/api/produk/0").send(validProduct).expect(400);
    expect(invalidId.body.sukses).toBe(false);

    mocks.findByPk.mockResolvedValueOnce(null);
    const missing = await request(app).put("/api/produk/13").send(validProduct).expect(404);
    expect(missing.body).toEqual({ sukses: false, pesan: "Produk tidak ditemukan." });
  });

  it("DELETE /api/produk/:id deletes a product and reports invalid or missing resources", async () => {
    const product = { destroy: vi.fn().mockResolvedValue(undefined) };
    mocks.findByPk.mockResolvedValueOnce(product);
    const success = await request(app).delete("/api/produk/21").expect(200);
    expect(success.body).toEqual({
      sukses: true,
      pesan: "Produk berhasil dihapus.",
      data: { id: 21 }
    });
    expect(product.destroy).toHaveBeenCalledOnce();

    const invalidId = await request(app).delete("/api/produk/nope").expect(400);
    expect(invalidId.body.sukses).toBe(false);

    mocks.findByPk.mockResolvedValueOnce(null);
    const missing = await request(app).delete("/api/produk/22").expect(404);
    expect(missing.body).toEqual({ sukses: false, pesan: "Produk tidak ditemukan." });
  });

  it("POST /api/chat uses the mocked context and Gemini service for a successful response", async () => {
    const response = await request(app).post("/api/chat")
      .send({ message: "Apa itu aksesibilitas?" })
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { reply: "Jawaban aksesibilitas." }
    });
    expect(mocks.buildChatContext).toHaveBeenCalledOnce();
    expect(mocks.generateReply).toHaveBeenCalledWith({
      message: "Apa itu aksesibilitas?",
      systemInstruction: "Aturan sistem pengujian."
    });
  });

  it("POST /api/chat enforces empty, non-string, and shared 4,000-character limits", async () => {
    const empty = await request(app).post("/api/chat").send({ message: "  " }).expect(400);
    expect(empty.body).toEqual({ success: false, message: "Pertanyaan tidak boleh kosong." });

    const wrongType = await request(app).post("/api/chat").send({ message: 9 }).expect(400);
    expect(wrongType.body).toEqual({ success: false, message: "Pertanyaan harus berupa teks." });

    const acceptedMessage = `${"x".repeat(4000 - " aksesibilitas".length)} aksesibilitas`;
    expect(acceptedMessage).toHaveLength(4000);
    const withinLimit = await request(app).post("/api/chat").send({ message: acceptedMessage }).expect(200);
    expect(withinLimit.body.success).toBe(true);
    expect(mocks.generateReply).toHaveBeenLastCalledWith({
      message: acceptedMessage,
      systemInstruction: "Aturan sistem pengujian."
    });

    const overLimit = await request(app).post("/api/chat")
      .send({ message: `${acceptedMessage}x` }).expect(400);
    expect(overLimit.body).toEqual({
      success: false,
      message: "Pertanyaan terlalu panjang. Maksimal 4000 karakter."
    });
  });

  it("POST /api/chat returns safe provider failure responses", async () => {
    mocks.generateReply.mockRejectedValueOnce(Object.assign(new Error("provider details"), {
      statusCode: 503,
      publicMessage: "Layanan Gemini sedang bermasalah."
    }));
    const response = await request(app).post("/api/chat")
      .send({ message: "Apa itu WCAG?" }).expect(503);

    expect(response.body).toEqual({
      success: false,
      message: "Layanan Gemini sedang bermasalah."
    });
  });
});
