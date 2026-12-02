import { afterEach, beforeEach, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = "dummy-test-api-key-12345678";
process.env.SESSION_SECRET = "test-only-session-secret-with-at-least-32-characters";
process.env.ADMIN_USERNAME = "test-admin";
process.env.ADMIN_PASSWORD_HASH = "$2b$04$98Ei1xZI2qRV6EMMBn7gNOHrSkDNIE/ruwb7l57MoXxJ5K7XqtEPi";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("External network is disabled in tests."))));
});

afterEach(() => {
  vi.unstubAllGlobals();
});