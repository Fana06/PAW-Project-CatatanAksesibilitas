import { afterEach, describe, expect, it, vi } from "vitest";
import csrfModule from "../../../middlewares/csrf.js";
import requireAdmin from "../../../middlewares/requireAdmin.js";
import sessionModule from "../../../middlewares/session.js";

const { createCsrfToken, csrfProtection, exposeSecurityLocals } = csrfModule;
const { createSessionMiddleware } = sessionModule;

function response() {
  return {
    locals: {},
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    redirect: vi.fn().mockReturnThis()
  };
}

describe("session and CSRF middleware", () => {
  afterEach(() => vi.restoreAllMocks());

  it("exposes a per-session token and admin state to EJS views", () => {
    const req = { session: {} };
    const res = response();
    const next = vi.fn();

    exposeSecurityLocals(req, res, next);

    expect(res.locals.csrfToken).toMatch(/^[a-f0-9]{64}$/);
    expect(req.session.csrfToken).toBe(res.locals.csrfToken);
    expect(res.locals.isAdmin).toBe(false);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows safe methods and validates matching tokens on unsafe methods", () => {
    const token = createCsrfToken();
    const next = vi.fn();

    csrfProtection({ method: "GET", session: {}, originalUrl: "/", get: vi.fn() }, response(), next);
    expect(next).toHaveBeenCalledOnce();

    const postNext = vi.fn();
    csrfProtection({
      method: "POST",
      session: { csrfToken: token },
      originalUrl: "/api/produk",
      get: (name) => name === "x-csrf-token" ? token : undefined
    }, response(), postNext);
    expect(postNext).toHaveBeenCalledOnce();
  });

  it("rejects missing tokens for API requests and non-admin sessions", () => {
    const res = response();
    csrfProtection({
      method: "POST",
      session: {},
      originalUrl: "/api/produk",
      get: vi.fn()
    }, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Token CSRF tidak valid."
    });

    const authRes = response();
    requireAdmin({ session: {}, originalUrl: "/api/produk" }, authRes, vi.fn());
    expect(authRes.status).toHaveBeenCalledWith(401);
  });

  it("rejects missing session secrets and accepts configured secrets", () => {
    expect(() => createSessionMiddleware("short")).toThrow(
      "SESSION_SECRET must be configured with at least 32 characters."
    );
    expect(typeof createSessionMiddleware("x".repeat(32))).toBe("function");
  });
});
