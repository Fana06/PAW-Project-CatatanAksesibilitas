const TELEGRAM_API_BASE_URL = "https://api.telegram.org";
const DEFAULT_REQUEST_TIMEOUT_MS = 10000;
const DEFAULT_POLL_TIMEOUT_SECONDS = 25;

function parseAdminChatIds(rawChatId) {
  return String(rawChatId || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getTelegramConfig() {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const adminChatIds = parseAdminChatIds(process.env.TELEGRAM_CHAT_ID);

  return {
    botToken,
    adminChatIds,
    adminChatIdSet: new Set(adminChatIds),
    defaultChatId: adminChatIds[0] || "",
    enabled: Boolean(botToken),
    notificationEnabled: Boolean(botToken && adminChatIds.length > 0),
    apiBaseUrl: TELEGRAM_API_BASE_URL,
    requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
    pollTimeoutSeconds: DEFAULT_POLL_TIMEOUT_SECONDS
  };
}

module.exports = {
  TELEGRAM_API_BASE_URL,
  getTelegramConfig,
  parseAdminChatIds
};
