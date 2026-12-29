/**
 * Script Load Testing HTTP (Week 15) (`scripts/loadTest.js`).
 *
 * Menguji performa server Express yang sedang berjalan secara konkuren menggunakan
 * `fetch` bawaan Node.js, mengukur durasi tiap request, menghitung persentil
 * `p50`, `p95`, `p99`, *Requests Per Second* (`RPS`), serta menampilkan tabel
 * ringkasan hasil dan distribusi HTTP status.
 *
 * Penggunaan:
 *   node scripts/loadTest.js
 *   node scripts/loadTest.js --url=http://localhost:3000 --requests=200 --concurrency=20 --endpoints=/health,/,/ready,/api/produk
 */

const { calculatePercentile } = require("../services/metricsService");

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : fallback;
}

const TARGET_URL = getArg("url", process.env.LOAD_TEST_URL || "http://localhost:3000").replace(/\/+$/, "");
const TOTAL_REQUESTS = Math.max(1, Number(getArg("requests", process.env.LOAD_TEST_REQUESTS || 200)) || 200);
const CONCURRENCY = Math.max(1, Number(getArg("concurrency", process.env.LOAD_TEST_CONCURRENCY || 20)) || 20);
const TIMEOUT_MS = Math.max(1000, Number(getArg("timeout", process.env.LOAD_TEST_TIMEOUT_MS || 10000)) || 10000);
const ENDPOINTS = getArg("endpoints", "/health,/,/ready,/api/produk")
  .split(",")
  .map((ep) => ep.trim())
  .filter(Boolean);

/**
 * Mengirim satu HTTP GET request ke `url` dengan batas waktu `timeoutMs`
 * serta mengukur durasi dan status HTTP responsnya.
 *
 * @param {string} url
 * @param {number} timeoutMs
 * @returns {Promise<{ ok: boolean, status: number|string, durationMs: number, errorType?: string }>}
 */
async function sendTimedRequest(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  try {
    const response = await fetch(url, { signal: controller.signal });
    // Konsumsi body hingga selesai agar pengukuran mencakup transfer penuh.
    await response.arrayBuffer();
    const durationMs = performance.now() - started;
    return {
      ok: response.status >= 200 && response.status < 400,
      status: response.status,
      durationMs
    };
  } catch (error) {
    const durationMs = performance.now() - started;
    const isTimeout = error.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? "TIMEOUT" : "NETWORK_ERR",
      durationMs,
      errorType: error.name || "Error"
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Menjalankan uji beban konkuren pada satu endpoint target.
 *
 * @param {string} endpoint
 * @returns {Promise<object>}
 */
async function benchmarkEndpoint(endpoint) {
  const url = `${TARGET_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const durations = [];
  const statusMap = {};
  let nextIndex = 0;
  let successCount = 0;
  let failCount = 0;
  let timeoutCount = 0;

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= TOTAL_REQUESTS) break;

      const res = await sendTimedRequest(url, TIMEOUT_MS);
      durations.push(res.durationMs);
      const key = String(res.status);
      statusMap[key] = (statusMap[key] || 0) + 1;

      if (res.ok) successCount += 1;
      else failCount += 1;
      if (res.status === "TIMEOUT") timeoutCount += 1;
    }
  }

  const workerCount = Math.min(CONCURRENCY, TOTAL_REQUESTS);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const totalElapsedSec = Math.max((performance.now() - startedAt) / 1000, 0.001);
  const sorted = durations.sort((a, b) => a - b);
  const statusSummary = Object.entries(statusMap)
    .map(([code, count]) => `${code}: ${count}`)
    .join(", ");

  return {
    endpoint,
    requests: TOTAL_REQUESTS,
    concurrency: workerCount,
    p50Ms: calculatePercentile(sorted, 50),
    p95Ms: calculatePercentile(sorted, 95),
    p99Ms: calculatePercentile(sorted, 99),
    rps: Number((TOTAL_REQUESTS / totalElapsedSec).toFixed(2)),
    totalElapsedMs: Number((totalElapsedSec * 1000).toFixed(1)),
    successCount,
    failCount,
    timeoutCount,
    statusMap,
    statusSummary
  };
}

/**
 * Mencetak tabel hasil benchmark ke terminal dalam format yang mudah dibaca.
 *
 * @param {object[]} summaries
 */
function printReport(summaries) {
  console.log("\n=== HASIL LOAD TESTING ===");
  console.log(`Target      : ${TARGET_URL}`);
  console.log(`Requests    : ${TOTAL_REQUESTS} per endpoint`);
  console.log(`Concurrency : ${CONCURRENCY}`);
  console.log(`Timeout     : ${TIMEOUT_MS} ms\n`);

  const tableRows = summaries.map((row) => ({
    Endpoint: row.endpoint,
    "p50 (ms)": row.p50Ms,
    "p95 (ms)": row.p95Ms,
    "p99 (ms)": row.p99Ms,
    RPS: row.rps,
    Sukses: row.successCount,
    Gagal: row.failCount,
    "HTTP Status": row.statusSummary
  }));

  console.table(tableRows);
}

async function main() {
  const summaries = [];
  for (const endpoint of ENDPOINTS) {
    console.log(`[LOAD] Menguji ${TARGET_URL}${endpoint} (${TOTAL_REQUESTS} req, concurrency ${CONCURRENCY})...`);
    summaries.push(await benchmarkEndpoint(endpoint));
  }

  printReport(summaries);

  const hasFailures = summaries.some((row) => row.failCount > 0);
  if (hasFailures) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("[LOAD] Gagal menjalankan load testing:", error);
    process.exitCode = 1;
  });
}

module.exports = {
  benchmarkEndpoint,
  sendTimedRequest
};
