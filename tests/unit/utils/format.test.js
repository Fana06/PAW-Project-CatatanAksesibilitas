const format = require("../../../utils/format");

describe("Unit Test - utils/format", () => {
  it("mengubah objek Date menjadi string ISO", () => {
    const fixedDate = new Date("2026-11-25T05:00:00.000Z");
    expect(format.timestamp(fixedDate)).toBe("2026-11-25T05:00:00.000Z");
  });

  it("menghasilkan ISO timestamp valid saat dipanggil tanpa argumen", () => {
    const result = format.timestamp();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("memformat angka ke Rupiah Indonesia dan fallback ke Rp0 untuk nilai non-numerik", () => {
    expect(format.formatRupiah(50000)).toBe("Rp50.000");
    expect(format.formatRupiah("125000.5")).toBe("Rp125.000,5");
    expect(format.formatRupiah("invalid")).toBe("Rp0");
  });

  it("merapikan spasi dan memotong teks panjang dengan elipsis", () => {
    expect(format.truncateText("  Halo   dunia  ", 50)).toBe("Halo dunia");
    expect(format.truncateText("Ini teks sangat panjang sekali", 10)).toBe("Ini teks…");
  });
});
