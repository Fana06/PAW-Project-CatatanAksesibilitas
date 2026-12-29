const { redactSecrets } = require("../../../utils/redactSecrets");

describe("Unit Test - utils/redactSecrets", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("menyensor variabel environment sensitif dan pola token umum", () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-gemini-key-value");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "999999:TelegramSecretTokenValue");

    const input =
      "Key=secret-gemini-key-value bot999999:TelegramSecretTokenValue Bearer abcdefghijklmnopqrstuvwxyz123456 postgres://u:p@localhost:5432/db";

    const result = redactSecrets(input);

    expect(result).not.toContain("secret-gemini-key-value");
    expect(result).not.toContain("TelegramSecretTokenValue");
    expect(result).not.toContain("abcdefghijklmnopqrstuvwxyz123456");
    expect(result).not.toContain("postgres://");
    expect(result).toContain("[REDACTED]");
    expect(result).toContain("Bearer [REDACTED]");
    expect(result).toContain("bot[REDACTED]");
  });

  it("mendukung placeholder khusus dan daftar extraSecrets", () => {
    const result = redactSecrets("token tambahan: super-secret-extra-value", {
      placeholder: "[disembunyikan]",
      extraSecrets: ["super-secret-extra-value"]
    });

    expect(result).toBe("token tambahan: [disembunyikan]");
  });
});
