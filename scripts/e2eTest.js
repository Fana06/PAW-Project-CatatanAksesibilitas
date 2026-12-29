/**
 * Script End-to-End Testing (Week 15) (`scripts/e2eTest.js`).
 *
 * Menguji alur utama aplikasi secara menyeluruh lewat HTTP nyata terhadap server
 * Express + PostgreSQL (`http://localhost:3000` atau `BASE_URL` / `--url=...`):
 * - Monitoring endpoints (`/health`, `/ready`, `/api/metrics`, header `X-Request-Id`)
 * - Halaman EJS publik (`/`, `/ulasan`, `/produk`, `/assistant`, `/admin/login`)
 * - Skenario gagal: akses admin tanpa login (`401`), login gagal (`401`),
 *   validasi chat kosong (`400`), penolakan guardrail (`200`), mutasi tanpa CSRF (`403`),
 *   dan validasi produk tidak lengkap (`400`)
 * - Skenario berhasil: login admin -> tambah produk (`201`) -> baca detail (`200`) ->
 *   ubah produk (`200`) -> hapus produk pembersih (`200`) -> logout (`302`)
 *   (dijalankan bila `E2E_ADMIN_PASSWORD` diisi)
 *
 * Penggunaan:
 *   node scripts/e2eTest.js
 *   node scripts/e2eTest.js --url=http://localhost:3000
 */

require("dotenv").config();
const assert = require("node:assert/strict");

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : fallback;
}

const BASE_URL = (process.env.BASE_URL || getArg("url", "http://localhost:3000")).replace(/\/+$/, "");
const ADMIN_USER = process.env.E2E_ADMIN_USERNAME || process.env.ADMIN_USERNAME || "";
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || "";

/**
 * Cookie jar sederhana untuk mempertahankan sesi cookie antar-request E2E.
 */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(response) {
    const setCookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];

    for (const rawCookie of setCookies) {
      const [pair] = rawCookie.split(";");
      const eqIndex = pair.indexOf("=");
      if (eqIndex > 0) {
        const name = pair.slice(0, eqIndex).trim();
        const value = pair.slice(eqIndex + 1).trim();
        if (value) this.cookies.set(name, value);
        else this.cookies.delete(name);
      }
    }
  }

  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function requestHttp(path, { method = "GET", headers = {}, body, jar, redirect = "manual" } = {}) {
  const mergedHeaders = { ...headers };
  if (jar) {
    const cookieHeader = jar.header();
    if (cookieHeader) mergedHeaders.Cookie = cookieHeader;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: mergedHeaders,
    body,
    redirect
  });

  if (jar) jar.capture(response);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return {
    status: response.status,
    headers: response.headers,
    text,
    json
  };
}

function extractCsrfToken(html) {
  const metaMatch = html.match(/<meta\s+name="csrf-token"\s+content="([a-f0-9]{64})"/i);
  if (metaMatch) return metaMatch[1];
  const inputMatch = html.match(/name="_csrf"\s+value="([a-f0-9]{64})"/i);
  return inputMatch ? inputMatch[1] : "";
}

async function runStep(results, name, fn) {
  const started = performance.now();
  try {
    const detail = await fn();
    const durationMs = Number((performance.now() - started).toFixed(1));
    results.push({ name, status: "PASS", durationMs, detail: detail || "OK" });
    console.log(`[PASS] ${name} (${durationMs} ms) -> ${detail || "OK"}`);
  } catch (error) {
    const durationMs = Number((performance.now() - started).toFixed(1));
    results.push({ name, status: "FAIL", durationMs, detail: error.message });
    console.error(`[FAIL] ${name} (${durationMs} ms) -> ${error.message}`);
  }
}

