import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Produk = require("../../models/produkModel.js");
const controller = require("../../controllers/apiController.js");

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

const validInput = {
  nama: "Produk uji",
  kategori: "Aksesibilitas",
  harga: 5000,
  deskripsi: "Deskripsi uji"
};

describe("apiController", () => {
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.spyOn(Produk, "findAll");
    vi.spyOn(Produk, "findByPk");
    vi.spyOn(Produk, "create");
  });

  it("returns actual status metadata and the product list", async () => {
    const status = response();
    controller.status({}, status);
    expect(status.statusCode).toBe(200);
    expect(status.body).toMatchObject({ status: "ok", aplikasi: expect.any(String), waktuServer: expect.any(String) });
    expect(Number.isFinite(status.body.uptimeDetik)).toBe(true);

    const list = response();
    const rows = [{ id: 1, nama: "Produk" }];
    Produk.findAll.mockResolvedValue(rows);
    await controller.produk({}, list);
    expect(list.statusCode).toBe(200);
    expect(list.body).toBe(rows);
    expect(Produk.findAll).toHaveBeenCalledWith({ order: [["id", "ASC"]] });
  });

  it("returns 500 JSON when listing products fails", async () => {
    const res = response();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    Produk.findAll.mockRejectedValue(new Error("db error"));
    await controller.produk({}, res);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ sukses: false, pesan: "Gagal mengambil data produk." });
    expect(log).toHaveBeenCalled();
  });

  it("validates IDs and distinguishes missing product details", async () => {
    const invalid = response();
    await controller.detailProduk({ params: { id: "0" } }, invalid);
    expect(invalid.statusCode).toBe(400);

    const missing = response();
    Produk.findByPk.mockResolvedValue(null);
    await controller.detailProduk({ params: { id: "8" } }, missing);
    expect(missing.statusCode).toBe(404);
    expect(missing.body).toEqual({ sukses: false, pesan: "Produk tidak ditemukan." });
  });

  it("creates valid products and returns validation errors without writing", async () => {
    const created = response();
    const saved = { id: 7, ...validInput };
    Produk.create.mockResolvedValue(saved);
    await controller.tambahProduk({ body: validInput }, created);
    expect(created.statusCode).toBe(201);
    expect(created.body.data).toBe(saved);
    expect(Produk.create).toHaveBeenCalledWith(validInput);

    const invalid = response();
    await controller.tambahProduk({ body: {} }, invalid);
    expect(invalid.statusCode).toBe(400);
    expect(invalid.body.errors).toMatchObject({ nama: expect.any(String), harga: expect.any(String) });
    expect(Produk.create).toHaveBeenCalledOnce();
  });

  it("updates and deletes found products with the resulting resource data", async () => {
    const updatedProduct = { id: 5, update: vi.fn().mockResolvedValue(undefined) };
    Produk.findByPk.mockResolvedValue(updatedProduct);
    const updated = response();
    await controller.ubahProduk({ params: { id: "5" }, body: validInput }, updated);
    expect(updated.statusCode).toBe(200);
    expect(updated.body.data).toBe(updatedProduct);
    expect(updatedProduct.update).toHaveBeenCalledWith(validInput);

    const deletedProduct = { destroy: vi.fn().mockResolvedValue(undefined) };
    Produk.findByPk.mockResolvedValue(deletedProduct);
    const deleted = response();
    await controller.hapusProduk({ params: { id: "5" } }, deleted);
    expect(deleted.statusCode).toBe(200);
    expect(deleted.body).toEqual({
      sukses: true,
      pesan: "Produk berhasil dihapus.",
      data: { id: 5 }
    });
    expect(deletedProduct.destroy).toHaveBeenCalledOnce();
  });

  it("reports invalid IDs, missing resources, and database failures for mutations", async () => {
    const invalidId = response();
    await controller.ubahProduk({ params: { id: "bad" }, body: validInput }, invalidId);
    expect(invalidId.statusCode).toBe(400);

    Produk.findByPk.mockResolvedValue(null);
    const missingUpdate = response();
    await controller.ubahProduk({ params: { id: "5" }, body: validInput }, missingUpdate);
    expect(missingUpdate.statusCode).toBe(404);

    const missingDelete = response();
    await controller.hapusProduk({ params: { id: "5" } }, missingDelete);
    expect(missingDelete.statusCode).toBe(404);

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    Produk.create.mockRejectedValue(new Error("db error"));
    const failedCreate = response();
    await controller.tambahProduk({ body: validInput }, failedCreate);
    expect(failedCreate.statusCode).toBe(500);
    expect(failedCreate.body.sukses).toBe(false);

    Produk.findByPk.mockRejectedValue(new Error("db error"));
    const failedDetail = response();
    await controller.detailProduk({ params: { id: "5" } }, failedDetail);
    expect(failedDetail.statusCode).toBe(500);
    expect(log).toHaveBeenCalled();
  });
});
