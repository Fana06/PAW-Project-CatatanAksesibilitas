import { describe, expect, it } from "vitest";
import validateProdukModule from "../../utils/validateProduk.js";

const { MAX_HARGA, validateProduk } = validateProdukModule;

describe("validateProduk", () => {
  it("trims valid fields and normalizes numeric price", () => {
    expect(
      validateProduk({
        nama: "  Keyboard aksesibel ",
        kategori: " Perangkat ",
        harga: "125000",
        deskripsi: " Produk untuk aksesibilitas "
      })
    ).toEqual({
      data: {
        nama: "Keyboard aksesibel",
        kategori: "Perangkat",
        harga: 125000,
        deskripsi: "Produk untuk aksesibilitas"
      },
      errors: {}
    });
  });

  it("reports all required and invalid fields", () => {
    const result = validateProduk({
      nama: " ",
      kategori: "",
      harga: "-1",
      deskripsi: ""
    });

    expect(result.errors).toEqual({
      nama: "Nama produk wajib diisi.",
      kategori: "Kategori wajib diisi.",
      harga: `Harga harus berupa angka nol hingga ${MAX_HARGA} dengan maksimal 2 angka desimal.`,
      deskripsi: "Deskripsi wajib diisi."
    });
  });

  it("enforces field lengths and rejects non-finite prices", () => {
    const result = validateProduk({
      nama: "n".repeat(121),
      kategori: "k".repeat(81),
      harga: "Infinity",
      deskripsi: "Valid"
    });

    expect(result.errors).toEqual({
      nama: "Nama maksimal 120 karakter.",
      kategori: "Kategori maksimal 80 karakter.",
      harga: `Harga harus berupa angka nol hingga ${MAX_HARGA} dengan maksimal 2 angka desimal.`
    });
  });

  it("accepts a zero price", () => {
    const result = validateProduk({
      nama: "Gratis",
      kategori: "Layanan",
      harga: 0,
      deskripsi: "Tidak berbayar"
    });

    expect(result.data.harga).toBe(0);
    expect(result.errors).toEqual({});
  });

  it("accepts the largest DECIMAL(12,2) price and rejects larger values", () => {
    const valid = validateProduk({
      nama: "Batas",
      kategori: "Audit",
      harga: String(MAX_HARGA),
      deskripsi: "Batas harga database"
    });
    const invalid = validateProduk({
      nama: "Melebihi batas",
      kategori: "Audit",
      harga: "10000000000",
      deskripsi: "Harga di luar rentang"
    });

    expect(valid.errors).toEqual({});
    expect(valid.data.harga).toBe(MAX_HARGA);
    expect(invalid.errors.harga).toMatch(/maksimal 2 angka desimal/);
  });

  it.each([null, true, {}, [], "1.234", "1e3", -1])("rejects invalid price value %j", (harga) => {
    const result = validateProduk({
      nama: "Produk",
      kategori: "Audit",
      harga,
      deskripsi: "Harga invalid"
    });
    expect(result.errors.harga).toBeDefined();
  });

  it("rejects non-text fields while preserving valid markup as literal text", () => {
    const result = validateProduk({
      nama: ["produk"],
      kategori: "<b>tes</b>",
      harga: 0,
      deskripsi: "<b>deskripsi</b>"
    });

    expect(result.errors.nama).toBe("Data harus berupa teks.");
    expect(result.data.kategori).toBe("<b>tes</b>");
    expect(result.data.deskripsi).toBe("<b>deskripsi</b>");
  });
});
