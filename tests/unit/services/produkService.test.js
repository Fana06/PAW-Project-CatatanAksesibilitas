const Produk = require("../../../models/produkModel");
const produkService = require("../../../services/produkService");
const { mockProdukList, validProdukPayload, invalidProdukPayload } = require("../../fixtures/produk");

describe("Unit Test - produkService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parseId dan formatRupiah memvalidasi ID positif serta memformat harga IDR", () => {
    expect(produkService.parseId("12")).toBe(12);
    expect(produkService.parseId("0")).toBeNull();
    expect(produkService.parseId("abc")).toBeNull();
    expect(produkService.formatRupiah(50000)).toContain("50.000");
    expect(produkService.formatRupiah("invalid")).toBe("Rp0");
  });

  it("listProduk memanggil Produk.findAll dengan atau tanpa limit", async () => {
    const spy = vi.spyOn(Produk, "findAll").mockResolvedValue(mockProdukList);

    const all = await produkService.listProduk();
    expect(all).toEqual(mockProdukList);
    expect(spy).toHaveBeenCalledWith({ order: [["id", "ASC"]] });

    await produkService.listProduk({ limit: 3 });
    expect(spy).toHaveBeenLastCalledWith({ order: [["id", "ASC"]], limit: 3 });
  });

  it("getProdukById membedakan invalid_id, not_found, dan ok", async () => {
    expect(await produkService.getProdukById("abc")).toEqual({
      status: "invalid_id",
      id: null,
      data: null
    });

    vi.spyOn(Produk, "findByPk").mockResolvedValueOnce(null);
    expect(await produkService.getProdukById(99)).toEqual({
      status: "not_found",
      id: 99,
      data: null
    });

    vi.spyOn(Produk, "findByPk").mockResolvedValueOnce(mockProdukList[0]);
    expect(await produkService.getProdukById("1")).toEqual({
      status: "ok",
      id: 1,
      data: mockProdukList[0]
    });
  });

  it("searchProduk memfilter produk berdasarkan kata kunci dan getProdukSummary merangkum katalog", async () => {
    vi.spyOn(Produk, "findAll").mockResolvedValue(mockProdukList);

    const found = await produkService.searchProduk("semantic");
    expect(found).toHaveLength(1);
    expect(found[0].nama).toBe("Panduan Semantic HTML");

    expect(await produkService.searchProduk("   ")).toEqual([]);

    const summary = await produkService.getProdukSummary();
    expect(summary.totalProduk).toBe(2);
    expect(summary.daftarKategori).toEqual(["Template", "E-Book"]);
  });

  it("createProduk, updateProduk, dan deleteProduk menangani validasi serta snapshot data", async () => {
    const badCreate = await produkService.createProduk(invalidProdukPayload);
    expect(badCreate.status).toBe("validation_error");

    const createdRow = { id: 3, ...validProdukPayload };
    vi.spyOn(Produk, "create").mockResolvedValueOnce(createdRow);
    const okCreate = await produkService.createProduk(validProdukPayload);
    expect(okCreate.status).toBe("ok");
    expect(okCreate.data).toBe(createdRow);

    const mockInstance = {
      ...mockProdukList[0],
      update: vi.fn().mockResolvedValue(true),
      destroy: vi.fn().mockResolvedValue(true)
    };
    vi.spyOn(Produk, "findByPk").mockResolvedValue(mockInstance);

    const okUpdate = await produkService.updateProduk(1, validProdukPayload);
    expect(okUpdate.status).toBe("ok");
    expect(mockInstance.update).toHaveBeenCalledTimes(1);

    const okDelete = await produkService.deleteProduk(1);
    expect(okDelete.status).toBe("ok");
    expect(okDelete.data.nama).toBe(mockProdukList[0].nama);
    expect(mockInstance.destroy).toHaveBeenCalledOnce();
  });
});