async function main() {
  console.log(`\n=== E2E Testing against ${BASE_URL} ===\n`);
  const results = [];

  await runStep(results, "Monitoring GET /health + header X-Request-Id", async () => {
    const res = await requestHttp("/health");
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, "ok");
    const reqId = res.headers.get("x-request-id");
    assert.ok(reqId && reqId.length >= 4, "Header X-Request-Id harus ada");
    return `HTTP 200, X-Request-Id=${reqId}`;
  });

  await runStep(results, "Monitoring GET /ready (koneksi PostgreSQL)", async () => {
    const res = await requestHttp("/ready");
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, "ready");
    assert.equal(res.json?.database, "connected");
    return "HTTP 200, database=connected";
  });

  await runStep(results, "Render halaman publik (/, /ulasan, /produk, /assistant)", async () => {
    for (const pagePath of ["/", "/ulasan", "/produk", "/assistant"]) {
      const res = await requestHttp(pagePath);
      assert.equal(res.status, 200, `Expected 200 on ${pagePath}`);
      assert.ok(res.text.includes("<!DOCTYPE html>"));
    }
    return "4 halaman publik mengembalikan HTTP 200";
  });

  await runStep(results, "GET /api/status & GET /api/produk (PostgreSQL read)", async () => {
    const statusRes = await requestHttp("/api/status");
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json?.status, "ok");

    const produkRes = await requestHttp("/api/produk");
    assert.equal(produkRes.status, 200);
    assert.ok(Array.isArray(produkRes.json));
    return `status=ok, totalProduk=${produkRes.json.length}`;
  });

  await runStep(results, "Skenario Gagal: POST /api/produk tanpa login admin ditolak (401)", async () => {
    const res = await requestHttp("/api/produk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama: "Test", kategori: "Test", harga: 1000, deskripsi: "Test" })
    });
    assert.equal(res.status, 401);
    return "HTTP 401 (Autentikasi admin diperlukan)";
  });

  await runStep(results, "Skenario Gagal: Login admin dengan kredensial salah ditolak (401)", async () => {
    const jar = new CookieJar();
    const page = await requestHttp("/admin/login", { jar });
    assert.equal(page.status, 200);
    const csrf = extractCsrfToken(page.text);
    assert.ok(csrf, "Token CSRF form login harus tersedia");

    const loginRes = await requestHttp("/admin/login", {
      method: "POST",
      jar,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        username: "salah_user",
        password: "salah_password",
        _csrf: csrf
      }).toString()
    });
    assert.equal(loginRes.status, 401);
    assert.ok(loginRes.text.includes("Username atau password tidak valid."));
    return "HTTP 401 (Username atau password tidak valid)";
  });

  await runStep(results, "Skenario Gagal & Guardrail: Chat kosong (400) & off-topic (ditolak sopan)", async () => {
    const jar = new CookieJar();
    const page = await requestHttp("/assistant", { jar });
    const csrf = extractCsrfToken(page.text);
    assert.ok(csrf, "CSRF token /assistant harus ada");

    const emptyRes = await requestHttp("/api/chat", {
      method: "POST",
      jar,
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify({ message: "   " })
    });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.json?.success, false);

    const offTopicRes = await requestHttp("/api/chat", {
      method: "POST",
      jar,
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify({ message: "Tolong buatkan resep nasi goreng spesial" })
    });
    assert.equal(offTopicRes.status, 200);
    assert.equal(offTopicRes.json?.success, true);
    assert.ok(offTopicRes.json?.data?.reply.includes("Catatan Aksesibilitas Web"));
    return "Chat kosong 400 & off-topic ditolak guardrail";
  });

  if (ADMIN_USER && ADMIN_PASS) {
    await runStep(results, "Alur Admin Lengkap: Login -> CSRF Guard -> Validasi -> CRUD -> Cleanup -> Logout", async () => {
      const jar = new CookieJar();
      const loginPage = await requestHttp("/admin/login", { jar });
      const loginCsrf = extractCsrfToken(loginPage.text);

      const loginRes = await requestHttp("/admin/login", {
        method: "POST",
        jar,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          username: ADMIN_USER,
          password: ADMIN_PASS,
          _csrf: loginCsrf
        }).toString()
      });
      assert.equal(loginRes.status, 302, "Login admin valid harus redirect 302 ke /produk");

      const produkPage = await requestHttp("/produk", { jar });
      const apiCsrf = extractCsrfToken(produkPage.text);
      assert.ok(apiCsrf, "CSRF token sesi admin harus ada");

      // Skenario gagal: tanpa CSRF -> 403
      const noCsrf = await requestHttp("/api/produk", {
        method: "POST",
        jar,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: "Tanpa CSRF", kategori: "Test", harga: 1000, deskripsi: "Test" })
      });
      assert.equal(noCsrf.status, 403);

      // Skenario gagal: validasi input kosong -> 400
      const invalidPayload = await requestHttp("/api/produk", {
        method: "POST",
        jar,
        headers: { "Content-Type": "application/json", "X-CSRF-Token": apiCsrf },
        body: JSON.stringify({ nama: "", kategori: "", harga: -10, deskripsi: "" })
      });
      assert.equal(invalidPayload.status, 400);

      // Skenario berhasil: Create -> Read -> Update -> Delete
      const createRes = await requestHttp("/api/produk", {
        method: "POST",
        jar,
        headers: { "Content-Type": "application/json", "X-CSRF-Token": apiCsrf },
        body: JSON.stringify({
          nama: "E2E Uji Aksesibilitas",
          kategori: "Toolkit",
          harga: 45000,
          deskripsi: "Produk sementara hasil pengujian E2E Week 15."
        })
      });
      assert.equal(createRes.status, 201);
      const createdId = createRes.json?.data?.id;
      assert.ok(Number.isInteger(createdId));

      const detailRes = await requestHttp(`/api/produk/${createdId}`, { jar });
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.json?.data?.nama, "E2E Uji Aksesibilitas");

      const updateRes = await requestHttp(`/api/produk/${createdId}`, {
        method: "PUT",
        jar,
        headers: { "Content-Type": "application/json", "X-CSRF-Token": apiCsrf },
        body: JSON.stringify({
          nama: "E2E Uji Aksesibilitas Updated",
          kategori: "Toolkit",
          harga: 50000,
          deskripsi: "Produk sementara diperbarui saat E2E."
        })
      });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.json?.data?.nama, "E2E Uji Aksesibilitas Updated");

      const deleteRes = await requestHttp(`/api/produk/${createdId}`, {
        method: "DELETE",
        jar,
        headers: { "X-CSRF-Token": apiCsrf }
      });
      assert.equal(deleteRes.status, 200);

      const logoutRes = await requestHttp("/admin/logout", {
        method: "POST",
        jar,
        headers: { "X-CSRF-Token": apiCsrf }
      });
      assert.equal(logoutRes.status, 302);
      return `CRUD penuh ID=${createdId} (201->200->200->200) + 403/400 guard + logout OK`;
    });
  } else {
    console.log("[INFO] E2E_ADMIN_PASSWORD tidak diisi; alur mutasi admin dilewati pada target eksternal.");
  }

  await runStep(results, "Monitoring GET /api/metrics setelah rangkaian E2E", async () => {
    const res = await requestHttp("/api/metrics");
    assert.equal(res.status, 200);
    assert.equal(res.json?.sukses, true);
    assert.ok(res.json.totalRequests >= 1);
    return `totalRequests=${res.json.totalRequests}, p50=${res.json.latencyMs.p50}ms, p95=${res.json.latencyMs.p95}ms, error5xx=${res.json.error5xx}`;
  });

  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\nRingkasan E2E: ${results.length - failed}/${results.length} skenario lulus.`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("[E2E] Error fatal:", error);
  process.exitCode = 1;
});
