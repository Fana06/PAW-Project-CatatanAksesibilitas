const request = require("supertest");
const app = require("../../app");
const Produk = require("../../models/produkModel");
const { validProdukPayload, invalidProdukPayload, mockProdukList } = require("../fixtures/produk");
const { getCsrfToken, loginAsAdmin } = require("../helpers/auth");

const DUMMY_TOKEN = "123456789:DummyTelegramBotTokenForVitestOnly";
const DUMMY_CHAT_ID = "6079833841";

describe("Integration Test - Integrasi Telegram pada /api/produk", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("POST, PUT, DELETE /api/produk mengirim notifikasi Telegram setelah proses DB berhasil", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_CHAT_ID);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 10 } })
    });
    vi.stubGlobal("fetch", fetchMock);

    const admin = await loginAsAdmin(request.agent(app));
    const csrfToken = await getCsrfToken(admin, "/produk");

    const created = {
      id: 10,
      nama: "Checklist Screen Reader",
      kategori: "Panduan",
      harga: 45000,
      deskripsi: "Langkah uji kompatibilitas NVDA dan VoiceOver."
    };
    vi.spyOn(Produk, "create").mockResolvedValueOnce(created);

    await admin
      .post("/api/produk")
      .set("X-CSRF-Token", csrfToken)
      .send(validProdukPayload)
      .expect(201);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].body).toContain("PRODUK BARU DITAMBAHKAN");

    const mockRow = {
      ...mockProdukList[0],
      update: vi.fn().mockImplementation(async function (newData) {
        Object.assign(this, newData);
        return this;
      }),
      destroy: vi.fn().mockResolvedValue(undefined)
    };
    vi.spyOn(Produk, "findByPk").mockResolvedValue(mockRow);

    await admin
      .put("/api/produk/1")
      .set("X-CSRF-Token", csrfToken)
      .send(validProdukPayload)
      .expect(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].body).toContain("DATA PRODUK DIPERBARUI");

    await admin
      .delete("/api/produk/1")
      .set("X-CSRF-Token", csrfToken)
      .expect(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1].body).toContain("PRODUK DIHAPUS");
  });

  it("POST /api/produk tetap sukses (201) meski pengiriman notifikasi Telegram gagal", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_CHAT_ID);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Telegram unreachable")));

    const admin = await loginAsAdmin(request.agent(app));
    const csrfToken = await getCsrfToken(admin, "/produk");
    vi.spyOn(Produk, "create").mockResolvedValueOnce({ id: 15, ...validProdukPayload });

    const res = await admin
      .post("/api/produk")
      .set("X-CSRF-Token", csrfToken)
      .send(validProdukPayload);

    expect(res.status).toBe(201);
    expect(res.body.sukses).toBe(true);
  });

  it("POST /api/produk tidak mengirim notifikasi Telegram bila validasi gagal (400)", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_CHAT_ID);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const admin = await loginAsAdmin(request.agent(app));
    const csrfToken = await getCsrfToken(admin, "/produk");

    await admin
      .post("/api/produk")
      .set("X-CSRF-Token", csrfToken)
      .send(invalidProdukPayload)
      .expect(400);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
