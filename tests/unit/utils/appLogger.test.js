const fs = require("fs");
const appLogger = require("../../../utils/logger");

describe("Unit Test - utils/logger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("mencatat log info, warn, dan error ke konsol dan file app.log sambil menyensor rahasia", () => {
    vi.stubEnv("GEMINI_API_KEY", "super-secret-gemini-key");
    const appendSpy = vi.spyOn(fs, "appendFile").mockImplementation((_p, _d, cb) => cb(null));
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    appLogger.info("app", "Server aktif dengan key=super-secret-gemini-key");
    appLogger.warn("admin", "Percobaan gagal");
    appLogger.error("database", "Koneksi gagal");

    expect(logSpy).toHaveBeenCalledWith("[APP] Server aktif dengan key=[REDACTED]");
    expect(warnSpy).toHaveBeenCalledWith("[ADMIN] Percobaan gagal");
    expect(errorSpy).toHaveBeenCalledWith("[DATABASE] Koneksi gagal");
    expect(appendSpy).toHaveBeenCalledTimes(3);
    expect(appendSpy.mock.calls[0][0]).toContain("app.log");
    expect(appendSpy.mock.calls[0][1]).not.toContain("super-secret-gemini-key");
  });

  it("recordOnly menulis ke file log tanpa mencetak ke konsol", () => {
    const appendSpy = vi.spyOn(fs, "appendFile").mockImplementation((_p, _d, cb) => cb(null));
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const row = appLogger.recordOnly("INFO", "chat", "Audit ringkas");

    expect(row).toContain("INFO | [CHAT] Audit ringkas");
    expect(logSpy).not.toHaveBeenCalled();
    expect(appendSpy).toHaveBeenCalledWith(
      expect.stringContaining("app.log"),
      expect.stringContaining("INFO | [CHAT] Audit ringkas"),
      expect.any(Function)
    );
  });
});
