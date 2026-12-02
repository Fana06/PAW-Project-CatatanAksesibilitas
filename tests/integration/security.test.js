import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const app = require("../../app.js");
const Produk = require("../../models/produkModel.js");
const geminiService = require("../../services/geminiService.js");
const { extractCsrfToken, getCsrfToken, loginAsAdmin } = require("../helpers/auth.js");

const maliciousMarkup = '<img src=x onerror="alert(1)">';
let findAll;
let findByPk;
let create;
let generateReply;

describe("Security integration", () => {
  beforeEach(() => {
    findAll = vi.spyOn(Produk, "findAll").mockResolvedValue([]);
    findByPk = vi.spyOn(Produk, "findByPk").mockResolvedValue(null);
    create = vi.spyOn(Produk, "create");
    generateReply = vi.spyOn(geminiService, "generateReply").mockResolvedValue("Jawaban aman.");
  });

  afterEach(() => vi.restoreAllMocks());

  it("sets a restrictive CSP and secure session cookie attributes", async () => {
    const response = await request(app).get("/admin/login").expect(200);
    const policy = response.headers["content-security-policy"];
    const sessionCookie = response.headers["set-cookie"].find((cookie) => cookie.startsWith("a11ylab.sid="));

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).toContain("style-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("unsafe-inline");
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("SameSite=Lax");
  });

  it("keeps product reads public but rejects anonymous mutations and protected page access", async () => {
    await request(app).get("/api/produk").expect(200);
    await request(app).get("/api/produk/1").expect(404);
    await request(app).post("/api/produk").send({}).expect(401);
    await request(app).put("/api/produk/1").send({}).expect(401);
    await request(app).delete("/api/produk/1").expect(401);
    await request(app).get("/produk/tambah").expect(302).expect("Location", "/admin/login");
    await request(app).get("/produk/1/edit").expect(302).expect("Location", "/admin/login");

    expect(findAll).toHaveBeenCalledOnce();
    expect(findByPk).toHaveBeenCalledOnce();
    expect(create).not.toHaveBeenCalled();
  });

  it("requires a valid CSRF token for admin mutations and chat", async () => {
    const admin = await loginAsAdmin(request.agent(app));
    const csrfToken = await getCsrfToken(admin, "/produk");
    await admin.post("/api/produk").send({
      nama: "Test", kategori: "Test", harga: 1, deskripsi: "Test"
    }).expect(403);

    const user = request.agent(app);
    await user.post("/api/chat").send({ message: "Apa itu WCAG?" }).expect(403);

    expect(create).not.toHaveBeenCalled();
    expect(generateReply).not.toHaveBeenCalled();
    expect(csrfToken).toMatch(/^[a-f0-9]{64}$/);
  });

  it("authenticates with generic failures, rotates the session, and supports CSRF-protected logout", async () => {
    const admin = request.agent(app);
    const loginPage = await admin.get("/admin/login").expect(200);
    const csrfToken = extractCsrfToken(loginPage.text);
    const initialCookie = loginPage.headers["set-cookie"].find((cookie) => cookie.startsWith("a11ylab.sid="));

    const denied = await admin.post("/admin/login").type("form")
      .send({ username: "wrong", password: "wrong", _csrf: csrfToken }).expect(401);
    expect(denied.text).toContain("Username atau password tidak valid.");
    expect(denied.text).not.toContain(process.env.ADMIN_PASSWORD_HASH);

    const freshToken = extractCsrfToken(denied.text);
    await admin.post("/admin/login").type("form").send({
      username: process.env.ADMIN_USERNAME,
      password: "week12-test-password-only",
      _csrf: freshToken
    }).expect(302).expect("Location", "/produk");

    const authenticatedPage = await admin.get("/produk").expect(200);
    expect(authenticatedPage.text).toContain('content="true"');
    const logoutToken = extractCsrfToken(authenticatedPage.text);
    const authenticatedCookie = authenticatedPage.headers["set-cookie"].find((cookie) => cookie.startsWith("a11ylab.sid="));
    expect(initialCookie).toBeDefined();
    expect(authenticatedCookie).toBeDefined();
    expect(authenticatedCookie).not.toBe(initialCookie);

    const logout = await admin.post("/admin/logout")
      .set("X-CSRF-Token", logoutToken)
      .expect(302)
      .expect("Location", "/admin/login?loggedOut=1");
    expect(logout.headers["set-cookie"].join(";")).toContain("a11ylab.sid=;");
    await admin.get("/produk/tambah").expect(302);
  });

  it("rejects SQL-like product identifiers before querying the database", async () => {
    const result = await request(app).get("/api/produk/%27%20OR%201%3D1--").expect(400);

    expect(result.body).toEqual({
      sukses: false,
      pesan: "ID harus berupa angka positif."
    });
    expect(findByPk).not.toHaveBeenCalled();
  });

  it("keeps stored markup inert in EJS and uses textContent for product fields", async () => {
    findAll.mockResolvedValueOnce([{
      id: 1,
      nama: maliciousMarkup,
      kategori: maliciousMarkup,
      deskripsi: maliciousMarkup,
      harga: 1
    }]);

    const page = await request(app).get("/").expect(200);
    expect(page.text).toContain("&lt;img src=x onerror=&#34;alert(1)&#34;&gt;");
    expect(page.text).not.toContain(maliciousMarkup);

    const script = await request(app).get("/js/produk.js").expect(200);
    expect(script.text).toContain("title.textContent = produk.nama");
    expect(script.text).toContain("description.textContent = produk.deskripsi");
    expect(script.text).not.toMatch(/\.innerHTML\s*=/);
  });
});
