/**
 * Service pengumpul metrik performa HTTP in-memory (`services/metricsService.js`).
 *
 * Mencatat jumlah request, distribusi HTTP status, jumlah error 5xx, statistik
 * latensi (`p50`, `p95`, `p99`, rata-rata, min, max), serta pemakaian memori
 * proses Node.js tanpa menyimpan data sensitif request.
 */

const MAX_LATENCY_SAMPLES = 2000;

const state = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  error5xx: 0,
  statusCounts: {
    "2xx": 0,
    "3xx": 0,
    "4xx": 0,
    "5xx": 0,
    other: 0,
    byCode: {}
  },
  durationsMs: []
};

/**
 * Menghitung nilai persentil dari array angka yang sudah terurut menaik.
 *
 * @param {number[]} sortedValues - Array durasi dalam milidetik (terurut).
 * @param {number} percentile - Persentil target (0..100), mis. 50, 95, 99.
 * @returns {number}
 */
function calculatePercentile(sortedValues, percentile) {
  if (!Array.isArray(sortedValues) || sortedValues.length === 0) return 0;
  const clamped = Math.min(100, Math.max(0, Number(percentile) || 0));
  const index = Math.ceil((clamped / 100) * sortedValues.length) - 1;
  const safeIndex = Math.min(sortedValues.length - 1, Math.max(0, index));
  return Number(sortedValues[safeIndex].toFixed(2));
}

/**
 * Mengonversi byte menjadi megabyte dengan pembulatan dua angka desimal.
 *
 * @param {number} bytes
 * @returns {number}
 */
function bytesToMb(bytes) {
  return Number(((Number(bytes) || 0) / (1024 * 1024)).toFixed(2));
}

/**
 * Merekam satu HTTP request selesai ke dalam agregat metrik performa.
 *
 * @param {{ statusCode: number, durationMs: number }} params
 */
function recordRequest({ statusCode, durationMs }) {
  const code = Number(statusCode) || 0;
  const safeDuration = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;

  state.totalRequests += 1;
  const codeKey = String(code);
  state.statusCounts.byCode[codeKey] = (state.statusCounts.byCode[codeKey] || 0) + 1;

  if (code >= 200 && code < 300) state.statusCounts["2xx"] += 1;
  else if (code >= 300 && code < 400) state.statusCounts["3xx"] += 1;
  else if (code >= 400 && code < 500) state.statusCounts["4xx"] += 1;
  else if (code >= 500 && code < 600) {
    state.statusCounts["5xx"] += 1;
    state.error5xx += 1;
  } else {
    state.statusCounts.other += 1;
  }

  state.durationsMs.push(safeDuration);
  if (state.durationsMs.length > MAX_LATENCY_SAMPLES) {
    state.durationsMs.shift();
  }
}

/**
 * Mengembalikan ringkasan metrik performa server saat ini (termasuk p50/p95/p99 dan memori).
 *
 * @returns {object}
 */
function getMetricsSnapshot() {
  const sorted = [...state.durationsMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const memory = process.memoryUsage();

  return {
    startedAt: state.startedAt,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    totalRequests: state.totalRequests,
    error5xx: state.error5xx,
    statusCounts: {
      "2xx": state.statusCounts["2xx"],
      "3xx": state.statusCounts["3xx"],
      "4xx": state.statusCounts["4xx"],
      "5xx": state.statusCounts["5xx"],
      other: state.statusCounts.other,
      byCode: { ...state.statusCounts.byCode }
    },
    latencyMs: {
      sampleCount: sorted.length,
      min: sorted.length ? Number(sorted[0].toFixed(2)) : 0,
      avg: sorted.length ? Number((sum / sorted.length).toFixed(2)) : 0,
      p50: calculatePercentile(sorted, 50),
      p95: calculatePercentile(sorted, 95),
      p99: calculatePercentile(sorted, 99),
      max: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0
    },
    memoryUsage: {
      rssMb: bytesToMb(memory.rss),
      heapTotalMb: bytesToMb(memory.heapTotal),
      heapUsedMb: bytesToMb(memory.heapUsed),
      externalMb: bytesToMb(memory.external)
    }
  };
}

/**
 * Mengatur ulang seluruh metrik in-memory (khusus pengujian otomatis).
 */
function resetMetrics() {
  state.startedAt = new Date().toISOString();
  state.totalRequests = 0;
  state.error5xx = 0;
  state.statusCounts = { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0, other: 0, byCode: {} };
  state.durationsMs = [];
}

module.exports = {
  MAX_LATENCY_SAMPLES,
  calculatePercentile,
  recordRequest,
  getMetricsSnapshot,
  resetMetrics
};
