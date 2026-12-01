import { describe, expect, it } from "vitest";
import validateProdukModule from "../../utils/validateProduk.js";

const { validateProduk } = validateProdukModule;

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
      harga: "Harga harus berupa angka nol atau lebih.",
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
      harga: "Harga harus berupa angka nol atau lebih."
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
});
