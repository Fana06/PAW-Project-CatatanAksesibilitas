import { describe, expect, it } from "vitest";
import validateProdukModule from "../../../utils/validateProduk.js";

const { validateProduk } = validateProdukModule;

describe("Input normalization security", () => {
  it("trims outer whitespace and normalizes Unicode without removing valid markup text", () => {
    const result = validateProduk({
      nama: "  Rizki Ramadan  ",
      kategori: "  <b>tes</b>  ",
      harga: "100.25",
      deskripsi: "  Cafe\u0301 aksesibel  "
    });

    expect(result.errors).toEqual({});
    expect(result.data).toEqual({
      nama: "Rizki Ramadan",
      kategori: "<b>tes</b>",
      harga: 100.25,
      deskripsi: "Café aksesibel"
    });
  });

  it("rejects control characters and non-text values", () => {
    const withControl = validateProduk({
      nama: "produk\u0000uji",
      kategori: "Akses",
      harga: 1,
      deskripsi: "Deskripsi"
    });
    expect(withControl.errors.nama).toContain("karakter kontrol");

    for (const nama of [{}, [], true, null]) {
      expect(validateProduk({
        nama,
        kategori: "Akses",
        harga: 1,
        deskripsi: "Deskripsi"
      }).errors.nama).toBe("Data harus berupa teks.");
    }
  });
});
