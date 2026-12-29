const Produk = require("../../../models/produkModel");
const telegramService = require("../../../services/telegramService");
const { mockProdukList } = require("../../fixtures/produk");

const DUMMY_TOKEN = "123456789:DummyTelegramBotTokenForVitestOnly";
const DUMMY_ADMIN_CHAT_ID = "6079833841";

describe("Unit Test - telegramService", () => {
  afterEach(() => {
    telegramService.resetPollingStateForTest();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("memvalidasi chat ID admin dan menyensor token bot dari log", () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_ADMIN_CHAT_ID);

    expect(telegramService.isAuthorizedAdmin("6079833841", "6079833841")).toBe(true);
    expect(telegramService.isAuthorizedAdmin("999999", "999999")).toBe(false);

    const sanitized = telegramService.sanitizeTelegramLog(
      `Request ke https://api.telegram.org/bot${DUMMY_TOKEN}/sendMessage gagal`
    );
    expect(sanitized).not.toContain(DUMMY_TOKEN);
    expect(sanitized).toContain("[REDACTED]");
  });

  it("notifyProdukActivity melewati pengiriman bila env Telegram belum diisi", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    vi.stubEnv("TELEGRAM_CHAT_ID", "");

    const res = await telegramService.notifyProdukActivity("tambah", mockProdukList[0]);
    expect(res).toEqual({ sent: false, reason: "not_configured" });
  });

  it("notifyProdukActivity mengirim pesan dengan format jelas dan tetap aman saat API gagal", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_ADMIN_CHAT_ID);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: { message_id: 1 } })
    });
    vi.stubGlobal("fetch", fetchMock);

    const ok = await telegramService.notifyProdukActivity("tambah", mockProdukList[0]);
    expect(ok).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.telegram.org/bot${DUMMY_TOKEN}/sendMessage`,
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("PRODUK BARU DITAMBAHKAN")
      })
    );

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error(`network error on bot${DUMMY_TOKEN}`))
    );

    const failed = await telegramService.notifyProdukActivity("hapus", mockProdukList[0]);
    expect(failed).toEqual({ sent: false, reason: "send_failed" });
    expect(warnSpy.mock.calls.flat().join(" ")).not.toContain(DUMMY_TOKEN);
  });

  it("memproses command /start, /produk, /detail, /cari, /status, dan /hapus serta membatasi non-admin", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_ADMIN_CHAT_ID);

    vi.spyOn(Produk, "findAll").mockResolvedValue(mockProdukList);
    vi.spyOn(Produk, "findByPk").mockResolvedValue(mockProdukList[0]);

    const nonAdminStart = await telegramService.processCommand("/start", {
      chatId: "111",
      userId: "111"
    });
    expect(nonAdminStart).toContain("hanya dapat dijalankan oleh admin terdaftar");

    const nonAdminProduk = await telegramService.processCommand("/produk", {
      chatId: "111",
      userId: "111"
    });
    expect(nonAdminProduk).toContain("Akses ditolak");

    const listReply = await telegramService.processCommand("/produk@project_cabot", {
      chatId: DUMMY_ADMIN_CHAT_ID,
      userId: DUMMY_ADMIN_CHAT_ID
    });
    expect(listReply).toContain("DAFTAR PRODUK (2 total)");
    expect(listReply).toContain("Template Audit WCAG 2.1");

    const detailReply = await telegramService.processCommand("/detail 1", {
      chatId: DUMMY_ADMIN_CHAT_ID,
      userId: DUMMY_ADMIN_CHAT_ID
    });
    expect(detailReply).toContain("DETAIL PRODUK #1");
    expect(detailReply).toContain("50.000");

    const searchReply = await telegramService.processCommand("/cari semantic", {
      chatId: DUMMY_ADMIN_CHAT_ID,
      userId: DUMMY_ADMIN_CHAT_ID
    });
    expect(searchReply).toContain("Panduan Semantic HTML");

    const statusReply = await telegramService.processCommand("/status", {
      chatId: DUMMY_ADMIN_CHAT_ID,
      userId: DUMMY_ADMIN_CHAT_ID
    });
    expect(statusReply).toContain("Total Produk: 2");

    const destroyMock = vi.fn().mockResolvedValue(undefined);
    Produk.findByPk.mockResolvedValueOnce({ ...mockProdukList[0], destroy: destroyMock });
    const deleteReply = await telegramService.processCommand("/hapus 1", {
      chatId: DUMMY_ADMIN_CHAT_ID,
      userId: DUMMY_ADMIN_CHAT_ID
    });
    expect(destroyMock).toHaveBeenCalledOnce();
    expect(deleteReply).toContain("PRODUK BERHASIL DIHAPUS VIA TELEGRAM");
  });

  it("pollOnce memproses update dari getUpdates, memperbarui offset, dan membalas lewat sendMessage", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", DUMMY_TOKEN);
    vi.stubEnv("TELEGRAM_CHAT_ID", DUMMY_ADMIN_CHAT_ID);
    vi.spyOn(Produk, "findAll").mockResolvedValue(mockProdukList);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          result: [
            {
              update_id: 501,
              message: {
                chat: { id: Number(DUMMY_ADMIN_CHAT_ID) },
                from: { id: Number(DUMMY_ADMIN_CHAT_ID) },
                text: "/produk"
              }
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 77 } })
      });

    vi.stubGlobal("fetch", fetchMock);

    const pollResult = await telegramService.pollOnce({ offset: 0, timeoutSeconds: 1 });
    expect(pollResult).toEqual({ count: 1, nextOffset: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].body).toContain("Template Audit WCAG 2.1");
  });
});
