import { afterEach, beforeEach, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.GEMINI_API_KEY = "dummy-test-api-key-12345678";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("External network is disabled in tests."))));
});

afterEach(() => {
  vi.unstubAllGlobals();
});